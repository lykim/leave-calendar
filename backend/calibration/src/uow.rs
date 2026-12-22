//! Port unit kerja: satu koneksi, satu transaksi READ COMMITTED.

use std::collections::{BTreeMap, BTreeSet};

use sqlx::{Connection, PgConnection, Postgres, Transaction};
use uuid::Uuid;

/// Peta jenis event ke konsumen, milik lapisan aplikasi.
pub type ConsumerMap = BTreeMap<&'static str, Vec<&'static str>>;

pub const LOCK_POLICY: &str = "SELECT version FROM policy WHERE policy_id = $1 FOR SHARE";
pub const LOCK_TEAM: &str = "SELECT version FROM team WHERE team_id = $1 FOR UPDATE";
pub const LOCK_MEMBER: &str = "SELECT team_id FROM member WHERE member_id = $1 FOR UPDATE";

#[derive(Debug, PartialEq, Eq)]
pub enum Lock {
    Policy(i32),
    Team(i32),
    Member(i32),
}

#[derive(Debug, PartialEq, Eq)]
pub enum Claim {
    New,
    /// Perintah yang sama sudah komit; isinya hasil lama.
    Replay(String),
}

#[derive(Debug)]
pub enum Error {
    /// `command_id` dipakai ulang dengan isi berbeda.
    CommandMismatch,
    /// Anggota tidak berada di tim yang dikunci; ulangi dengan cakupan baru.
    ScopeChanged,
    Database(sqlx::Error),
}

impl From<sqlx::Error> for Error {
    fn from(e: sqlx::Error) -> Self {
        Error::Database(e)
    }
}

/// Tahap kegagalan `commit`: pemeriksaan transaksi, menulis outbox, atau `COMMIT` itu sendiri.
#[derive(Debug)]
pub enum CommitError {
    /// Pemeriksaan sebelum `COMMIT` gagal (biasanya transaksi sudah batal); tidak ada yang dikomit.
    Aborted(sqlx::Error),
    Outbox(sqlx::Error),
    Commit(sqlx::Error),
}

pub struct UnitOfWork<'c> {
    tx: Transaction<'c, Postgres>,
    consumers: &'c ConsumerMap,
    due_at: &'static str,
    events: Vec<(Uuid, &'static str)>,
    command: Option<(i32, Uuid)>,
}

impl<'c> UnitOfWork<'c> {
    pub async fn begin(
        conn: &'c mut PgConnection,
        consumers: &'c ConsumerMap,
        due_at: &'static str,
    ) -> Result<Self, Error> {
        let tx = conn
            .begin_with("BEGIN ISOLATION LEVEL READ COMMITTED")
            .await?;
        Ok(Self {
            tx,
            consumers,
            due_at,
            events: Vec::new(),
            command: None,
        })
    }

    pub async fn claim(
        &mut self,
        actor: i32,
        command_id: Uuid,
        payload_hash: &str,
    ) -> Result<Claim, Error> {
        // Klaim unik menunggu transaksi lain yang memegang pasangan yang sama sampai ia selesai.
        let inserted = sqlx::query(
            "INSERT INTO command (actor, command_id, payload_hash) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
        )
        .bind(actor)
        .bind(command_id)
        .bind(payload_hash)
        .execute(&mut *self.tx)
        .await?
        .rows_affected();
        if inserted == 1 {
            self.command = Some((actor, command_id));
            return Ok(Claim::New);
        }
        // Perintah lama: transaksi dijadikan read-only agar database menolak efek apa pun,
        // termasuk lewat `conn()`, baik pada isi sama maupun isi beda.
        sqlx::query("SET TRANSACTION READ ONLY")
            .execute(&mut *self.tx)
            .await?;
        let (stored_hash, result): (String, Option<String>) = sqlx::query_as(
            "SELECT payload_hash, result FROM command WHERE actor = $1 AND command_id = $2",
        )
        .bind(actor)
        .bind(command_id)
        .fetch_one(&mut *self.tx)
        .await?;
        if stored_hash != payload_hash {
            return Err(Error::CommandMismatch);
        }
        Ok(Claim::Replay(result.unwrap_or_default()))
    }

    pub async fn lock_scope(
        &mut self,
        policy: i32,
        teams: &[i32],
        members: &[i32],
    ) -> Result<Vec<Lock>, Error> {
        let sorted = |ids: &[i32]| -> BTreeSet<i32> { ids.iter().copied().collect() };
        let teams = sorted(teams);
        let mut locks = Vec::new();
        // Satu statement per baris agar urutannya pasti: policy, team menaik, member menaik.
        sqlx::query(LOCK_POLICY)
            .bind(policy)
            .fetch_one(&mut *self.tx)
            .await?;
        locks.push(Lock::Policy(policy));
        for &team in &teams {
            sqlx::query(LOCK_TEAM)
                .bind(team)
                .fetch_one(&mut *self.tx)
                .await?;
            locks.push(Lock::Team(team));
        }
        for member in sorted(members) {
            let team: i32 = sqlx::query_scalar(LOCK_MEMBER)
                .bind(member)
                .fetch_one(&mut *self.tx)
                .await?;
            if !teams.contains(&team) {
                return Err(Error::ScopeChanged);
            }
            locks.push(Lock::Member(member));
        }
        Ok(locks)
    }

    /// Koneksi transaksi ini; operasi modul memakai koneksi yang sama.
    pub fn conn(&mut self) -> &mut PgConnection {
        &mut self.tx
    }

    pub fn command_id(&self) -> Option<Uuid> {
        self.command.map(|c| c.1)
    }

    pub fn record(&mut self, event_id: Uuid, kind: &'static str) {
        self.events.push((event_id, kind));
    }

    pub async fn defer_no_overlap(&mut self) -> Result<(), Error> {
        sqlx::query("SET CONSTRAINTS no_overlap DEFERRED")
            .execute(&mut *self.tx)
            .await?;
        Ok(())
    }

    pub async fn set_result(&mut self, result: &str) -> Result<(), Error> {
        if let Some((actor, command_id)) = self.command {
            sqlx::query("UPDATE command SET result = $3 WHERE actor = $1 AND command_id = $2")
                .bind(actor)
                .bind(command_id)
                .bind(result)
                .execute(&mut *self.tx)
                .await?;
        }
        Ok(())
    }

    /// Menulis event dan satu tugas per konsumen terdaftar. Event di luar peta tidak disimpan.
    pub async fn write_outbox(&mut self) -> Result<(), sqlx::Error> {
        let command_id = self.command_id();
        for (event_id, kind) in std::mem::take(&mut self.events) {
            let Some(consumers) = self.consumers.get(kind) else {
                continue;
            };
            sqlx::query(
                "INSERT INTO outbox_event (event_id, kind, command_id) VALUES ($1, $2, $3)",
            )
            .bind(event_id)
            .bind(kind)
            .bind(command_id)
            .execute(&mut *self.tx)
            .await?;
            for consumer in consumers {
                sqlx::query("INSERT INTO outbox_task (consumer, event_id, due_at) VALUES ($1, $2, $3::timestamptz)")
                    .bind(consumer)
                    .bind(event_id)
                    .bind(self.due_at)
                    .execute(&mut *self.tx)
                    .await?;
            }
        }
        Ok(())
    }

    pub async fn commit(mut self) -> Result<(), CommitError> {
        // PostgreSQL menjawab `COMMIT` pada transaksi batal dengan `ROLLBACK` tanpa error,
        // jadi statusnya diperiksa dulu (gagal 25P02 bila batal).
        sqlx::query("SELECT 1")
            .execute(&mut *self.tx)
            .await
            .map_err(CommitError::Aborted)?;
        self.write_outbox().await.map_err(CommitError::Outbox)?;
        self.tx.commit().await.map_err(CommitError::Commit)
    }

    pub async fn rollback(self) -> Result<(), Error> {
        self.tx.rollback().await?;
        Ok(())
    }
}
