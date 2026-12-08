use axum::{
    body::Bytes,
    extract::{Path, Query, State},
    http::{StatusCode, header},
    response::{IntoResponse, Response},
};
use serde::Deserialize;

use crate::{AppState, error::ApiError};

const BASE: &str = "https://api.themoviedb.org/3";
const MAX_PAGE: u32 = 500;
const MAX_TERM: usize = 200;

// How long a client may reuse a response, in seconds.
const LISTS: u32 = 600;
const SEARCH: u32 = 300;
const DETAILS: u32 = 3600;
const GENRES: u32 = 86_400;

/// Forwards one allowlisted TMDB read and returns its JSON untouched, so the app keeps TMDB's
/// shapes while the access token stays on the server.
async fn forward(
    state: &AppState,
    path: &str,
    params: &[(&str, String)],
    max_age: u32,
) -> Result<Response, ApiError> {
    let token = state
        .config
        .tmdb_token
        .as_deref()
        .ok_or_else(|| ApiError::Internal("TMDB_READ_ACCESS_TOKEN is not set".into()))?;
    let url = reqwest::Url::parse_with_params(&format!("{BASE}/{path}"), params)
        .map_err(|error| ApiError::Internal(error.to_string()))?;
    let response = state.http.get(url).bearer_auth(token).send().await?;
    if response.status() == reqwest::StatusCode::NOT_FOUND {
        return Err(ApiError::NotFound);
    }
    let body: Bytes = response.error_for_status()?.bytes().await?;
    Ok((
        StatusCode::OK,
        [
            (header::CONTENT_TYPE, "application/json".to_string()),
            (header::CACHE_CONTROL, format!("public, max-age={max_age}")),
        ],
        body,
    )
        .into_response())
}

fn page(requested: Option<u32>) -> (&'static str, String) {
    ("page", requested.unwrap_or(1).clamp(1, MAX_PAGE).to_string())
}

#[derive(Deserialize)]
pub struct PageQuery {
    page: Option<u32>,
}

pub async fn list(
    State(state): State<AppState>,
    Path(kind): Path<String>,
    Query(query): Query<PageQuery>,
) -> Result<Response, ApiError> {
    let path = match kind.as_str() {
        "trending" => "trending/movie/week",
        "popular" => "movie/popular",
        "top-rated" => "movie/top_rated",
        "upcoming" => "movie/upcoming",
        _ => return Err(ApiError::NotFound),
    };
    forward(&state, path, &[page(query.page)], LISTS).await
}

#[derive(Deserialize)]
pub struct DiscoverQuery {
    genre: u32,
    page: Option<u32>,
}

pub async fn discover(
    State(state): State<AppState>,
    Query(query): Query<DiscoverQuery>,
) -> Result<Response, ApiError> {
    let params = [
        ("with_genres", query.genre.to_string()),
        ("sort_by", "popularity.desc".into()),
        ("include_adult", "false".into()),
        page(query.page),
    ];
    forward(&state, "discover/movie", &params, LISTS).await
}

#[derive(Deserialize)]
pub struct SearchQuery {
    query: String,
    year: Option<u32>,
    page: Option<u32>,
}

pub async fn search(
    State(state): State<AppState>,
    Query(query): Query<SearchQuery>,
) -> Result<Response, ApiError> {
    let term = query.query.trim();
    if term.is_empty() || term.chars().count() > MAX_TERM {
        return Err(ApiError::BadRequest("invalid query"));
    }
    let mut params = vec![
        ("query", term.to_string()),
        ("include_adult", "false".into()),
        page(query.page),
    ];
    if let Some(year) = query.year {
        if !(1850..=2200).contains(&year) {
            return Err(ApiError::BadRequest("invalid year"));
        }
        params.push(("primary_release_year", year.to_string()));
    }
    forward(&state, "search/movie", &params, SEARCH).await
}

pub async fn genres(State(state): State<AppState>) -> Result<Response, ApiError> {
    forward(&state, "genre/movie/list", &[], GENRES).await
}

pub async fn film(State(state): State<AppState>, Path(id): Path<u32>) -> Result<Response, ApiError> {
    let params = [
        ("append_to_response", "credits,videos,images,release_dates,recommendations".into()),
        ("include_image_language", "en,null".into()),
    ];
    forward(&state, &format!("movie/{id}"), &params, DETAILS).await
}

pub async fn person(State(state): State<AppState>, Path(id): Path<u32>) -> Result<Response, ApiError> {
    let params = [("append_to_response", "movie_credits,external_ids,images".into())];
    forward(&state, &format!("person/{id}"), &params, DETAILS).await
}

pub async fn person_credits(State(state): State<AppState>, Path(id): Path<u32>) -> Result<Response, ApiError> {
    forward(&state, &format!("person/{id}/movie_credits"), &[], DETAILS).await
}

pub async fn collection(State(state): State<AppState>, Path(id): Path<u32>) -> Result<Response, ApiError> {
    forward(&state, &format!("collection/{id}"), &[], DETAILS).await
}
