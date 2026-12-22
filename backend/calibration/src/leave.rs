//! Modul tiruan pemilik jadwal.

use uuid::Uuid;

use crate::uow::{Error, UnitOfWork};

pub struct Published {
    pub txid: i64,
    pub backend_pid: i32,
    pub event_id: Uuid,
}

/// Permintaan penerbitan jadwal, dipakai jalur lokal dan lintas modul.
#[derive(Clone, Copy)]
pub struct Publication<'a> {
    pub team: i32,
    pub member: i32,
    pub starts: &'a str,
    pub ends: &'a str,
}

impl Publication<'_> {
    /// Cakupan kunci penerbitan: policy, lalu tim, lalu anggota.
    pub(crate) async fn lock(&self, uow: &mut UnitOfWork<'_>) -> Result<(), Error> {
        uow.lock_scope(1, &[self.team], &[self.member]).await?;
        Ok(())
    }
}

pub async fn publish(
    uow: &mut UnitOfWork<'_>,
    member: i32,
    starts: &str,
    ends: &str,
) -> Result<Published, Error> {
    let (txid, backend_pid, event_id): (i64, i32, Uuid) =
        sqlx::query_as("SELECT txid_current(), pg_backend_pid(), gen_random_uuid()")
            .fetch_one(uow.conn())
            .await?;
    sqlx::query("INSERT INTO schedule (member_id, starts, ends, active) VALUES ($1, $2::date, $3::date, true)")
        .bind(member)
        .bind(starts)
        .bind(ends)
        .execute(uow.conn())
        .await?;
    sqlx::query("UPDATE team SET version = version + 1 WHERE team_id = (SELECT team_id FROM member WHERE member_id = $1)")
        .bind(member)
        .execute(uow.conn())
        .await?;
    uow.record(event_id, "Uji");
    Ok(Published {
        txid,
        backend_pid,
        event_id,
    })
}
