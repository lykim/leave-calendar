//! Database terisolasi per tes. Database tidak tersedia = tes gagal, bukan dilewati.
#![allow(dead_code)]

use std::sync::atomic::{AtomicU32, Ordering};
use std::time::Duration;

use calibration_s0_04::uow::ConsumerMap;
use sqlx::{AssertSqlSafe, Connection, PgConnection};
use uuid::Uuid;

pub const DUE_AT: &str = "2027-03-10T00:00:00Z";
pub const DAY: &str = "2027-03-10";
pub const POLICY: i32 = 1;
pub const ALPHA: i32 = 1;
pub const BETA: i32 = 2;
pub const ACTOR: i32 = 1;

pub fn consumers() -> ConsumerMap {
    ConsumerMap::from([("Uji", vec!["C1", "C2"])])
}

pub fn command(n: u128) -> Uuid {
    Uuid::from_u128(n)
}

fn base_url() -> String {
    std::env::var("CALIBRATION_DB_URL")
        .unwrap_or_else(|_| "postgres://postgres@127.0.0.1:55433".into())
}

async fn open(database: &str) -> PgConnection {
    let url = format!("{}/{database}", base_url());
    let mut conn = PgConnection::connect(&url)
        .await
        .unwrap_or_else(|e| panic!("PostgreSQL kalibrasi tidak tersedia di {url}: {e}"));
    // Tes gagal, bukan menggantung, bila kunci tidak pernah dilepas.
    sqlx::raw_sql("SET lock_timeout = '10s'")
        .execute(&mut conn)
        .await
        .unwrap();
    conn
}

pub struct Db {
    name: String,
}

impl Db {
    pub async fn new() -> Db {
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let name = format!(
            "cal_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::SeqCst)
        );
        let mut admin = open("postgres").await;
        for sql in [
            format!("DROP DATABASE IF EXISTS {name} WITH (FORCE)"),
            format!("CREATE DATABASE {name}"),
        ] {
            sqlx::raw_sql(AssertSqlSafe(sql))
                .execute(&mut admin)
                .await
                .unwrap();
        }
        let db = Db { name };
        sqlx::raw_sql(include_str!("../../schema.sql"))
            .execute(&mut db.connect().await)
            .await
            .unwrap();
        db
    }

    pub async fn connect(&self) -> PgConnection {
        open(&self.name).await
    }

    pub async fn drop(self) {
        let sql = format!("DROP DATABASE {} WITH (FORCE)", self.name);
        sqlx::raw_sql(AssertSqlSafe(sql))
            .execute(&mut open("postgres").await)
            .await
            .unwrap();
    }
}

pub async fn scalar(conn: &mut PgConnection, sql: &'static str) -> i64 {
    sqlx::query_scalar(sql).fetch_one(conn).await.unwrap()
}

pub async fn pid(conn: &mut PgConnection) -> i32 {
    sqlx::query_scalar("SELECT pg_backend_pid()")
        .fetch_one(conn)
        .await
        .unwrap()
}

pub async fn schedules_of(conn: &mut PgConnection, member: i32) -> i64 {
    sqlx::query_scalar("SELECT count(*) FROM schedule WHERE member_id = $1 AND active")
        .bind(member)
        .fetch_one(conn)
        .await
        .unwrap()
}

#[derive(Debug, PartialEq, Eq, Clone, Copy)]
pub struct Counts {
    pub schedule: i64,
    pub event: i64,
    pub task: i64,
    pub command: i64,
    pub team_version: i64,
}

impl Counts {
    pub async fn of(conn: &mut PgConnection) -> Counts {
        Counts {
            schedule: scalar(conn, "SELECT count(*) FROM schedule").await,
            event: scalar(conn, "SELECT count(*) FROM outbox_event").await,
            task: scalar(conn, "SELECT count(*) FROM outbox_task").await,
            command: scalar(conn, "SELECT count(*) FROM command").await,
            team_version: scalar(conn, "SELECT version::bigint FROM team WHERE team_id = 1").await,
        }
    }

    /// (baris bisnis, event, tugas, perintah, versi tim)
    pub fn since(self, before: Counts) -> (i64, i64, i64, i64, i64) {
        (
            self.schedule - before.schedule,
            self.event - before.event,
            self.task - before.task,
            self.command - before.command,
            self.team_version - before.team_version,
        )
    }
}

#[derive(Debug)]
pub struct Waiting {
    pub wait_event_type: String,
    pub wait_event: String,
    pub query: String,
    pub ungranted_locks: Vec<String>,
}

/// Menunggu (maksimal 10 detik) sampai `waiter` benar-benar tertahan oleh `holder`.
pub async fn wait_until_blocked(observer: &mut PgConnection, waiter: i32, holder: i32) -> Waiting {
    for _ in 0..1000 {
        let row: Option<(String, String, String)> = sqlx::query_as(
            "SELECT wait_event_type, wait_event, query FROM pg_stat_activity
             WHERE pid = $1 AND wait_event_type = 'Lock' AND $2 = ANY(pg_blocking_pids($1))",
        )
        .bind(waiter)
        .bind(holder)
        .fetch_optional(&mut *observer)
        .await
        .unwrap();
        if let Some((wait_event_type, wait_event, query)) = row {
            let ungranted_locks = sqlx::query_scalar(
                "SELECT locktype || ':' || mode FROM pg_locks WHERE pid = $1 AND NOT granted",
            )
            .bind(waiter)
            .fetch_all(observer)
            .await
            .unwrap();
            return Waiting {
                wait_event_type,
                wait_event,
                query,
                ungranted_locks,
            };
        }
        tokio::time::sleep(Duration::from_millis(10)).await;
    }
    panic!("backend {waiter} tidak pernah tertahan oleh {holder}");
}
