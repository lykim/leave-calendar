//! Perakitan API, dipakai biner produksi dan launcher uji. Pemanggil hanya memberi konfigurasi:
//! autentikasi, repository dan jam dirakit di sini dan tidak bisa diganti.

use adapters_persistence::Database;
use identity_access::outport::Clock;
use std::time::{SystemTime, UNIX_EPOCH};

pub struct Config {
    pub database_url: String,
    pub listen: String,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        Ok(Self {
            database_url: std::env::var("DATABASE_URL").map_err(|_| "DATABASE_URL belum diisi")?,
            listen: std::env::var("CALENDAR_LISTEN").unwrap_or_else(|_| "127.0.0.1:8080".into()),
        })
    }
}

struct SystemClock;

impl Clock for SystemClock {
    fn now_epoch_seconds(&self) -> i64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(i64::MAX, |d| d.as_secs() as i64)
    }
}

pub async fn serve(config: Config) -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let database = Database::connect(&config.database_url).await?;
    let sessions = identity_access::wiring::web_sessions(database.clone(), SystemClock);
    let calendar = leave_calendar::wiring::official_calendar(database);
    let listener = tokio::net::TcpListener::bind(&config.listen).await?;
    eprintln!("calendar api: mendengar di {}", listener.local_addr()?);
    axum::serve(listener, adapters_http::router(sessions, calendar)).await?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn system_clock_reads_the_current_epoch_second() {
        let now = || {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .expect("sesudah epoch")
                .as_secs() as i64
        };
        let before = now();
        let read = SystemClock.now_epoch_seconds();
        assert!((before..=now()).contains(&read), "{read}");
    }
}
