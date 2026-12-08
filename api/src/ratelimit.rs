use std::{
    collections::HashMap,
    net::{IpAddr, SocketAddr},
    sync::{Arc, Mutex},
    time::{Duration, Instant},
};

use axum::{
    extract::{ConnectInfo, Request, State},
    http::{HeaderValue, header},
    middleware::Next,
    response::{IntoResponse, Response},
};

use crate::error::ApiError;

/// Counts requests per client in fixed windows and refuses the ones over the limit. It lives in
/// memory, so it resets on restart and is per instance; that is enough to stop one client from
/// spending the shared TMDB quota, which is what it is here for.
#[derive(Clone)]
pub struct RateLimiter {
    inner: Arc<Mutex<Windows>>,
    limit: u32,
    window: Duration,
    trust_proxy: bool,
}

#[derive(Default)]
struct Windows {
    clients: HashMap<IpAddr, (Instant, u32)>,
}

/// More clients than this and the table is swept of expired windows before it grows further.
const SWEEP_AT: usize = 10_000;

impl RateLimiter {
    pub fn new(limit: u32, window: Duration, trust_proxy: bool) -> Self {
        RateLimiter {
            inner: Arc::default(),
            limit,
            window,
            trust_proxy,
        }
    }

    /// `Ok` if the request may go on; otherwise how long until this client's window ends.
    fn check(&self, client: IpAddr, now: Instant) -> Result<(), Duration> {
        let mut windows = self.inner.lock().unwrap_or_else(|poisoned| poisoned.into_inner());
        if windows.clients.len() >= SWEEP_AT {
            let window = self.window;
            windows.clients.retain(|_, (start, _)| now.duration_since(*start) < window);
        }
        let entry = windows.clients.entry(client).or_insert((now, 0));
        if now.duration_since(entry.0) >= self.window {
            *entry = (now, 0);
        }
        if entry.1 >= self.limit {
            return Err(self.window.saturating_sub(now.duration_since(entry.0)));
        }
        entry.1 += 1;
        Ok(())
    }

    /// Behind a reverse proxy every connection comes from the proxy, so the real client is the
    /// first address it forwarded. Only trusted when the deployment says a proxy is in front.
    fn client(&self, request: &Request, peer: SocketAddr) -> IpAddr {
        if self.trust_proxy {
            let forwarded = request
                .headers()
                .get("x-forwarded-for")
                .and_then(|value| value.to_str().ok())
                .and_then(|value| value.split(',').next())
                .and_then(|value| value.trim().parse().ok());
            if let Some(ip) = forwarded {
                return ip;
            }
        }
        peer.ip()
    }
}

pub async fn limit(
    State(limiter): State<RateLimiter>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    request: Request,
    next: Next,
) -> Response {
    let client = limiter.client(&request, peer);
    match limiter.check(client, Instant::now()) {
        Ok(()) => next.run(request).await,
        Err(wait) => {
            let mut response = ApiError::TooManyRequests.into_response();
            let seconds = wait.as_secs().max(1).to_string();
            if let Ok(value) = HeaderValue::from_str(&seconds) {
                response.headers_mut().insert(header::RETRY_AFTER, value);
            }
            response
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ip(last: u8) -> IpAddr {
        IpAddr::from([10, 0, 0, last])
    }

    #[test]
    fn refuses_past_the_limit_and_says_how_long_to_wait() {
        let limiter = RateLimiter::new(2, Duration::from_secs(60), false);
        let start = Instant::now();
        assert!(limiter.check(ip(1), start).is_ok());
        assert!(limiter.check(ip(1), start).is_ok());
        let wait = limiter.check(ip(1), start + Duration::from_secs(20)).unwrap_err();
        assert_eq!(wait, Duration::from_secs(40));
    }

    #[test]
    fn clients_are_counted_separately() {
        let limiter = RateLimiter::new(1, Duration::from_secs(60), false);
        let now = Instant::now();
        assert!(limiter.check(ip(1), now).is_ok());
        assert!(limiter.check(ip(2), now).is_ok());
        assert!(limiter.check(ip(1), now).is_err());
    }

    #[test]
    fn a_new_window_starts_fresh() {
        let limiter = RateLimiter::new(1, Duration::from_secs(60), false);
        let now = Instant::now();
        assert!(limiter.check(ip(1), now).is_ok());
        assert!(limiter.check(ip(1), now).is_err());
        assert!(limiter.check(ip(1), now + Duration::from_secs(61)).is_ok());
    }
}
