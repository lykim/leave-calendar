//! `getMyOfficialCalendar` (kontrak 0.2.1). DTO ditulis manual (ADR-004-D).

use axum::extract::{RawQuery, State};
use axum::http::{HeaderMap, StatusCode, header};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use identity_access::application::WebSessions;
use identity_access::contracts::AccessError;
use leave_calendar::application::OfficialCalendar;
use leave_calendar::contracts::PersonalSchedule;
use serde::Serialize;
use std::sync::Arc;

const COOKIE: &str = "__Host-calendar";

struct Services<S, C> {
    sessions: S,
    calendar: C,
}

#[derive(Serialize)]
struct PersonalMonthDto<'a> {
    month: &'a str,
    items: Vec<PersonalScheduleDto>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct PersonalScheduleDto {
    schedule_id: String,
    start_date: String,
    end_date: String,
}

impl From<PersonalSchedule> for PersonalScheduleDto {
    fn from(s: PersonalSchedule) -> Self {
        Self {
            schedule_id: s.schedule_id,
            start_date: s.start_date,
            end_date: s.end_date,
        }
    }
}

#[derive(Serialize)]
struct ErrorDto {
    code: &'static str,
}

enum Problem {
    Unauthenticated,
    InvalidMonth,
    Unavailable,
}

impl IntoResponse for Problem {
    fn into_response(self) -> Response {
        let (status, code) = match self {
            Problem::Unauthenticated => (StatusCode::UNAUTHORIZED, "UNAUTHENTICATED"),
            Problem::InvalidMonth => (StatusCode::BAD_REQUEST, "INVALID_MONTH"),
            Problem::Unavailable => (StatusCode::SERVICE_UNAVAILABLE, "UNAVAILABLE"),
        };
        (status, Json(ErrorDto { code })).into_response()
    }
}

/// Tepat satu kredensial kanal web: satu cookie sesi dan tanpa `Authorization` (kontrak, ADR-008).
fn web_token(headers: &HeaderMap) -> Option<&str> {
    if headers.contains_key(header::AUTHORIZATION) {
        return None;
    }
    let mut tokens = headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|value| value.to_str().ok())
        .flat_map(|value| value.split(';'))
        .filter_map(|pair| pair.trim().split_once('='))
        .filter(|(name, _)| *name == COOKIE)
        .map(|(_, token)| token);
    let token = tokens.next().filter(|token| !token.is_empty())?;
    tokens.next().is_none().then_some(token)
}

/// Tepat satu `month=YYYY-MM` dengan bulan 01-12.
fn month_param(query: &str) -> Option<&str> {
    let mut months = query
        .split('&')
        .filter_map(|pair| pair.strip_prefix("month="));
    let month = months.next().filter(|_| months.next().is_none())?;
    let (year, number) = month.split_once('-')?;
    let digits = |text: &str, len| text.len() == len && text.bytes().all(|b| b.is_ascii_digit());
    let valid = digits(year, 4) && digits(number, 2) && ("01"..="12").contains(&number);
    valid.then_some(month)
}

async fn official<S: WebSessions, C: OfficialCalendar>(
    services: &Services<S, C>,
    headers: &HeaderMap,
    query: &str,
) -> Result<Response, Problem> {
    let token = web_token(headers).ok_or(Problem::Unauthenticated)?;
    let member = services
        .sessions
        .authenticate(token)
        .await
        .map_err(|error| match error {
            AccessError::Unauthenticated => Problem::Unauthenticated,
            AccessError::Unavailable => Problem::Unavailable,
        })?;
    let month = month_param(query).ok_or(Problem::InvalidMonth)?;
    let schedules = services
        .calendar
        .my_official_schedules(&member, month)
        .await
        .map_err(|_| Problem::Unavailable)?;
    let items = schedules
        .into_iter()
        .map(PersonalScheduleDto::from)
        .collect();
    Ok(Json(PersonalMonthDto { month, items }).into_response())
}

async fn handle<S: WebSessions, C: OfficialCalendar>(
    State(services): State<Arc<Services<S, C>>>,
    headers: HeaderMap,
    RawQuery(query): RawQuery,
) -> impl IntoResponse {
    let response = official(&services, &headers, query.as_deref().unwrap_or_default()).await;
    ([(header::CACHE_CONTROL, "no-store")], response)
}

pub fn router<S, C>(sessions: S, calendar: C) -> Router
where
    S: WebSessions + 'static,
    C: OfficialCalendar + 'static,
{
    Router::new()
        .route("/me/calendar/official", get(handle::<S, C>))
        .with_state(Arc::new(Services { sessions, calendar }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::body::{Body, to_bytes};
    use axum::http::{Request, StatusCode, header};
    use identity_access::contracts::AccessError;
    use leave_calendar::contracts::{CalendarUnavailable, PersonalSchedule};
    use serde_json::{Value, json};
    use tower::ServiceExt;

    struct Sessions;
    impl WebSessions for Sessions {
        async fn authenticate(&self, token: &str) -> Result<String, AccessError> {
            match token {
                "sah" => Ok("pemilik".into()),
                "db-mati" => Err(AccessError::Unavailable),
                "jadwal-mati" => Ok("jadwal-mati".into()),
                _ => Err(AccessError::Unauthenticated),
            }
        }
    }

    struct Calendar;
    impl OfficialCalendar for Calendar {
        async fn my_official_schedules(
            &self,
            member_id: &str,
            month: &str,
        ) -> Result<Vec<PersonalSchedule>, CalendarUnavailable> {
            if member_id == "jadwal-mati" {
                return Err(CalendarUnavailable);
            }
            Ok(vec![PersonalSchedule {
                schedule_id: format!("{member_id}-{month}"),
                start_date: "2027-02-22".into(),
                end_date: "2027-03-14".into(),
            }])
        }
    }

    async fn get(uri: &str, headers: &[(&str, &str)]) -> (StatusCode, Value) {
        let mut request = Request::get(uri);
        for (name, value) in headers {
            request = request.header(*name, *value);
        }
        let response = router(Sessions, Calendar)
            .oneshot(request.body(Body::empty()).unwrap())
            .await
            .unwrap();
        let status = response.status();
        assert_eq!(
            response
                .headers()
                .get(header::CACHE_CONTROL)
                .map(|v| v.as_bytes()),
            Some(&b"no-store"[..])
        );
        let bytes = to_bytes(response.into_body(), 4096).await.unwrap();
        (status, serde_json::from_slice(&bytes).unwrap())
    }

    const MARCH: &str = "/me/calendar/official?month=2027-03";
    const VALID: (&str, &str) = ("cookie", "__Host-calendar=sah");

    #[tokio::test]
    async fn valid_session_gets_own_month_in_contract_shape() {
        let body = json!({"month": "2027-03", "items": [
            {"scheduleId": "pemilik-2027-03", "startDate": "2027-02-22", "endDate": "2027-03-14"}
        ]});
        assert_eq!(get(MARCH, &[VALID]).await, (StatusCode::OK, body.clone()));
        // Cookie lain di header yang sama tidak mengganggu.
        let many = ("cookie", "a=1; __Host-calendar=sah; b=2");
        assert_eq!(get(MARCH, &[many]).await, (StatusCode::OK, body));
    }

    #[tokio::test]
    async fn anything_but_exactly_one_web_credential_is_unauthenticated() {
        let cases: &[&[(&str, &str)]] = &[
            &[],
            &[("cookie", "__Host-calendar=tidak-dikenal")],
            &[("cookie", "__Host-calendar=")],
            &[("cookie", "calendar=sah")],
            &[("authorization", "Bearer sah")],
            &[VALID, ("authorization", "Bearer sah")],
            &[("cookie", "__Host-calendar=sah; __Host-calendar=sah")],
            &[VALID, ("cookie", "__Host-calendar=sah")],
        ];
        for headers in cases {
            let (status, body) = get(MARCH, headers).await;
            assert_eq!(
                (status, body),
                (StatusCode::UNAUTHORIZED, json!({"code": "UNAUTHENTICATED"})),
                "{headers:?}"
            );
        }
    }

    #[tokio::test]
    async fn month_is_validated_after_the_session() {
        let base = "/me/calendar/official";
        for query in [
            "",
            "?month=",
            "?month=2027-13",
            "?month=2027-00",
            "?month=27-03",
            "?month=2027-3",
            "?month=2027-03-01",
            "?month=2027-03&month=2027-04",
        ] {
            let uri = format!("{base}{query}");
            let invalid = (StatusCode::BAD_REQUEST, json!({"code": "INVALID_MONTH"}));
            assert_eq!(get(&uri, &[VALID]).await, invalid, "{query}");
            assert_eq!(get(&uri, &[]).await.0, StatusCode::UNAUTHORIZED, "{query}");
        }
    }

    #[tokio::test]
    async fn database_failure_is_503_with_only_a_code() {
        let unavailable = (
            StatusCode::SERVICE_UNAVAILABLE,
            json!({"code": "UNAVAILABLE"}),
        );
        // Gagal saat memeriksa sesi.
        assert_eq!(
            get(MARCH, &[("cookie", "__Host-calendar=db-mati")]).await,
            unavailable
        );
        // Sesi lolos, gagal saat membaca jadwal.
        assert_eq!(
            get(MARCH, &[("cookie", "__Host-calendar=jadwal-mati")]).await,
            unavailable
        );
    }
}
