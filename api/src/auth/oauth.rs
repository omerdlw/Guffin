use axum::{
    extract::{Path, Query, State},
    response::Redirect,
};
use base64::{Engine, engine::general_purpose::URL_SAFE_NO_PAD};
use serde::Deserialize;
use uuid::Uuid;

use super::{NewUser, create_session, find_or_create_user, normalize_email, random_token, sha256};
use crate::{AppState, config::OAuthClient, error::ApiError};

#[derive(Clone, Copy, PartialEq)]
enum Provider {
    Google,
    Github,
}

impl Provider {
    fn parse(name: &str) -> Option<Self> {
        match name {
            "google" => Some(Provider::Google),
            "github" => Some(Provider::Github),
            _ => None,
        }
    }

    fn id(self) -> &'static str {
        match self {
            Provider::Google => "google",
            Provider::Github => "github",
        }
    }

    fn client(self, state: &AppState) -> Option<&OAuthClient> {
        match self {
            Provider::Google => state.config.google.as_ref(),
            Provider::Github => state.config.github.as_ref(),
        }
    }
}

fn callback_url(state: &AppState, provider: Provider) -> String {
    format!("{}/auth/oauth/{}/callback", state.config.public_url, provider.id())
}

fn to_app(state: &AppState, query: &str) -> Redirect {
    Redirect::to(&format!("{}?{query}", state.config.app_redirect))
}

pub async fn start(State(state): State<AppState>, Path(provider): Path<String>) -> Result<Redirect, ApiError> {
    let provider = Provider::parse(&provider).ok_or(ApiError::BadRequest("unknown provider"))?;
    let client = provider.client(&state).ok_or(ApiError::BadRequest("provider not configured"))?;
    let csrf = random_token();
    let verifier = random_token();
    let challenge = URL_SAFE_NO_PAD.encode(sha256(verifier.as_bytes()));
    super::store_verification(
        &state,
        &format!("mobile-oauth:{csrf}"),
        &format!("{}:{verifier}", provider.id()),
        600,
    )
    .await?;

    let base = match provider {
        Provider::Google => "https://accounts.google.com/o/oauth2/v2/auth",
        Provider::Github => "https://github.com/login/oauth/authorize",
    };
    let scope = match provider {
        Provider::Google => "openid email profile",
        Provider::Github => "read:user user:email",
    };
    let mut url = reqwest::Url::parse(base).expect("static url");
    url.query_pairs_mut()
        .append_pair("client_id", &client.id)
        .append_pair("redirect_uri", &callback_url(&state, provider))
        .append_pair("response_type", "code")
        .append_pair("scope", scope)
        .append_pair("state", &csrf)
        .append_pair("code_challenge", &challenge)
        .append_pair("code_challenge_method", "S256");
    if provider == Provider::Google {
        url.query_pairs_mut().append_pair("prompt", "select_account");
    }
    Ok(Redirect::to(url.as_str()))
}

#[derive(Deserialize)]
pub struct CallbackQuery {
    code: Option<String>,
    state: Option<String>,
    error: Option<String>,
}

pub async fn callback(
    State(state): State<AppState>,
    Path(provider): Path<String>,
    Query(query): Query<CallbackQuery>,
) -> Redirect {
    match finish(&state, &provider, query).await {
        Ok(token) => to_app(&state, &format!("token={token}")),
        Err(reason) => to_app(&state, &format!("error={reason}")),
    }
}

struct Profile {
    account_id: String,
    email: String,
    name: String,
    image: Option<String>,
    access_token: String,
    id_token: Option<String>,
    scope: Option<String>,
}

async fn finish(state: &AppState, provider: &str, query: CallbackQuery) -> Result<String, &'static str> {
    if query.error.is_some() {
        return Err("cancelled");
    }
    let provider = Provider::parse(provider).ok_or("unknown_provider")?;
    let client = provider.client(state).ok_or("not_configured")?;
    let (code, csrf) = query.code.zip(query.state).ok_or("missing_code")?;
    let stored = super::take_verification(state, &format!("mobile-oauth:{csrf}"))
        .await
        .map_err(|_| "server")?
        .ok_or("expired")?;
    let (stored_provider, verifier) = stored.split_once(':').ok_or("expired")?;
    if stored_provider != provider.id() {
        return Err("expired");
    }

    let profile = match provider {
        Provider::Google => google(state, client, &code, verifier).await,
        Provider::Github => github(state, client, &code, verifier).await,
    }
    .map_err(|error| {
        if let ApiError::Internal(detail) = &error {
            eprintln!("oauth {}: {detail}", provider.id());
        }
        "provider"
    })?;

    let user_id = link(state, provider, &profile).await.map_err(|_| "server")?;
    let session = create_session(state, user_id).await.map_err(|_| "server")?;
    Ok(session.token)
}

async fn link(state: &AppState, provider: Provider, profile: &Profile) -> Result<Uuid, ApiError> {
    let linked: Option<(Uuid,)> = sqlx::query_as(
        "update auth_accounts set access_token = $3, id_token = $4, scope = $5, updated_at = now()
         where provider_id = $1 and account_id = $2 returning user_id",
    )
    .bind(provider.id())
    .bind(&profile.account_id)
    .bind(&profile.access_token)
    .bind(&profile.id_token)
    .bind(&profile.scope)
    .fetch_optional(&state.db)
    .await?;
    if let Some((id,)) = linked {
        return Ok(id);
    }

    let user_id = find_or_create_user(
        state,
        NewUser { email: &profile.email, name: &profile.name, image: profile.image.as_deref() },
    )
    .await?;
    sqlx::query(
        "insert into auth_accounts (user_id, account_id, provider_id, access_token, id_token, scope)
         values ($1, $2, $3, $4, $5, $6)",
    )
    .bind(user_id)
    .bind(&profile.account_id)
    .bind(provider.id())
    .bind(&profile.access_token)
    .bind(&profile.id_token)
    .bind(&profile.scope)
    .execute(&state.db)
    .await?;
    Ok(user_id)
}

#[derive(Deserialize)]
struct TokenResponse {
    access_token: Option<String>,
    id_token: Option<String>,
    scope: Option<String>,
}

async fn exchange(
    state: &AppState,
    provider: Provider,
    client: &OAuthClient,
    code: &str,
    verifier: &str,
) -> Result<TokenResponse, ApiError> {
    let url = match provider {
        Provider::Google => "https://oauth2.googleapis.com/token",
        Provider::Github => "https://github.com/login/oauth/access_token",
    };
    let redirect = callback_url(state, provider);
    let response = state
        .http
        .post(url)
        .header("accept", "application/json")
        .form(&[
            ("client_id", client.id.as_str()),
            ("client_secret", client.secret.as_str()),
            ("code", code),
            ("code_verifier", verifier),
            ("redirect_uri", redirect.as_str()),
            ("grant_type", "authorization_code"),
        ])
        .send()
        .await?;
    let status = response.status();
    let body = response.text().await?;
    if !status.is_success() {
        return Err(ApiError::Internal(format!("token {status}: {body}")));
    }
    let token: TokenResponse =
        serde_json::from_str(&body).map_err(|_| ApiError::Internal(format!("token: {body}")))?;
    if token.access_token.is_none() {
        return Err(ApiError::Internal(format!("token: {body}")));
    }
    Ok(token)
}

async fn google(state: &AppState, client: &OAuthClient, code: &str, verifier: &str) -> Result<Profile, ApiError> {
    #[derive(Deserialize)]
    struct UserInfo {
        sub: String,
        email: Option<String>,
        email_verified: Option<bool>,
        name: Option<String>,
        picture: Option<String>,
    }
    let token = exchange(state, Provider::Google, client, code, verifier).await?;
    let access_token = token.access_token.unwrap_or_default();
    let info: UserInfo = state
        .http
        .get("https://openidconnect.googleapis.com/v1/userinfo")
        .bearer_auth(&access_token)
        .send()
        .await?
        .error_for_status()?
        .json()
        .await?;
    if info.email_verified != Some(true) {
        return Err(ApiError::Internal("google email not verified".into()));
    }
    let email = normalize_email(&info.email.unwrap_or_default())
        .map_err(|_| ApiError::Internal("google email missing".into()))?;
    Ok(Profile {
        account_id: info.sub,
        email,
        name: info.name.unwrap_or_default(),
        image: info.picture,
        access_token,
        id_token: token.id_token,
        scope: token.scope,
    })
}

async fn github(state: &AppState, client: &OAuthClient, code: &str, verifier: &str) -> Result<Profile, ApiError> {
    #[derive(Deserialize)]
    struct User {
        id: i64,
        login: String,
        name: Option<String>,
        avatar_url: Option<String>,
    }
    #[derive(Deserialize)]
    struct Email {
        email: String,
        primary: bool,
        verified: bool,
    }
    let token = exchange(state, Provider::Github, client, code, verifier).await?;
    let access_token = token.access_token.unwrap_or_default();
    let get = |url: &'static str| {
        state
            .http
            .get(url)
            .bearer_auth(&access_token)
            .header("user-agent", "guffin-api")
            .header("accept", "application/vnd.github+json")
    };
    let user: User = get("https://api.github.com/user").send().await?.error_for_status()?.json().await?;
    let emails: Vec<Email> = get("https://api.github.com/user/emails").send().await?.error_for_status()?.json().await?;
    let email = emails
        .iter()
        .find(|email| email.primary && email.verified)
        .or_else(|| emails.iter().find(|email| email.verified))
        .ok_or_else(|| ApiError::Internal("github has no verified email".into()))?;
    Ok(Profile {
        account_id: user.id.to_string(),
        email: normalize_email(&email.email).map_err(|_| ApiError::Internal("github email invalid".into()))?,
        name: user.name.filter(|name| !name.is_empty()).unwrap_or(user.login),
        image: user.avatar_url,
        access_token,
        id_token: None,
        scope: token.scope,
    })
}
