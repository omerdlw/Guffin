use axum::{
    Json,
    extract::{Path, State},
};
use serde::{Deserialize, Serialize};
use serde_json::json;
use sqlx::{Postgres, Transaction};
use uuid::Uuid;

use crate::{AppState, auth::CurrentUser, error::ApiError};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FilmLog {
    watched: bool,
    watchlist: bool,
    liked: bool,
    diary_count: i64,
    last_watched_on: Option<String>,
    review: Option<Review>,
}

#[derive(Serialize, Deserialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Review {
    content: String,
    rating: Option<f64>,
    is_spoiler: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WatchlistInput {
    active: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LogInput {
    watched_on: Option<String>,
    #[serde(default)]
    liked: bool,
    rating: Option<f64>,
    #[serde(default)]
    content: String,
    #[serde(default)]
    is_spoiler: bool,
}

pub(crate) struct Snapshot {
    pub(crate) title: String,
    pub(crate) poster_path: Option<String>,
    pub(crate) backdrop_path: Option<String>,
    pub(crate) release_date: Option<String>,
    pub(crate) payload: String,
}

#[derive(Deserialize)]
struct TmdbMovie {
    title: Option<String>,
    original_title: Option<String>,
    poster_path: Option<String>,
    backdrop_path: Option<String>,
    release_date: Option<String>,
    vote_average: Option<f64>,
    #[serde(default)]
    genres: Vec<TmdbGenre>,
}

#[derive(Deserialize)]
struct TmdbGenre {
    id: i64,
}

#[derive(Clone, Copy)]
enum Library {
    Watched,
    Watchlist,
    Likes,
}

macro_rules! per_table {
    ($library:expr, $before:literal, $after:literal) => {
        match $library {
            Library::Watched => concat!($before, "account_watched", $after),
            Library::Watchlist => concat!($before, "account_watchlist", $after),
            Library::Likes => concat!($before, "account_likes", $after),
        }
    };
}

pub async fn read(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<i32>,
) -> Result<Json<FilmLog>, ApiError> {
    let mut tx = state.db.begin().await?;
    let log = load(&mut tx, user.id, id).await?;
    tx.commit().await?;
    Ok(Json(log))
}

pub async fn watchlist(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<i32>,
    Json(input): Json<WatchlistInput>,
) -> Result<Json<FilmLog>, ApiError> {
    let snapshot = if input.active { Some(snapshot(&state, id).await?) } else { None };
    let mut tx = state.db.begin().await?;
    match snapshot {
        Some(snapshot) => {
            if has_row(&mut tx, Library::Watched, user.id, id).await? {
                return Err(ApiError::BadRequest("you've already watched this"));
            }
            insert_library(&mut tx, Library::Watchlist, user.id, id, &snapshot).await?;
        }
        None => delete_library(&mut tx, Library::Watchlist, user.id, id).await?,
    }
    let log = load(&mut tx, user.id, id).await?;
    tx.commit().await?;
    Ok(Json(log))
}

pub async fn save(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<i32>,
    Json(input): Json<LogInput>,
) -> Result<Json<FilmLog>, ApiError> {
    let content = input.content.trim().to_string();
    validate_review(&content, input.rating)?;
    if let Some(day) = &input.watched_on {
        if !is_day(day) {
            return Err(ApiError::BadRequest("pick a valid date"));
        }
    }

    let snapshot = snapshot(&state, id).await?;
    let mut tx = state.db.begin().await?;

    let (today,): (String,) =
        sqlx::query_as("select to_char((now() at time zone 'utc') + interval '14 hours', 'YYYY-MM-DD')")
            .fetch_one(&mut *tx)
            .await?;
    if snapshot.release_date.as_deref().is_some_and(|release| release > today.as_str()) {
        return Err(ApiError::BadRequest("this movie is not out yet"));
    }
    if let (Some(day), Some(release)) = (&input.watched_on, &snapshot.release_date) {
        if day < release {
            return Err(ApiError::BadRequest("this movie wasn't out yet on that day"));
        }
    }

    match &input.watched_on {
        Some(day) => {
            let inserted = sqlx::query(
                "insert into account_diary
                   (account_id, tmdb_id, title, poster_path, backdrop_path, release_date, watched_on)
                 values ($1, $2, $3, $4, $5, $6::date, $7::date)",
            )
            .bind(user.id)
            .bind(id)
            .bind(&snapshot.title)
            .bind(&snapshot.poster_path)
            .bind(&snapshot.backdrop_path)
            .bind(&snapshot.release_date)
            .bind(day)
            .execute(&mut *tx)
            .await;
            if let Err(error) = inserted {
                let message = error.as_database_error().map(|e| e.message().to_string()).unwrap_or_default();
                if message.contains("DIARY_DATE_BEFORE_LATEST_ENTRY") {
                    return Err(ApiError::BadRequest("this movie is already logged on a later day"));
                }
                if message.contains("DIARY_DATE_IN_FUTURE") {
                    return Err(ApiError::BadRequest("you can't log a movie in the future"));
                }
                return Err(error.into());
            }
        }
        None => insert_library(&mut tx, Library::Watched, user.id, id, &snapshot).await?,
    }

    if input.liked {
        insert_library(&mut tx, Library::Likes, user.id, id, &snapshot).await?;
    } else {
        delete_library(&mut tx, Library::Likes, user.id, id).await?;
    }

    if !content.is_empty() || input.rating.is_some() {
        let spoiler = input.is_spoiler && !content.is_empty();
        sqlx::query(
            "insert into reviews
               (account_id, tmdb_id, title, poster_path, backdrop_path, release_date, content, rating, is_spoiler)
             values ($1, $2, $3, $4, $5, $6::date, $7, $8, $9)
             on conflict (account_id, tmdb_id) where tmdb_id is not null do update
             set title = excluded.title, poster_path = excluded.poster_path,
                 backdrop_path = excluded.backdrop_path, release_date = excluded.release_date,
                 content = excluded.content, rating = excluded.rating, is_spoiler = excluded.is_spoiler",
        )
        .bind(user.id)
        .bind(id)
        .bind(&snapshot.title)
        .bind(&snapshot.poster_path)
        .bind(&snapshot.backdrop_path)
        .bind(&snapshot.release_date)
        .bind(&content)
        .bind(input.rating)
        .bind(spoiler)
        .execute(&mut *tx)
        .await?;
    } else {
        sqlx::query("delete from reviews where account_id = $1 and tmdb_id = $2")
            .bind(user.id)
            .bind(id)
            .execute(&mut *tx)
            .await?;
    }

    sqlx::query("update account_watched set payload = $3::jsonb where account_id = $1 and tmdb_id = $2")
        .bind(user.id)
        .bind(id)
        .bind(&snapshot.payload)
        .execute(&mut *tx)
        .await?;

    let log = load(&mut tx, user.id, id).await?;
    tx.commit().await?;
    Ok(Json(log))
}

pub async fn remove(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<i32>,
) -> Result<Json<FilmLog>, ApiError> {
    let mut tx = state.db.begin().await?;
    sqlx::query("delete from reviews where account_id = $1 and tmdb_id = $2")
        .bind(user.id)
        .bind(id)
        .execute(&mut *tx)
        .await?;
    delete_library(&mut tx, Library::Watched, user.id, id).await?;
    let log = load(&mut tx, user.id, id).await?;
    tx.commit().await?;
    Ok(Json(log))
}

async fn load(tx: &mut Transaction<'_, Postgres>, account: Uuid, id: i32) -> Result<FilmLog, ApiError> {
    let (watched, watchlist, liked, diary_count, last_watched_on): (bool, bool, bool, i64, Option<String>) =
        sqlx::query_as(
            "select
               exists (select 1 from account_watched where account_id = $1 and tmdb_id = $2),
               exists (select 1 from account_watchlist where account_id = $1 and tmdb_id = $2),
               exists (select 1 from account_likes where account_id = $1 and tmdb_id = $2),
               (select count(*) from account_diary where account_id = $1 and tmdb_id = $2),
               (select to_char(max(watched_on), 'YYYY-MM-DD') from account_diary where account_id = $1 and tmdb_id = $2)",
        )
        .bind(account)
        .bind(id)
        .fetch_one(&mut **tx)
        .await?;
    let review = sqlx::query_as::<_, Review>(
        "select content, rating::float8 as rating, is_spoiler from reviews
         where account_id = $1 and tmdb_id = $2",
    )
    .bind(account)
    .bind(id)
    .fetch_optional(&mut **tx)
    .await?;
    Ok(FilmLog { watched, watchlist, liked, diary_count, last_watched_on, review })
}

async fn has_row(tx: &mut Transaction<'_, Postgres>, table: Library, account: Uuid, id: i32) -> Result<bool, ApiError> {
    let (exists,): (bool,) = sqlx::query_as(per_table!(
        table,
        "select exists (select 1 from ",
        " where account_id = $1 and tmdb_id = $2)"
    ))
    .bind(account)
    .bind(id)
    .fetch_one(&mut **tx)
    .await?;
    Ok(exists)
}

async fn insert_library(
    tx: &mut Transaction<'_, Postgres>,
    table: Library,
    account: Uuid,
    id: i32,
    snapshot: &Snapshot,
) -> Result<(), ApiError> {
    sqlx::query(per_table!(
        table,
        "insert into ",
        " (account_id, tmdb_id, title, poster_path, backdrop_path, release_date, payload)
         values ($1, $2, $3, $4, $5, $6::date, $7::jsonb)
         on conflict (account_id, tmdb_id) do nothing"
    ))
    .bind(account)
    .bind(id)
    .bind(&snapshot.title)
    .bind(&snapshot.poster_path)
    .bind(&snapshot.backdrop_path)
    .bind(&snapshot.release_date)
    .bind(&snapshot.payload)
    .execute(&mut **tx)
    .await?;
    Ok(())
}

async fn delete_library(tx: &mut Transaction<'_, Postgres>, table: Library, account: Uuid, id: i32) -> Result<(), ApiError> {
    sqlx::query(per_table!(table, "delete from ", " where account_id = $1 and tmdb_id = $2"))
        .bind(account)
        .bind(id)
        .execute(&mut **tx)
        .await?;
    Ok(())
}

pub(crate) async fn snapshot(state: &AppState, id: i32) -> Result<Snapshot, ApiError> {
    let token = state
        .config
        .tmdb_token
        .as_deref()
        .ok_or_else(|| ApiError::Internal("TMDB_READ_ACCESS_TOKEN is not set".into()))?;
    let response = state
        .http
        .get(format!("https://api.themoviedb.org/3/movie/{id}"))
        .bearer_auth(token)
        .send()
        .await?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Err(ApiError::BadRequest("movie not found"));
    }
    let movie: TmdbMovie = response.error_for_status()?.json().await?;

    let path = |value: Option<String>| {
        value.filter(|path| {
            path.len() >= 2
                && path.len() <= 201
                && path.starts_with('/')
                && path[1..].chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        })
    };
    let title = [movie.title.as_deref(), movie.original_title.as_deref()]
        .into_iter()
        .flatten()
        .map(str::trim)
        .find(|title| !title.is_empty())
        .unwrap_or("Untitled")
        .chars()
        .take(300)
        .collect();

    Ok(Snapshot {
        title,
        poster_path: path(movie.poster_path),
        backdrop_path: path(movie.backdrop_path),
        release_date: movie.release_date.filter(|date| is_day(date)),
        payload: json!({
            "genre_ids": movie.genres.iter().map(|genre| genre.id).collect::<Vec<_>>(),
            "vote_average": movie.vote_average,
        })
        .to_string(),
    })
}

fn validate_review(content: &str, rating: Option<f64>) -> Result<(), ApiError> {
    if let Some(rating) = rating {
        if !rating.is_finite() || !(0.5..=5.0).contains(&rating) || (rating * 2.0).fract() != 0.0 {
            return Err(ApiError::BadRequest("ratings go from half a star to five stars"));
        }
    }
    let length = content.chars().count();
    if length > 0 && length < 10 {
        return Err(ApiError::BadRequest("reviews need at least 10 characters"));
    }
    if length > 800 {
        return Err(ApiError::BadRequest("reviews can be up to 800 characters"));
    }
    Ok(())
}

fn is_day(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return false;
    }
    let number = |range: std::ops::Range<usize>| value[range].parse::<u32>().ok();
    let (Some(year), Some(month), Some(day)) = (number(0..4), number(5..7), number(8..10)) else {
        return false;
    };
    let leap = year % 4 == 0 && (year % 100 != 0 || year % 400 == 0);
    let days = match month {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if leap => 29,
        2 => 28,
        _ => return false,
    };
    (1..=days).contains(&day)
}
