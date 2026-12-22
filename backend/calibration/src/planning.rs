//! Modul tiruan yang hanya membaca: menilai dampak kandidat pada kapasitas tim.

use crate::uow::{Error, UnitOfWork};

#[derive(Debug, PartialEq, Eq)]
pub struct Impact {
    pub team_size: i64,
    pub official: i64,
    pub percent_after: i64,
    pub threshold: i64,
    pub needs_review: bool,
}

impl Impact {
    /// `official` adalah jadwal resmi sebelum kandidat ditambahkan.
    pub fn of(team_size: i64, official: i64, threshold: i64) -> Self {
        let percent_after = (official + 1) * 100 / team_size;
        // Dibandingkan sebagai perkalian agar pembulatan tidak menyembunyikan lewat ambang.
        let needs_review = (official + 1) * 100 > threshold * team_size;
        Self {
            team_size,
            official,
            percent_after,
            threshold,
            needs_review,
        }
    }
}

pub struct Read {
    pub txid: i64,
    pub backend_pid: i32,
    pub impact: Impact,
}

/// Dipanggil setelah kunci; tiap fakta dibaca dengan statement baru.
pub async fn assess(uow: &mut UnitOfWork<'_>, team: i32, date: &str) -> Result<Read, Error> {
    let (txid, backend_pid): (i64, i32) = sqlx::query_as("SELECT txid_current(), pg_backend_pid()")
        .fetch_one(uow.conn())
        .await?;
    let team_size: i64 = sqlx::query_scalar("SELECT count(*) FROM member WHERE team_id = $1")
        .bind(team)
        .fetch_one(uow.conn())
        .await?;
    let official: i64 = sqlx::query_scalar(
        "SELECT count(DISTINCT s.member_id) FROM schedule s JOIN member m USING (member_id)
         WHERE m.team_id = $1 AND s.active AND $2::date BETWEEN s.starts AND s.ends",
    )
    .bind(team)
    .bind(date)
    .fetch_one(uow.conn())
    .await?;
    let threshold: i32 =
        sqlx::query_scalar("SELECT threshold_percent FROM policy WHERE policy_id = 1")
            .fetch_one(uow.conn())
            .await?;
    Ok(Read {
        txid,
        backend_pid,
        impact: Impact::of(team_size, official, threshold.into()),
    })
}
