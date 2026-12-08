mod auth;
mod config;
mod error;
mod films;
mod lists;
mod log;
mod mail;
mod ratelimit;
mod social;
mod tmdb;

use axum::{
    Router, middleware,
    routing::{get, post, put},
};
use sqlx::postgres::PgPoolOptions;
use std::{sync::Arc, time::Duration};

const TMDB_REQUESTS_PER_MINUTE: u32 = 120;

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::PgPool,
    pub http: reqwest::Client,
    pub config: Arc<config::Config>,
}

#[tokio::main]
async fn main() {
    dotenvy::dotenv().ok();
    let url = std::env::var("DATABASE_URL").expect("DATABASE_URL is not set");
    let db = PgPoolOptions::new()
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(5))
        .connect_lazy(&url)
        .expect("DATABASE_URL is invalid");

    // Every TMDB read spends the one shared TMDB quota, so each client gets a fair share of it.
    let limiter = ratelimit::RateLimiter::new(
        TMDB_REQUESTS_PER_MINUTE,
        Duration::from_secs(60),
        std::env::var("TRUST_PROXY").is_ok_and(|value| value == "1" || value == "true"),
    );
    let tmdb = Router::new()
        .route("/tmdb/lists/{kind}", get(tmdb::list))
        .route("/tmdb/discover", get(tmdb::discover))
        .route("/tmdb/search", get(tmdb::search))
        .route("/tmdb/genres", get(tmdb::genres))
        .route("/tmdb/films/{id}", get(tmdb::film))
        .route("/tmdb/people/{id}", get(tmdb::person))
        .route("/tmdb/people/{id}/credits", get(tmdb::person_credits))
        .route("/tmdb/collections/{id}", get(tmdb::collection))
        .route_layer(middleware::from_fn_with_state(limiter, ratelimit::limit));

    let app = Router::new()
        .route("/", get(|| async { "Hello, world" }))
        .route("/films/{id}/stats", get(films::stats))
        .route("/films/{id}/ratings", get(films::ratings))
        .route("/films/{id}/reviews", get(films::reviews))
        .route("/films/{id}/lists", get(films::lists))
        .route("/films/{id}/log", get(log::read).post(log::save).delete(log::remove))
        .route("/films/{id}/watchlist", put(log::watchlist))
        .route("/films/{id}/my-lists", get(lists::mine).post(lists::create))
        .route("/films/{id}/my-lists/{list}", put(lists::set))
        .merge(tmdb)
        .route("/auth/email/send", post(auth::email::send))
        .route("/auth/email/verify", post(auth::email::verify))
        .route("/auth/oauth/{provider}/start", get(auth::oauth::start))
        .route("/auth/oauth/{provider}/callback", get(auth::oauth::callback))
        .route("/auth/passkey/options", post(auth::passkey::sign_in_options))
        .route("/auth/passkey/verify", post(auth::passkey::sign_in))
        .route("/auth/sign-out", post(auth::sign_out))
        .route("/me", get(auth::me).patch(social::update_me))
        .route("/me/profile", get(social::my_profile))
        .route("/me/library/{kind}", get(social::my_library))
        .route("/me/favorites", get(social::my_favorites))
        .route("/me/lists", get(social::my_lists))
        .route("/me/follow-requests", get(social::requests))
        .route("/me/follow-requests/{follower}", put(social::answer))
        .route("/feed", get(social::feed))
        .route("/people", get(social::people))
        .route("/accounts/{username}", get(social::account))
        .route("/accounts/{username}/library/{kind}", get(social::library))
        .route("/accounts/{username}/favorites", get(social::favorites))
        .route("/accounts/{username}/lists", get(social::lists))
        .route("/accounts/{username}/followers", get(social::followers))
        .route("/accounts/{username}/following", get(social::following))
        .route("/accounts/{username}/follow", put(social::follow).delete(social::unfollow))
        .route("/me/passkeys/options", post(auth::passkey::register_options))
        .route("/me/passkeys", post(auth::passkey::register))
        .with_state(AppState {
            db,
            http: reqwest::Client::builder()
                .timeout(Duration::from_secs(10))
                .build()
                .expect("http client"),
            config: Arc::new(config::Config::from_env()),
        });

    let port = std::env::var("PORT").unwrap_or_else(|_| "8080".into());
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{port}"))
        .await
        .unwrap();
    println!("listening on http://localhost:{port}");
    axum::serve(listener, app.into_make_service_with_connect_info::<std::net::SocketAddr>())
        .await
        .unwrap();
}
