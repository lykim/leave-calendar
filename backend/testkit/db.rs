//! Basis data sementara untuk tes `db-tests`. `TEST_DATABASE_URL` menunjuk server PostgreSQL
//! (misalnya `postgres://postgres@127.0.0.1:55433/postgres`); tiap tes membuat basis datanya sendiri.
//! Variabel kosong = gagal, bukan dilewati.

use sqlx::{AssertSqlSafe, Connection, PgConnection};
use std::sync::atomic::{AtomicU32, Ordering};

pub struct TestDb {
    admin_url: String,
    name: String,
    pub url: String,
}

impl TestDb {
    pub async fn create(prefix: &str) -> Self {
        static NEXT: AtomicU32 = AtomicU32::new(0);
        let admin_url = std::env::var("TEST_DATABASE_URL")
            .ok()
            .filter(|url| !url.is_empty())
            .expect("TEST_DATABASE_URL wajib diisi untuk tes db-tests");
        let name = format!(
            "{prefix}_{}_{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        );
        execute(&admin_url, &format!("CREATE DATABASE {name}")).await;
        let (server, _) = admin_url
            .rsplit_once('/')
            .expect("TEST_DATABASE_URL harus berakhir dengan /<basis data>");
        let url = format!("{server}/{name}");
        Self {
            admin_url,
            name,
            url,
        }
    }

    pub async fn drop(self) {
        let sql = format!("DROP DATABASE {} WITH (FORCE)", self.name);
        execute(&self.admin_url, &sql).await;
    }
}

/// Satu atau beberapa pernyataan SQL. Hanya untuk tes: SQL-nya disusun tes itu sendiri.
pub async fn execute(url: &str, sql: &str) {
    let mut connection = PgConnection::connect(url).await.expect("koneksi tes");
    sqlx::raw_sql(AssertSqlSafe(sql.to_owned()))
        .execute(&mut connection)
        .await
        .expect("SQL tes");
    connection.close().await.expect("tutup koneksi tes");
}
