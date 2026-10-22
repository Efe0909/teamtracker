//! Uclarin paylastigi kucuk parcalar: govde cikarici, yol kimligi, agac
//! kilidi, yetenek sorgusu.

use axum::{
    extract::{FromRequest, Request},
    Json,
};
use serde::de::DeserializeOwned;
use uuid::Uuid;

use crate::error::AppError;

/// JSON govde. axum'un `Json` reddi DUZ METIN doner; API her hatayi
/// `{"error": kod}` olarak vermeli (spec/15 kural 3) — bu sarmalayici reddi
/// koda cevirir.
pub struct Body<T>(pub T);

impl<T, S> FromRequest<S> for Body<T>
where
    T: DeserializeOwned,
    S: Send + Sync,
{
    type Rejection = AppError;

    async fn from_request(req: Request, st: &S) -> Result<Self, AppError> {
        Json::<T>::from_request(req, st).await
            .map(|Json(v)| Body(v))
            .map_err(|e| {
                tracing::debug!("body rejected: {e}");
                AppError::BadRequest("invalid_body")
            })
    }
}

/// Yol parametresi metin gelir. Bozuk kimlik "bulunamadi"dir, 400 degil:
/// istemci icin ikisi ayni sonuc, sozlesme daha sade.
pub fn id(raw: &str) -> Result<Uuid, AppError> {
    raw.parse().map_err(|_| AppError::NotFound)
}

impl<S: Send + Sync> axum::extract::FromRequestParts<S> for crate::log::Via {
    type Rejection = std::convert::Infallible;
    async fn from_request_parts(parts: &mut axum::http::request::Parts, _: &S) -> Result<Self, Self::Rejection> {
        let host = parts.headers.get(axum::http::header::HOST).and_then(|v| v.to_str().ok()).unwrap_or("");
        Ok(if host.split(['.', ':']).next().is_some_and(|label| label.eq_ignore_ascii_case("app")) {
            Self::Mobile
        } else { Self::Web })
    }
}

pub fn emit<T>(st: &crate::state::AppState, me: &crate::models::user::User, via: crate::log::Via, out: crate::log::Logged<T>) -> T {
    let (value, events) = out.into_parts();
    st.bus.publish(crate::log::Envelope { actor: me.id, via, at: chrono::Utc::now(), events });
    value
}

#[cfg(test)]
mod tests {
    use crate::log::Via;
    use axum::extract::FromRequestParts;

    #[tokio::test]
    async fn via_uses_first_host_label() {
        for (host, expected) in [
            (Some("app.localhost:5173"), Via::Mobile),
            (Some("APP.polonyum.com"), Via::Mobile),
            (Some("dashboard.polonyum.com"), Via::Web),
            (Some("appfake.localhost"), Via::Web),
            (Some("localhost:5173"), Via::Web),
            (None, Via::Web),
        ] {
            let mut request = axum::http::Request::builder();
            if let Some(host) = host { request = request.header("host", host); }
            let (mut parts, _) = request.body(()).unwrap().into_parts();
            assert_eq!(Via::from_request_parts(&mut parts, &()).await.unwrap(), expected);
        }
    }
}
