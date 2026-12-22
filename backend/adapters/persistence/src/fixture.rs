//! Fixture smoke. Hanya ada dengan feature `test-fixture`; biner produksi tidak memuatnya (07-D).

use crate::database::digest;
use sqlx::{Connection, PgConnection};

/// Dipindai e2e/check-07d.mjs: harus ada di `launcher-api-test` dan tidak di biner produksi.
pub const SENTINEL: &str = "CALENDAR-FIXTURE-SENTINEL-7c1e4b";

/// Anggota sintetis tunggal milik sesi fixture.
const MEMBER: &str = "00000000-0000-4000-8000-000000000001";

pub struct Seed<'a> {
    pub token: &'a str,
    pub schedule_id: &'a str,
    pub starts: &'a str,
    pub ends: &'a str,
}

type Error = Box<dyn std::error::Error + Send + Sync>;

/// Fixture dan API uji hanya boleh menyentuh basis data sementara `calendar_smoke*`.
async fn smoke_connection(url: &str) -> Result<PgConnection, Error> {
    let mut connection = PgConnection::connect(url).await?;
    let name: String = sqlx::query_scalar("SELECT current_database()")
        .fetch_one(&mut connection)
        .await?;
    if !name.starts_with("calendar_smoke") {
        return Err(format!("{SENTINEL}: `{name}` bukan basis data smoke").into());
    }
    Ok(connection)
}

pub async fn ensure_smoke_database(url: &str) -> Result<(), Error> {
    Ok(smoke_connection(url).await?.close().await?)
}

/// Migrasi, kosongkan, lalu isi satu anggota, satu jadwal resmi dan satu sesi web.
pub async fn seed(url: &str, seed: &Seed<'_>) -> Result<(), Error> {
    let mut connection = smoke_connection(url).await?;
    sqlx::migrate!("./migrations").run(&mut connection).await?;
    let mut tx = connection.begin().await?;
    sqlx::query("TRUNCATE web_session, official_schedule, member")
        .execute(&mut *tx)
        .await?;
    sqlx::query("INSERT INTO member (member_id, active) VALUES ($1::uuid, true)")
        .bind(MEMBER)
        .execute(&mut *tx)
        .await?;
    sqlx::query(
        "INSERT INTO official_schedule (schedule_id, member_id, starts, ends, status) \
         VALUES ($1, $2::uuid, $3::date, $4::date, 'official')",
    )
    .bind(seed.schedule_id)
    .bind(MEMBER)
    .bind(seed.starts)
    .bind(seed.ends)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "INSERT INTO web_session (session_id, token_digest, member_id, channel, issued_at, last_seen_at) \
         VALUES (gen_random_uuid(), $1, $2::uuid, 'web', now(), now())",
    )
    .bind(digest(seed.token))
    .bind(MEMBER)
    .execute(&mut *tx)
    .await?;
    Ok(tx.commit().await?)
}
