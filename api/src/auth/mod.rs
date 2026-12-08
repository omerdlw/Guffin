pub mod email;
pub mod oauth;
pub mod passkey;

use axum::{
    Json,
    extract::{FromRequestParts, State},
    http::{header, request::Parts},
};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use serde::Serialize;
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::{AppState, error::ApiError};

const SESSION_DAYS: i32 = 30;

pub fn random_token() -> String {
    URL_SAFE_NO_PAD.encode(rand::random::<[u8; 32]>())
}

pub fn sha256(data: &[u8]) -> Vec<u8> {
    Sha256::digest(data).to_vec()
}

pub fn normalize_email(email: &str) -> Result<String, ApiError> {
    let email = email.trim().to_lowercase();
    let valid = email.len() <= 254
        && email.split_once('@').is_some_and(|(local, domain)| {
            !local.is_empty() && domain.contains('.') && !domain.starts_with('.') && !domain.ends_with('.')
        })
        && !email.contains(char::is_whitespace);
    if valid { Ok(email) } else { Err(ApiError::BadRequest("invalid email")) }
}

pub async fn store_verification(
    state: &AppState,
    identifier: &str,
    value: &str,
    seconds: i32,
) -> Result<(), ApiError> {
    sqlx::query("delete from auth_verifications where identifier = $1")
        .bind(identifier)
        .execute(&state.db)
        .await?;
    sqlx::query(
        "insert into auth_verifications (identifier, value, expires_at)
         values ($1, $2, now() + make_interval(secs => $3))",
    )
    .bind(identifier)
    .bind(value)
    .bind(seconds)
    .execute(&state.db)
    .await?;
    Ok(())
}

pub async fn take_verification(state: &AppState, identifier: &str) -> Result<Option<String>, ApiError> {
    let row: Option<(String, bool)> = sqlx::query_as(
        "delete from auth_verifications where identifier = $1
         returning value, expires_at > now()",
    )
    .bind(identifier)
    .fetch_optional(&state.db)
    .await?;
    Ok(row.filter(|(_, fresh)| *fresh).map(|(value, _)| value))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionResponse {
    token: String,
    user: Me,
}

pub async fn create_session(state: &AppState, user_id: Uuid) -> Result<SessionResponse, ApiError> {
    let token = random_token();
    sqlx::query(
        "insert into auth_sessions (user_id, token, expires_at, ip_address, user_agent)
         values ($1, $2, now() + make_interval(days => $3), '', 'Guffin iOS')",
    )
    .bind(user_id)
    .bind(&token)
    .bind(SESSION_DAYS)
    .execute(&state.db)
    .await?;
    let user = load_me(state, user_id).await?;
    Ok(SessionResponse { token, user })
}

pub struct NewUser<'a> {
    pub email: &'a str,
    pub name: &'a str,
    pub image: Option<&'a str>,
}

pub async fn find_or_create_user(state: &AppState, user: NewUser<'_>) -> Result<Uuid, ApiError> {
    let existing: Option<(Uuid,)> = sqlx::query_as(
        "update auth_users set email_verified = true, updated_at = now()
         where lower(email) = $1 returning id",
    )
    .bind(user.email)
    .fetch_optional(&state.db)
    .await?;
    if let Some((id,)) = existing {
        return Ok(id);
    }
    let (id,): (Uuid,) = sqlx::query_as(
        "insert into auth_users (name, email, email_verified, image)
         values ($1, $2, true, $3) returning id",
    )
    .bind(user.name)
    .bind(user.email)
    .bind(user.image)
    .fetch_one(&state.db)
    .await?;
    Ok(id)
}

pub async fn viewer(state: &AppState, headers: &axum::http::HeaderMap) -> Result<Option<Uuid>, ApiError> {
    let Some(token) = headers
        .get(header::AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.strip_prefix("Bearer "))
    else {
        return Ok(None);
    };
    let row: Option<(Uuid,)> =
        sqlx::query_as("select user_id from auth_sessions where token = $1 and expires_at > now()")
            .bind(token)
            .fetch_optional(&state.db)
            .await?;
    Ok(row.map(|(id,)| id))
}

pub struct CurrentUser {
    pub id: Uuid,
    pub token: String,
}

impl FromRequestParts<AppState> for CurrentUser {
    type Rejection = ApiError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, Self::Rejection> {
        let token = parts
            .headers
            .get(header::AUTHORIZATION)
            .and_then(|value| value.to_str().ok())
            .and_then(|value| value.strip_prefix("Bearer "))
            .ok_or(ApiError::Unauthorized)?
            .to_string();
        let row: Option<(Uuid,)> = sqlx::query_as(
            "select user_id from auth_sessions where token = $1 and expires_at > now()",
        )
        .bind(&token)
        .fetch_optional(&state.db)
        .await?;
        let (id,) = row.ok_or(ApiError::Unauthorized)?;
        Ok(CurrentUser { id, token })
    }
}

#[derive(Serialize, sqlx::FromRow)]
#[serde(rename_all = "camelCase")]
pub struct Me {
    id: Uuid,
    email: String,
    name: String,
    username: Option<String>,
    display_name: Option<String>,
    avatar_url: Option<String>,
    bio: Option<String>,
    is_private: bool,
    passkeys: i64,
}

pub async fn load_me(state: &AppState, id: Uuid) -> Result<Me, ApiError> {
    Ok(sqlx::query_as::<_, Me>(
        "select u.id, u.email, u.name, a.username, a.display_name,
                coalesce(a.avatar_url, u.image) as avatar_url,
                a.bio, coalesce(a.is_private, false) as is_private,
                (select count(*) from auth_passkeys p where p.user_id = u.id) as passkeys
         from auth_users u
         left join accounts a on a.id = u.id
         where u.id = $1",
    )
    .bind(id)
    .fetch_one(&state.db)
    .await?)
}

pub async fn me(State(state): State<AppState>, user: CurrentUser) -> Result<Json<Me>, ApiError> {
    Ok(Json(load_me(&state, user.id).await?))
}

pub async fn sign_out(State(state): State<AppState>, user: CurrentUser) -> Result<Json<()>, ApiError> {
    sqlx::query("delete from auth_sessions where token = $1")
        .bind(&user.token)
        .execute(&state.db)
        .await?;
    Ok(Json(()))
}
