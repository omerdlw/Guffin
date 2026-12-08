//! Profiles, follows, a member's showcase (library, lists, favourites) and the friends feed.
//!
//! The API talks to Postgres directly, so row-level security doesn't apply here. `can_view`
//! carries the same rule the web app's policies do: a private account's library is visible only
//! to its owner and to accepted followers.

use axum::{
    Json,
    extract::{Path, Query, State},
    http::HeaderMap,
};
use serde::{Deserialize, Serialize};
use sqlx::{Postgres, Transaction};
use uuid::Uuid;

use crate::{
    AppState,
    auth::{self, CurrentUser},
    error::ApiError,
};

const PAGE: i64 = 40;

#[derive(Deserialize)]
pub struct PageQuery {
    #[serde(default)]
    page: i64,
}

impl PageQuery {
    fn offset(&self) -> i64 {
        self.page.max(0) * PAGE
    }
}

#[derive(sqlx::FromRow)]
struct Target {
    id: Uuid,
    is_private: bool,
}

async fn find(state: &AppState, username: &str) -> Result<Target, ApiError> {
    sqlx::query_as::<_, Target>(
        "select id, is_private from accounts where lower(username) = lower($1) and is_active",
    )
    .bind(username)
    .fetch_optional(&state.db)
    .await?
    .ok_or(ApiError::NotFound)
}

/// `none`, `pending` (asked, or turned down: that's not revealed) or `accepted`.
async fn relationship(state: &AppState, from: Uuid, to: Uuid) -> Result<&'static str, ApiError> {
    let row: Option<(String,)> =
        sqlx::query_as("select status from account_follows where follower_id = $1 and following_id = $2")
            .bind(from)
            .bind(to)
            .fetch_optional(&state.db)
            .await?;
    Ok(match row.as_ref().map(|(status,)| status.as_str()) {
        Some("accepted") => "accepted",
        Some(_) => "pending",
        None => "none",
    })
}

async fn can_view(state: &AppState, viewer: Option<Uuid>, target: &Target) -> Result<bool, ApiError> {
    if !target.is_private {
        return Ok(true);
    }
    let Some(viewer) = viewer else { return Ok(false) };
    if viewer == target.id {
        return Ok(true);
    }
    Ok(relationship(state, viewer, target.id).await? == "accepted")
}

/// Database triggers decide who may move a follow from the viewer setting, so writes declare it.
async fn as_viewer(tx: &mut Transaction<'_, Postgres>, id: Uuid) -> Result<(), ApiError> {
    sqlx::query("select set_config('app.viewer_id', $1, true)")
        .bind(id.to_string())
        .execute(&mut **tx)
        .await?;
    Ok(())
}

/// Resolves the account a request is about and checks the viewer may look inside it.
async fn visible(state: &AppState, headers: &HeaderMap, username: &str) -> Result<Target, ApiError> {
    let viewer = auth::viewer(state, headers).await?;
    let target = find(state, username).await?;
    if can_view(state, viewer, &target).await? { Ok(target) } else { Err(ApiError::Forbidden) }
}

// MARK: Profile

#[derive(Serialize, sqlx::FromRow, Default)]
struct Stats {
    watched: i32,
    diary: i32,
    reviews: i32,
    watchlist: i32,
    likes: i32,
    lists: i32,
    followers: i32,
    following: i32,
}

#[derive(sqlx::FromRow)]
struct ProfileRow {
    id: Uuid,
    username: Option<String>,
    display_name: Option<String>,
    avatar_url: Option<String>,
    bio: Option<String>,
    is_private: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    id: Uuid,
    username: Option<String>,
    display_name: Option<String>,
    avatar_url: Option<String>,
    bio: Option<String>,
    is_private: bool,
    is_me: bool,
    relationship: &'static str,
    follows_me: bool,
    locked: bool,
    stats: Stats,
}

async fn profile(state: &AppState, viewer: Option<Uuid>, id: Uuid) -> Result<Profile, ApiError> {
    let row = sqlx::query_as::<_, ProfileRow>(
        "select a.id, a.username, a.display_name, coalesce(a.avatar_url, u.image) as avatar_url,
                a.bio, a.is_private
           from accounts a join auth_users u on u.id = a.id
          where a.id = $1 and a.is_active",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .ok_or(ApiError::NotFound)?;
    let stats = sqlx::query_as::<_, Stats>(
        "select watched_count as watched, diary_count as diary, reviews_count as reviews,
                watchlist_count as watchlist, likes_count as likes, lists_count as lists,
                followers_count as followers, following_count as following
           from account_stats where account_id = $1",
    )
    .bind(id)
    .fetch_optional(&state.db)
    .await?
    .unwrap_or_default();

    let is_me = viewer == Some(id);
    let (relationship, follows_me) = match viewer {
        Some(viewer) if !is_me => (
            relationship(state, viewer, id).await?,
            self::relationship(state, id, viewer).await? == "accepted",
        ),
        _ => ("none", false),
    };
    let target = Target { id, is_private: row.is_private };
    Ok(Profile {
        id,
        username: row.username,
        display_name: row.display_name,
        avatar_url: row.avatar_url,
        bio: row.bio,
        is_private: row.is_private,
        is_me,
        relationship,
        follows_me,
        locked: !can_view(state, viewer, &target).await?,
        stats,
    })
}

pub async fn account(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(username): Path<String>,
) -> Result<Json<Profile>, ApiError> {
    let viewer = auth::viewer(&state, &headers).await?;
    let target = find(&state, &username).await?;
    Ok(Json(profile(&state, viewer, target.id).await?))
}

pub async fn my_profile(State(state): State<AppState>, user: CurrentUser) -> Result<Json<Profile>, ApiError> {
    Ok(Json(profile(&state, Some(user.id), user.id).await?))
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProfileInput {
    username: Option<String>,
    display_name: Option<String>,
    bio: Option<String>,
    is_private: Option<bool>,
}

fn valid_username(name: &str) -> bool {
    let edge = |c: char| c.is_ascii_lowercase() || c.is_ascii_digit();
    (3..=30).contains(&name.len())
        && name.chars().all(|c| edge(c) || c == '_' || c == '-')
        && name.starts_with(edge)
        && name.ends_with(edge)
}

pub async fn update_me(
    State(state): State<AppState>,
    user: CurrentUser,
    Json(input): Json<ProfileInput>,
) -> Result<Json<auth::Me>, ApiError> {
    let username = input.username.map(|name| name.trim().to_lowercase());
    if username.as_deref().is_some_and(|name| !valid_username(name)) {
        return Err(ApiError::BadRequest("usernames are 3-30 letters, numbers, - or _"));
    }
    let display_name = input.display_name.map(|name| name.trim().to_string());
    if display_name.as_deref().is_some_and(|name| name.chars().count() > 50) {
        return Err(ApiError::BadRequest("names are at most 50 characters"));
    }
    let bio = input.bio.map(|bio| bio.trim().to_string());
    if bio.as_deref().is_some_and(|bio| bio.chars().count() > 300) {
        return Err(ApiError::BadRequest("bios are at most 300 characters"));
    }

    let mut tx = state.db.begin().await?;
    as_viewer(&mut tx, user.id).await?;
    let result = sqlx::query(
        "update accounts set
             username = coalesce($2, username),
             display_name = case when $3::text is null then display_name else nullif($3, '') end,
             bio = case when $4::text is null then bio else nullif($4, '') end,
             is_private = coalesce($5, is_private),
             updated_at = now()
          where id = $1",
    )
    .bind(user.id)
    .bind(&username)
    .bind(&display_name)
    .bind(&bio)
    .bind(input.is_private)
    .execute(&mut *tx)
    .await;
    let result = match result {
        Ok(result) => result,
        Err(sqlx::Error::Database(error)) if error.code().as_deref() == Some("23505") => {
            return Err(ApiError::BadRequest("that username is taken"));
        }
        Err(sqlx::Error::Database(error)) if error.code().as_deref() == Some("23514") => {
            return Err(ApiError::BadRequest("that username isn't allowed"));
        }
        Err(error) => return Err(error.into()),
    };
    if result.rows_affected() == 0 {
        return Err(ApiError::NotFound);
    }
    tx.commit().await?;
    Ok(Json(auth::load_me(&state, user.id).await?))
}

// MARK: Showcase

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Item {
    tmdb_id: i32,
    title: String,
    poster_path: Option<String>,
    backdrop_path: Option<String>,
    release_date: Option<String>,
}

async fn items(state: &AppState, kind: &str, id: Uuid, page: &PageQuery) -> Result<Vec<Item>, ApiError> {
    let sql = match kind {
        "watched" => {
            "select tmdb_id, title, poster_path, backdrop_path, release_date::text as release_date
               from account_watched where account_id = $1 order by last_watched_at desc limit $2 offset $3"
        }
        "watchlist" => {
            "select tmdb_id, title, poster_path, backdrop_path, release_date::text as release_date
               from account_watchlist where account_id = $1 order by created_at desc limit $2 offset $3"
        }
        "likes" => {
            "select tmdb_id, title, poster_path, backdrop_path, release_date::text as release_date
               from account_likes where account_id = $1 order by created_at desc limit $2 offset $3"
        }
        _ => return Err(ApiError::NotFound),
    };
    Ok(sqlx::query_as::<_, Item>(sql)
        .bind(id)
        .bind(PAGE)
        .bind(page.offset())
        .fetch_all(&state.db)
        .await?)
}

pub async fn library(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path((username, kind)): Path<(String, String)>,
    Query(page): Query<PageQuery>,
) -> Result<Json<Vec<Item>>, ApiError> {
    let target = visible(&state, &headers, &username).await?;
    Ok(Json(items(&state, &kind, target.id, &page).await?))
}

pub async fn my_library(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(kind): Path<String>,
    Query(page): Query<PageQuery>,
) -> Result<Json<Vec<Item>>, ApiError> {
    Ok(Json(items(&state, &kind, user.id, &page).await?))
}

/// The five pinned favourites, in the order the member chose.
async fn favorites_of(state: &AppState, id: Uuid) -> Result<Vec<Item>, ApiError> {
    Ok(sqlx::query_as::<_, Item>(
        "select l.tmdb_id, l.title, l.poster_path, l.backdrop_path, l.release_date::text as release_date
           from account_favorites f
           join account_likes l on l.account_id = f.account_id and l.tmdb_id = f.tmdb_id
          where f.account_id = $1 order by f.position limit 5",
    )
    .bind(id)
    .fetch_all(&state.db)
    .await?)
}

pub async fn favorites(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(username): Path<String>,
) -> Result<Json<Vec<Item>>, ApiError> {
    let target = visible(&state, &headers, &username).await?;
    Ok(Json(favorites_of(&state, target.id).await?))
}

pub async fn my_favorites(State(state): State<AppState>, user: CurrentUser) -> Result<Json<Vec<Item>>, ApiError> {
    Ok(Json(favorites_of(&state, user.id).await?))
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct ListSummary {
    id: Uuid,
    title: String,
    items_count: i32,
    likes_count: i32,
    is_private: bool,
    #[sqlx(skip)]
    posters: Vec<Option<String>>,
}

async fn lists_of(state: &AppState, id: Uuid, include_private: bool) -> Result<Vec<ListSummary>, ApiError> {
    let mut rows = sqlx::query_as::<_, ListSummary>(
        "select id, title, items_count, likes_count, is_private
           from lists where account_id = $1 and ($2 or not is_private)
          order by updated_at desc limit 100",
    )
    .bind(id)
    .bind(include_private)
    .fetch_all(&state.db)
    .await?;
    let ids: Vec<Uuid> = rows.iter().filter(|row| row.items_count > 0).map(|row| row.id).collect();
    if !ids.is_empty() {
        let previews: Vec<(Uuid, Option<String>)> =
            sqlx::query_as("select list_id, poster_path from get_list_previews($1, 3)")
                .bind(&ids)
                .fetch_all(&state.db)
                .await?;
        for (list, poster) in previews {
            if let Some(row) = rows.iter_mut().find(|row| row.id == list) {
                row.posters.push(poster);
            }
        }
    }
    Ok(rows)
}

pub async fn lists(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(username): Path<String>,
) -> Result<Json<Vec<ListSummary>>, ApiError> {
    let viewer = auth::viewer(&state, &headers).await?;
    let target = visible(&state, &headers, &username).await?;
    Ok(Json(lists_of(&state, target.id, viewer == Some(target.id)).await?))
}

pub async fn my_lists(State(state): State<AppState>, user: CurrentUser) -> Result<Json<Vec<ListSummary>>, ApiError> {
    Ok(Json(lists_of(&state, user.id, true).await?))
}

// MARK: Follows

#[derive(Serialize)]
pub struct Relationship {
    relationship: &'static str,
}

pub async fn follow(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(username): Path<String>,
) -> Result<Json<Relationship>, ApiError> {
    let target = find(&state, &username).await?;
    if target.id == user.id {
        return Err(ApiError::BadRequest("you can't follow yourself"));
    }
    // The database accepts only the status the target's privacy implies for a new follow.
    let status = if target.is_private { "pending" } else { "accepted" };
    let mut tx = state.db.begin().await?;
    as_viewer(&mut tx, user.id).await?;
    sqlx::query(
        "insert into account_follows (follower_id, following_id, status) values ($1, $2, $3)
         on conflict (follower_id, following_id) do nothing",
    )
    .bind(user.id)
    .bind(target.id)
    .bind(status)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(Relationship { relationship: relationship(&state, user.id, target.id).await? }))
}

pub async fn unfollow(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(username): Path<String>,
) -> Result<Json<Relationship>, ApiError> {
    let target = find(&state, &username).await?;
    let mut tx = state.db.begin().await?;
    as_viewer(&mut tx, user.id).await?;
    sqlx::query("delete from account_follows where follower_id = $1 and following_id = $2")
        .bind(user.id)
        .bind(target.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(Relationship { relationship: "none" }))
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Person {
    id: Uuid,
    username: Option<String>,
    display_name: Option<String>,
    avatar_url: Option<String>,
    /// The viewer's relationship to this person.
    relationship: String,
}

/// `$2` is the viewer (or null).
macro_rules! people {
    ($tail:literal) => {
        concat!(
            "select a.id, a.username, a.display_name, coalesce(a.avatar_url, u.image) as avatar_url,
                    case coalesce((select v.status from account_follows v
                                    where v.follower_id = $2 and v.following_id = a.id), 'none')
                         when 'accepted' then 'accepted' when 'none' then 'none' else 'pending' end as relationship
               from accounts a join auth_users u on u.id = a.id ",
            $tail
        )
    };
}

pub async fn followers(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(username): Path<String>,
    Query(page): Query<PageQuery>,
) -> Result<Json<Vec<Person>>, ApiError> {
    let viewer = auth::viewer(&state, &headers).await?;
    let target = visible(&state, &headers, &username).await?;
    Ok(Json(
        sqlx::query_as::<_, Person>(people!(
            "join account_follows f on f.follower_id = a.id
              where f.following_id = $1 and f.status = 'accepted' and a.is_active
              order by f.created_at desc limit $3 offset $4"
        ))
        .bind(target.id)
        .bind(viewer)
        .bind(PAGE)
        .bind(page.offset())
        .fetch_all(&state.db)
        .await?,
    ))
}

pub async fn following(
    State(state): State<AppState>,
    headers: HeaderMap,
    Path(username): Path<String>,
    Query(page): Query<PageQuery>,
) -> Result<Json<Vec<Person>>, ApiError> {
    let viewer = auth::viewer(&state, &headers).await?;
    let target = visible(&state, &headers, &username).await?;
    Ok(Json(
        sqlx::query_as::<_, Person>(people!(
            "join account_follows f on f.following_id = a.id
              where f.follower_id = $1 and f.status = 'accepted' and a.is_active
              order by f.created_at desc limit $3 offset $4"
        ))
        .bind(target.id)
        .bind(viewer)
        .bind(PAGE)
        .bind(page.offset())
        .fetch_all(&state.db)
        .await?,
    ))
}

pub async fn requests(State(state): State<AppState>, user: CurrentUser) -> Result<Json<Vec<Person>>, ApiError> {
    Ok(Json(
        sqlx::query_as::<_, Person>(people!(
            "join account_follows f on f.follower_id = a.id
              where f.following_id = $1 and f.status = 'pending' and a.is_active
              order by f.created_at desc limit 100"
        ))
        .bind(user.id)
        .bind(user.id)
        .fetch_all(&state.db)
        .await?,
    ))
}

#[derive(Deserialize)]
pub struct Answer {
    accept: bool,
}

pub async fn answer(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(follower): Path<Uuid>,
    Json(answer): Json<Answer>,
) -> Result<Json<()>, ApiError> {
    let mut tx = state.db.begin().await?;
    as_viewer(&mut tx, user.id).await?;
    let result = sqlx::query(
        "update account_follows set status = $3, responded_at = now()
          where follower_id = $1 and following_id = $2 and status = 'pending'",
    )
    .bind(follower)
    .bind(user.id)
    .bind(if answer.accept { "accepted" } else { "rejected" })
    .execute(&mut *tx)
    .await?;
    if result.rows_affected() == 0 {
        return Err(ApiError::NotFound);
    }
    tx.commit().await?;
    Ok(Json(()))
}

#[derive(Deserialize)]
pub struct SearchQuery {
    #[serde(default)]
    q: String,
}

pub async fn people(
    State(state): State<AppState>,
    headers: HeaderMap,
    Query(search): Query<SearchQuery>,
) -> Result<Json<Vec<Person>>, ApiError> {
    let query = search.q.trim();
    if query.chars().count() < 2 {
        return Ok(Json(Vec::new()));
    }
    let viewer = auth::viewer(&state, &headers).await?;
    let pattern = format!("{}%", query.replace('\\', "\\\\").replace('%', "\\%").replace('_', "\\_"));
    Ok(Json(
        sqlx::query_as::<_, Person>(people!(
            "where a.is_active and a.username is not null
               and ($1::uuid is null or a.id <> $1)
               and (a.username ilike $3 or a.display_name ilike $3)
             order by a.username limit 20"
        ))
        .bind(viewer)
        .bind(viewer)
        .bind(pattern)
        .fetch_all(&state.db)
        .await?,
    ))
}

// MARK: Feed

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Activity {
    id: Uuid,
    kind: String,
    account_id: Uuid,
    username: Option<String>,
    display_name: Option<String>,
    avatar_url: Option<String>,
    tmdb_id: Option<i32>,
    title: Option<String>,
    poster_path: Option<String>,
    target_username: Option<String>,
    created_at: String,
}

/// What the people I follow have been doing, newest first.
pub async fn feed(
    State(state): State<AppState>,
    user: CurrentUser,
    Query(page): Query<PageQuery>,
) -> Result<Json<Vec<Activity>>, ApiError> {
    Ok(Json(
        sqlx::query_as::<_, Activity>(
            "select act.id, act.type as kind, a.id as account_id, a.username, a.display_name,
                    coalesce(a.avatar_url, u.image) as avatar_url, act.tmdb_id,
                    coalesce(fc.title, act.payload->>'title') as title,
                    fc.poster_path, t.username as target_username,
                    to_char(act.created_at at time zone 'utc', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"') as created_at
               from account_activity act
               join accounts a on a.id = act.account_id
               join auth_users u on u.id = a.id
               left join film_catalog fc on fc.tmdb_id = act.tmdb_id
               left join accounts t on t.id = act.target_account_id
              where act.account_id in (select following_id from account_follows
                                        where follower_id = $1 and status = 'accepted')
                and a.is_active
                and act.type in ('WATCHED_ADDED', 'WATCH_DIARY_LOGGED', 'WATCH_DIARY_REWATCHED', 'LIKED_ADDED',
                                 'WATCHLIST_ADDED', 'REVIEW_PUBLISHED', 'RATING_LOGGED', 'FOLLOW_CREATED')
              order by act.created_at desc limit $2 offset $3",
        )
        .bind(user.id)
        .bind(PAGE)
        .bind(page.offset())
        .fetch_all(&state.db)
        .await?,
    ))
}
