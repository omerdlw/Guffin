use axum::{
    Json,
    extract::{Path, State},
};
use serde::{Deserialize, Serialize};
use sqlx::{Postgres, Transaction};
use uuid::Uuid;

use crate::{
    AppState,
    auth::CurrentUser,
    error::ApiError,
    log::{Snapshot, snapshot},
};

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct MyList {
    id: Uuid,
    title: String,
    items_count: i32,
    is_private: bool,
    contains: bool,
    #[sqlx(skip)]
    posters: Vec<Option<String>>,
}

#[derive(Deserialize)]
pub struct SetInput {
    active: bool,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateInput {
    title: String,
    #[serde(default)]
    is_private: bool,
}

pub async fn mine(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<i32>,
) -> Result<Json<Vec<MyList>>, ApiError> {
    let mut tx = state.db.begin().await?;
    let lists = load(&mut tx, user.id, id, None).await?;
    tx.commit().await?;
    Ok(Json(lists))
}

pub async fn set(
    State(state): State<AppState>,
    user: CurrentUser,
    Path((id, list)): Path<(i32, Uuid)>,
    Json(input): Json<SetInput>,
) -> Result<Json<MyList>, ApiError> {
    let snapshot = if input.active { Some(snapshot(&state, id).await?) } else { None };
    let mut tx = state.db.begin().await?;
    let (owned,): (bool,) = sqlx::query_as("select exists (select 1 from lists where id = $1 and account_id = $2)")
        .bind(list)
        .bind(user.id)
        .fetch_one(&mut *tx)
        .await?;
    if !owned {
        return Err(ApiError::BadRequest("that list no longer exists"));
    }
    match snapshot {
        Some(snapshot) => {
            require_watched(&mut tx, user.id, id).await?;
            insert_item(&mut tx, list, id, &snapshot).await?;
        }
        None => {
            sqlx::query("delete from list_items where list_id = $1 and tmdb_id = $2")
                .bind(list)
                .bind(id)
                .execute(&mut *tx)
                .await?;
        }
    }
    let row = load(&mut tx, user.id, id, Some(list))
        .await?
        .pop()
        .ok_or(ApiError::BadRequest("that list no longer exists"))?;
    tx.commit().await?;
    Ok(Json(row))
}

pub async fn create(
    State(state): State<AppState>,
    user: CurrentUser,
    Path(id): Path<i32>,
    Json(input): Json<CreateInput>,
) -> Result<Json<MyList>, ApiError> {
    let title = input.title.trim().to_string();
    let length = title.chars().count();
    if length == 0 {
        return Err(ApiError::BadRequest("name the list"));
    }
    if length > 100 {
        return Err(ApiError::BadRequest("list names can be up to 100 characters"));
    }
    let snapshot = snapshot(&state, id).await?;
    let mut tx = state.db.begin().await?;
    require_watched(&mut tx, user.id, id).await?;
    let (list,): (Uuid,) =
        sqlx::query_as("insert into lists (account_id, title, is_private) values ($1, $2, $3) returning id")
            .bind(user.id)
            .bind(&title)
            .bind(input.is_private)
            .fetch_one(&mut *tx)
            .await?;
    insert_item(&mut tx, list, id, &snapshot).await?;
    let row = load(&mut tx, user.id, id, Some(list))
        .await?
        .pop()
        .ok_or_else(|| ApiError::Internal("created list vanished".into()))?;
    tx.commit().await?;
    Ok(Json(row))
}

async fn require_watched(tx: &mut Transaction<'_, Postgres>, account: Uuid, id: i32) -> Result<(), ApiError> {
    let (watched,): (bool,) =
        sqlx::query_as("select exists (select 1 from account_watched where account_id = $1 and tmdb_id = $2)")
            .bind(account)
            .bind(id)
            .fetch_one(&mut **tx)
            .await?;
    if watched { Ok(()) } else { Err(ApiError::BadRequest("log the film as watched before listing it")) }
}

async fn insert_item(tx: &mut Transaction<'_, Postgres>, list: Uuid, id: i32, snapshot: &Snapshot) -> Result<(), ApiError> {
    let inserted = sqlx::query(
        "insert into list_items (list_id, tmdb_id, title, poster_path, backdrop_path, release_date, payload)
         values ($1, $2, $3, $4, $5, $6::date, $7::jsonb)
         on conflict (list_id, tmdb_id) do nothing",
    )
    .bind(list)
    .bind(id)
    .bind(&snapshot.title)
    .bind(&snapshot.poster_path)
    .bind(&snapshot.backdrop_path)
    .bind(&snapshot.release_date)
    .bind(&snapshot.payload)
    .execute(&mut **tx)
    .await;
    if let Err(error) = inserted {
        if error.as_database_error().and_then(|e| e.code()).as_deref() == Some("54000") {
            return Err(ApiError::BadRequest("that list is full"));
        }
        return Err(error.into());
    }
    Ok(())
}

async fn load(
    tx: &mut Transaction<'_, Postgres>,
    account: Uuid,
    id: i32,
    only: Option<Uuid>,
) -> Result<Vec<MyList>, ApiError> {
    let mut rows = sqlx::query_as::<_, MyList>(
        "select l.id, l.title, l.items_count, l.is_private,
                exists (select 1 from list_items i where i.list_id = l.id and i.tmdb_id = $2) as contains
           from lists l
          where l.account_id = $1 and ($3::uuid is null or l.id = $3)
          order by l.updated_at desc
          limit 100",
    )
    .bind(account)
    .bind(id)
    .bind(only)
    .fetch_all(&mut **tx)
    .await?;
    let ids: Vec<Uuid> = rows.iter().filter(|row| row.items_count > 0).map(|row| row.id).collect();
    if !ids.is_empty() {
        let previews: Vec<(Uuid, Option<String>)> =
            sqlx::query_as("select list_id, poster_path from get_list_previews($1, 3)")
                .bind(&ids)
                .fetch_all(&mut **tx)
                .await?;
        for (list, poster) in previews {
            if let Some(row) = rows.iter_mut().find(|row| row.id == list) {
                row.posters.push(poster);
            }
        }
    }
    Ok(rows)
}
