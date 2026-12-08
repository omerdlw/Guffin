use serde_json::json;

use crate::{AppState, error::ApiError};

pub async fn send(state: &AppState, to: &str, subject: &str, text: &str) -> Result<(), ApiError> {
    let Some(key) = &state.config.resend_api_key else {
        println!("[email] to {to}: {subject}\n{text}");
        return Ok(());
    };
    let response = state
        .http
        .post("https://api.resend.com/emails")
        .bearer_auth(key)
        .json(&json!({ "from": state.config.email_from, "to": to, "subject": subject, "text": text }))
        .send()
        .await?;
    if !response.status().is_success() {
        let body = response.text().await.unwrap_or_default();
        return Err(ApiError::Internal(format!("resend: {body}")));
    }
    Ok(())
}
