//! Perakitan produksi melayani permintaan dari PostgreSQL sementara. Server berjalan di thread tes
//! (bukan subproses yang harus dibunuh), sehingga profil coverage tertulis saat tes selesai.

#[path = "../../../testkit/db.rs"]
mod db;
#[path = "../../../testkit/http.rs"]
mod http;

use db::{TestDb, execute};
use launcher_api::{Config, serve};
use std::thread;

const SCHEMA: &str =
    include_str!("../../../adapters/persistence/migrations/0001_smoke_sprint0.sql");

const DATA: &str = "
INSERT INTO member VALUES ('00000000-0000-4000-8000-00000000000a', true);
INSERT INTO web_session VALUES
  (gen_random_uuid(), sha256('token'::bytea), '00000000-0000-4000-8000-00000000000a', 'web',
   now(), now(), NULL);
INSERT INTO official_schedule VALUES
  ('jadwal-1', '00000000-0000-4000-8000-00000000000a', '2027-03-02', '2027-03-04', 'official');
";

#[tokio::test]
async fn serves_the_stored_schedule_to_a_current_session() {
    let temporary = TestDb::create("calendar_serve").await;
    execute(&temporary.url, SCHEMA).await;
    execute(&temporary.url, DATA).await;
    let address = http::free_address();
    let config = Config {
        database_url: temporary.url.clone(),
        listen: address.clone(),
    };
    thread::spawn(move || {
        tokio::runtime::Runtime::new()
            .expect("runtime")
            .block_on(serve(config))
            .expect("serve")
    });

    let response = http::get_official(&address, "token", "2027-03");
    assert!(response.starts_with("HTTP/1.1 200"), "{response}");
    assert!(
        response.contains("\"scheduleId\":\"jadwal-1\""),
        "{response}"
    );
    temporary.drop().await;
}
