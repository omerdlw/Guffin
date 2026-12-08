use axum::{Json, extract::State};
use serde::Deserialize;

use super::{NewUser, SessionResponse, create_session, find_or_create_user, normalize_email, sha256};
use crate::{AppState, error::ApiError, mail};

const EXPIRES_SECONDS: i32 = 600;
const RESEND_AFTER_SECONDS: i32 = 30;
const ALLOWED_ATTEMPTS: u32 = 5;

fn identifier(email: &str) -> String {
    format!("mobile-sign-in-otp:{email}")
}

/// `.test` is reserved (RFC 2606), so these addresses can't receive mail and are used for seeded accounts.
fn is_test_account(state: &AppState, email: &str) -> bool {
    state.config.test_accounts && email.ends_with("@guffin.test")
}

#[derive(Deserialize)]
pub struct SendBody {
    email: String,
}

pub async fn send(State(state): State<AppState>, Json(body): Json<SendBody>) -> Result<Json<()>, ApiError> {
    let email = normalize_email(&body.email)?;
    if is_test_account(&state, &email) {
        return Ok(Json(()));
    }
    let recent: Option<(bool,)> = sqlx::query_as(
        "select created_at > now() - make_interval(secs => $2)
         from auth_verifications where identifier = $1",
    )
    .bind(identifier(&email))
    .bind(RESEND_AFTER_SECONDS)
    .fetch_optional(&state.db)
    .await?;
    if recent.is_some_and(|(recent,)| recent) {
        return Err(ApiError::TooManyRequests);
    }

    let code = format!("{:06}", rand::random::<u32>() % 1_000_000);
    let value = format!("{}:0", hex::encode(sha256(code.as_bytes())));
    super::store_verification(&state, &identifier(&email), &value, EXPIRES_SECONDS).await?;
    mail::send(
        &state,
        &email,
        &format!("{code} is your Guffin code"),
        &format!(
            "Use this code to sign in to Guffin:\n\n{code}\n\nIt expires in 10 minutes. If you didn't ask for it, you can ignore this email."
        ),
    )
    .await?;
    Ok(Json(()))
}

#[derive(Deserialize)]
pub struct VerifyBody {
    email: String,
    code: String,
}

pub async fn verify(
    State(state): State<AppState>,
    Json(body): Json<VerifyBody>,
) -> Result<Json<SessionResponse>, ApiError> {
    let email = normalize_email(&body.email)?;
    if is_test_account(&state, &email) {
        let user_id = find_or_create_user(&state, NewUser { email: &email, name: "", image: None }).await?;
        return Ok(Json(create_session(&state, user_id).await?));
    }
    let id = identifier(&email);
    let row: Option<(String, i32)> = sqlx::query_as(
        "select value, extract(epoch from expires_at - now())::int
         from auth_verifications where identifier = $1 and expires_at > now()",
    )
    .bind(&id)
    .fetch_optional(&state.db)
    .await?;
    let (value, remaining) = row.ok_or(ApiError::BadRequest("code expired"))?;
    let (hash, attempts) = value.rsplit_once(':').unwrap_or((&value, "0"));
    let attempts: u32 = attempts.parse().unwrap_or(ALLOWED_ATTEMPTS);

    if hex::encode(sha256(body.code.trim().as_bytes())) != hash {
        if attempts + 1 >= ALLOWED_ATTEMPTS {
            super::take_verification(&state, &id).await?;
            return Err(ApiError::BadRequest("too many attempts"));
        }
        let next = format!("{hash}:{}", attempts + 1);
        super::store_verification(&state, &id, &next, remaining.max(1)).await?;
        return Err(ApiError::BadRequest("invalid code"));
    }

    if super::take_verification(&state, &id).await?.is_none() {
        return Err(ApiError::BadRequest("code expired"));
    }
    let user_id = find_or_create_user(&state, NewUser { email: &email, name: "", image: None }).await?;
    Ok(Json(create_session(&state, user_id).await?))
}
