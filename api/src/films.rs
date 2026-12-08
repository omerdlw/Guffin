use std::time::Duration;

use axum::{
    Json,
    extract::{Path, Query, State},
    http::HeaderMap,
};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use uuid::Uuid;

use crate::{AppState, auth::viewer, error::ApiError};

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct FilmStats {
    watched_count: i32,
    liked_count: i32,
    listed_count: i32,
    watchlist_count: i32,
    reviews_count: i32,
    rating_average: Option<f64>,
}

pub async fn stats(
    State(state): State<AppState>,
    Path(id): Path<i32>,
) -> Result<Json<FilmStats>, ApiError> {
    let stats = sqlx::query_as::<_, FilmStats>(
        "select watched_count, liked_count, listed_count, watchlist_count, reviews_count,
                rating_average::float8 as rating_average
         from film_stats
         where tmdb_id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .unwrap_or(FilmStats {
        watched_count: 0,
        liked_count: 0,
        listed_count: 0,
        watchlist_count: 0,
        reviews_count: 0,
        rating_average: None,
    });
    Ok(Json(stats))
}

// MARK: Outside ratings (MDBList, cached in movie_ratings exactly like the web)

const SOURCES: [&str; 5] = ["imdb", "tomatoes", "letterboxd", "metacritic", "trakt"];
const DAILY_BUDGET: i64 = 900;

#[derive(Serialize)]
pub struct OutsideRating {
    source: &'static str,
    value: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    tier: Option<&'static str>,
}

#[derive(Deserialize)]
pub struct RatingsQuery {
    release: Option<String>,
}

pub async fn ratings(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Query(query): Query<RatingsQuery>,
) -> Result<Json<Vec<OutsideRating>>, ApiError> {
    let stored: Option<(Option<Value>, bool)> = sqlx::query_as(
        "select ratings, refresh_at is not null and refresh_at <= now() from movie_ratings where tmdb_id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?;
    let known = stored.as_ref().and_then(|(ratings, _)| ratings.clone());
    let due = match &stored {
        None => true,
        Some((_, due)) => *due,
    };

    // Unreleased films have nothing to rate yet; never spend a provider request on them.
    let unreleased = query
        .release
        .as_deref()
        .and_then(|day| sqlx::types::chrono::NaiveDate::parse_from_str(day, "%Y-%m-%d").ok())
        .is_some_and(|day| day > sqlx::types::chrono::Utc::now().date_naive());

    if due && !unreleased {
        if let Some(fresh) = refresh(&state, id, query.release.as_deref()).await? {
            return Ok(Json(read(&fresh)));
        }
    }
    Ok(Json(known.map(|value| read(&value)).unwrap_or_default()))
}

async fn refresh(state: &AppState, id: i32, release: Option<&str>) -> Result<Option<Value>, ApiError> {
    let Some(key) = state.config.mdblist_key.as_deref() else { return Ok(None) };
    let claimed: Option<(i32,)> = sqlx::query_as(
        "with today as (
           select count(*) as spent,
                  coalesce(bool_or(last_status in (401, 403, 429)), false) as refused
             from movie_ratings
            where attempted_at >= date_trunc('day', now(), 'UTC')
         )
         insert into movie_ratings as r (tmdb_id, attempted_at, refresh_at)
         select $1, now(), now() + interval '1 hour'
           from today
          where spent < $2 and not refused
         on conflict (tmdb_id) do update
            set attempted_at = excluded.attempted_at,
                refresh_at = excluded.refresh_at,
                last_status = null
          where r.refresh_at is not null and r.refresh_at <= now()
         returning r.tmdb_id",
    )
    .bind(id)
    .bind(DAILY_BUDGET)
    .fetch_optional(&state.db)
    .await?;
    if claimed.is_none() {
        return Ok(None);
    }

    let url = reqwest::Url::parse_with_params(&format!("https://api.mdblist.com/tmdb/movie/{id}"), &[("apikey", key)])
        .map_err(|error| ApiError::Internal(error.to_string()))?;
    let response = state
        .http
        .get(url)
        .timeout(Duration::from_secs(4))
        .send()
        .await;
    let status = match &response {
        Ok(response) => response.status().as_u16(),
        Err(_) => 0,
    };
    let ratings = match response {
        Ok(_) if status == 404 => Some(Value::Array(vec![])),
        Ok(response) if response.status().is_success() => response
            .json::<Value>()
            .await
            .ok()
            .map(|body| body.get("ratings").cloned().filter(Value::is_array).unwrap_or(Value::Array(vec![]))),
        _ => None,
    };

    let Some(ratings) = ratings else {
        let until_tomorrow = matches!(status, 401 | 403 | 429);
        sqlx::query(
            "update movie_ratings
                set last_status = $2,
                    refresh_at = case when $3 then date_trunc('day', now(), 'UTC') + interval '1 day' else refresh_at end
              where tmdb_id = $1",
        )
        .bind(id)
        .bind(status as i16)
        .bind(until_tomorrow)
        .execute(&state.db)
        .await?;
        return Ok(None);
    };

    let complete = read(&ratings).len() == SOURCES.len();
    let young = release
        .and_then(|day| {
            sqlx::types::chrono::NaiveDate::parse_from_str(day, "%Y-%m-%d").ok()
        })
        .is_some_and(|day| {
            let today = sqlx::types::chrono::Utc::now().date_naive();
            (today - day).num_days() <= 365
        });
    sqlx::query(
        "update movie_ratings
            set fetched_at = now(), last_status = 200, ratings = $2,
                refresh_at = case when $3 then now() + interval '10 days' else null end
          where tmdb_id = $1",
    )
    .bind(id)
    .bind(&ratings)
    .bind(!complete && young)
    .execute(&state.db)
    .await?;
    Ok(Some(ratings))
}

fn read(stored: &Value) -> Vec<OutsideRating> {
    let entries = stored.as_array().cloned().unwrap_or_default();
    let number = |entry: &Value, key: &str| entry.get(key).and_then(Value::as_f64).filter(|n| n.is_finite() && *n > 0.0);
    SOURCES
        .iter()
        .filter_map(|&source| {
            let entry = entries.iter().find(|entry| entry.get("source").and_then(Value::as_str) == Some(source))?;
            let value = number(entry, "value");
            let score = number(entry, "score");
            let printed = match source {
                "imdb" => value
                    .filter(|v| *v <= 10.0)
                    .or_else(|| score.filter(|s| *s <= 100.0).map(|s| s / 10.0))
                    .map(|v| format!("{v:.1}")),
                "letterboxd" => value
                    .filter(|v| *v <= 5.0)
                    .or_else(|| score.filter(|s| *s <= 100.0).map(|s| s / 20.0))
                    .map(|v| format!("{v:.1}")),
                _ => [score, value]
                    .into_iter()
                    .flatten()
                    .find(|n| *n <= 100.0)
                    .map(|n| {
                        let rounded = n.round() as i64;
                        if source == "metacritic" { rounded.to_string() } else { format!("{rounded}%") }
                    }),
            }?;
            let tier = (source == "tomatoes").then(|| {
                let percent = printed.trim_end_matches('%').parse::<i64>().unwrap_or(0);
                let fresh = matches!(entry.get("fresh"), Some(Value::Bool(true)))
                    || entry.get("fresh").and_then(Value::as_i64) == Some(1);
                let votes = number(entry, "votes").unwrap_or(0.0);
                if percent < 60 {
                    "rotten"
                } else if fresh && percent >= 75 && votes >= 80.0 {
                    "certified"
                } else {
                    "fresh"
                }
            });
            Some(OutsideRating { source, value: printed, tier })
        })
        .collect()
}

// MARK: Reviews

#[derive(Deserialize)]
pub struct ReviewsQuery {
    sort: Option<String>,
    limit: Option<i64>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Reviews {
    total: i64,
    reviews: Vec<Review>,
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Review {
    id: Uuid,
    username: String,
    display_name: Option<String>,
    avatar_url: Option<String>,
    author_liked: bool,
    content: String,
    is_spoiler: bool,
    likes_count: i32,
    rating: Option<f64>,
    updated_at: String,
    #[serde(skip)]
    total: i64,
}

pub async fn reviews(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    Query(query): Query<ReviewsQuery>,
    headers: HeaderMap,
) -> Result<Json<Reviews>, ApiError> {
    let viewer = viewer(&state, &headers).await?;
    let limit = query.limit.unwrap_or(3).clamp(1, 30);
    let mut tx = state.db.begin().await?;
    sqlx::query("select set_config('app.viewer_id', $1, true)")
        .bind(viewer.map(|id| id.to_string()).unwrap_or_default())
        .execute(&mut *tx)
        .await?;
    let sql = match query.sort.as_deref() {
        Some("recent") => concat!(
            "select r.id, a.username, a.display_name, a.avatar_url,
                    exists (select 1 from account_likes l where l.account_id = r.account_id and l.tmdb_id = r.tmdb_id) as author_liked,
                    r.content, r.is_spoiler, r.likes_count, r.rating::float8 as rating,
                    to_char(r.updated_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as updated_at,
                    count(*) over () as total
               from reviews r join accounts a on a.id = r.account_id
              where r.tmdb_id = $1 and r.content <> '' and a.username is not null
                and private.can_view_account(r.account_id)
              order by r.updated_at desc, r.id
              limit $2"
        ),
        _ => concat!(
            "select r.id, a.username, a.display_name, a.avatar_url,
                    exists (select 1 from account_likes l where l.account_id = r.account_id and l.tmdb_id = r.tmdb_id) as author_liked,
                    r.content, r.is_spoiler, r.likes_count, r.rating::float8 as rating,
                    to_char(r.updated_at at time zone 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as updated_at,
                    count(*) over () as total
               from reviews r join accounts a on a.id = r.account_id
              where r.tmdb_id = $1 and r.content <> '' and a.username is not null
                and private.can_view_account(r.account_id)
              order by r.likes_count desc, r.updated_at desc, r.id
              limit $2"
        ),
    };
    let rows = sqlx::query_as::<_, Review>(sql)
        .bind(id)
        .bind(limit)
        .fetch_all(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(Reviews { total: rows.first().map(|row| row.total).unwrap_or(0), reviews: rows }))
}

// MARK: Popular lists

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct PopularList {
    id: Uuid,
    slug: String,
    title: String,
    items_count: i32,
    likes_count: i32,
    reviews_count: i32,
    username: String,
    display_name: Option<String>,
    avatar_url: Option<String>,
    #[sqlx(skip)]
    posters: Vec<Option<String>>,
}

pub async fn lists(
    State(state): State<AppState>,
    Path(id): Path<i32>,
    headers: HeaderMap,
) -> Result<Json<Vec<PopularList>>, ApiError> {
    let viewer = viewer(&state, &headers).await?;
    let mut tx = state.db.begin().await?;
    sqlx::query("select set_config('app.viewer_id', $1, true)")
        .bind(viewer.map(|id| id.to_string()).unwrap_or_default())
        .execute(&mut *tx)
        .await?;
    let mut rows = sqlx::query_as::<_, PopularList>(
        "select l.id, l.slug, l.title, l.items_count, l.likes_count, l.reviews_count,
                a.username, a.display_name, a.avatar_url
           from lists l join accounts a on a.id = l.account_id
          where not l.is_private and a.username is not null
            and private.can_view_account(l.account_id)
            and exists (select 1 from list_items i where i.list_id = l.id and i.tmdb_id = $1)
          order by l.likes_count desc, l.items_count desc
          limit 6",
    )
    .bind(id)
    .fetch_all(&mut *tx)
    .await?;
    if !rows.is_empty() {
        let ids: Vec<Uuid> = rows.iter().map(|row| row.id).collect();
        let previews: Vec<(Uuid, Option<String>)> =
            sqlx::query_as("select list_id, poster_path from get_list_previews($1, 4)")
                .bind(&ids)
                .fetch_all(&mut *tx)
                .await?;
        for (list, poster) in previews {
            if let Some(row) = rows.iter_mut().find(|row| row.id == list) {
                row.posters.push(poster);
            }
        }
    }
    tx.commit().await?;
    Ok(Json(rows))
}
