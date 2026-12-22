//! Implementasi SQLx untuk port sesi web dan jadwal resmi.

use identity_access::outport::{SessionRecord, SessionStore, StoreUnavailable};
use leave_calendar::contracts::{CalendarUnavailable, PersonalSchedule};
use leave_calendar::outport::OfficialScheduleRepository;
use sha2::{Digest, Sha256};
use sqlx::Row;
use sqlx::postgres::{PgPool, PgPoolOptions, PgRow};
use std::time::Duration;

/// Batas tunggu koneksi: lewat ini permintaan dijawab 503, bukan menggantung.
const ACQUIRE_TIMEOUT: Duration = Duration::from_secs(3);

#[derive(Clone)]
pub struct Database {
    pool: PgPool,
}

impl Database {
    pub async fn connect(url: &str) -> Result<Self, sqlx::Error> {
        // ADR-004: batas awal 4 koneksi API.
        let pool = PgPoolOptions::new()
            .max_connections(4)
            .acquire_timeout(ACQUIRE_TIMEOUT)
            .connect(url)
            .await?;
        Ok(Self { pool })
    }
}

pub(crate) fn digest(token: &str) -> Vec<u8> {
    Sha256::digest(token.as_bytes()).to_vec()
}

fn session(row: &PgRow) -> Result<SessionRecord, sqlx::Error> {
    Ok(SessionRecord {
        member_id: row.try_get(0)?,
        member_active: row.try_get(1)?,
        revoked: row.try_get(2)?,
        issued_at: row.try_get(3)?,
        last_seen_at: row.try_get(4)?,
    })
}

fn schedule(row: &PgRow) -> Result<PersonalSchedule, sqlx::Error> {
    Ok(PersonalSchedule {
        schedule_id: row.try_get(0)?,
        start_date: row.try_get(1)?,
        end_date: row.try_get(2)?,
    })
}

impl SessionStore for Database {
    async fn find_web_session(
        &self,
        token: &str,
    ) -> Result<Option<SessionRecord>, StoreUnavailable> {
        sqlx::query(
            "SELECT m.member_id::text, m.active, s.revoked_at IS NOT NULL, \
                    floor(extract(epoch FROM s.issued_at))::bigint, \
                    floor(extract(epoch FROM s.last_seen_at))::bigint \
             FROM web_session s JOIN member m USING (member_id) \
             WHERE s.token_digest = $1 AND s.channel = 'web'",
        )
        .bind(digest(token))
        .fetch_optional(&self.pool)
        .await
        .and_then(|row| row.as_ref().map(session).transpose())
        .map_err(|error| {
            eprintln!("basis data: pemeriksaan sesi gagal: {error}");
            StoreUnavailable
        })
    }
}

impl OfficialScheduleRepository for Database {
    async fn official_in_month(
        &self,
        member_id: &str,
        month: &str,
    ) -> Result<Vec<PersonalSchedule>, CalendarUnavailable> {
        sqlx::query(
            "SELECT schedule_id, starts::text, ends::text FROM official_schedule \
             WHERE member_id = $1::uuid AND status = 'official' \
               AND starts < ($2 || '-01')::date + interval '1 month' \
               AND ends >= ($2 || '-01')::date \
             ORDER BY starts, schedule_id",
        )
        .bind(member_id)
        .bind(month)
        .fetch_all(&self.pool)
        .await
        .and_then(|rows| rows.iter().map(schedule).collect())
        .map_err(|error| {
            eprintln!("basis data: baca jadwal gagal: {error}");
            CalendarUnavailable
        })
    }
}

#[cfg(test)]
mod tests {
    use super::digest;

    #[test]
    fn digest_is_sha256_of_the_token() {
        let expected = [
            0xba, 0x78, 0x16, 0xbf, 0x8f, 0x01, 0xcf, 0xea, 0x41, 0x41, 0x40, 0xde, 0x5d, 0xae,
            0x22, 0x23, 0xb0, 0x03, 0x61, 0xa3, 0x96, 0x17, 0x7a, 0x9c, 0xb4, 0x10, 0xff, 0x61,
            0xf2, 0x00, 0x15, 0xad,
        ];
        assert_eq!(digest("abc"), expected);
    }
}
