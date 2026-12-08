pub struct Config {
    pub public_url: String,
    pub app_redirect: String,
    pub passkey_rp_id: String,
    pub passkey_origin: String,
    pub email_from: String,
    pub resend_api_key: Option<String>,
    /// Lets `@guffin.test` addresses sign in without a code. Off unless asked for or running locally.
    pub test_accounts: bool,
    pub tmdb_token: Option<String>,
    pub mdblist_key: Option<String>,
    pub google: Option<OAuthClient>,
    pub github: Option<OAuthClient>,
}

pub struct OAuthClient {
    pub id: String,
    pub secret: String,
}

fn var(name: &str) -> Option<String> {
    std::env::var(name)
        .ok()
        .map(|value| value.trim().trim_matches('"').to_string())
        .filter(|value| !value.is_empty())
}

fn client(prefix: &str) -> Option<OAuthClient> {
    Some(OAuthClient {
        id: var(&format!("{prefix}_CLIENT_ID"))?,
        secret: var(&format!("{prefix}_CLIENT_SECRET"))?,
    })
}

impl Config {
    pub fn from_env() -> Self {
        let public_url = var("PUBLIC_URL").unwrap_or_else(|| "http://localhost:8080".into());
        Config {
            test_accounts: var("TEST_ACCOUNTS").map_or(public_url.starts_with("http://localhost"), |value| value == "1"),
            public_url,
            app_redirect: var("APP_REDIRECT").unwrap_or_else(|| "guffin://auth".into()),
            passkey_rp_id: var("PASSKEY_RP_ID").unwrap_or_else(|| "guffin.fun".into()),
            passkey_origin: var("PASSKEY_ORIGIN").unwrap_or_else(|| "https://guffin.fun".into()),
            email_from: var("EMAIL_FROM").unwrap_or_else(|| "Guffin <onboarding@resend.dev>".into()),
            resend_api_key: var("RESEND_API_KEY"),
            tmdb_token: var("TMDB_READ_ACCESS_TOKEN"),
            mdblist_key: var("MDBLIST_API_KEY"),
            google: client("GOOGLE"),
            github: client("GITHUB"),
        }
    }
}
