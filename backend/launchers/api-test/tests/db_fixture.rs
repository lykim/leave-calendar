//! Fixture smoke terhadap PostgreSQL sementara: hanya basis data `calendar_smoke*` yang boleh disentuh.

#[path = "../../../testkit/db.rs"]
mod db;
#[path = "../../../testkit/http.rs"]
mod http;

use adapters_persistence::fixture::{SENTINEL, ensure_smoke_database};
use db::{TestDb, execute};
use launcher_api::Config;
use std::io::Write;
use std::process::{Command, Stdio};
use std::thread;

fn seed(url: &str, input: &str) -> (Option<i32>, String) {
    let mut child = Command::new(env!("CARGO_BIN_EXE_launcher-api-test"))
        .arg("seed")
        .env("CALENDAR_TEST_FIXTURE", "1")
        .env("DATABASE_URL", url)
        .stdin(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("jalankan launcher-api-test");
    child
        .stdin
        .take()
        .expect("stdin")
        .write_all(input.as_bytes())
        .expect("kirim seed");
    let output = child.wait_with_output().expect("tunggu seed");
    (
        output.status.code(),
        String::from_utf8_lossy(&output.stderr).into_owned(),
    )
}

#[tokio::test]
async fn a_database_that_is_not_for_smoke_is_left_untouched() {
    let temporary = TestDb::create("calendar_other").await;
    let error = ensure_smoke_database(&temporary.url)
        .await
        .expect_err("harus ditolak");
    assert!(error.to_string().contains(SENTINEL), "{error}");
    let (code, stderr) = seed(&temporary.url, "t\nj\n2027-03-02\n2027-03-04\n");
    assert_eq!(code, Some(1), "{stderr}");
    assert!(stderr.contains("bukan basis data smoke"), "{stderr}");
    // Gagal bila seed sempat memigrasi: tabelnya sudah ada.
    execute(&temporary.url, "CREATE TABLE member (x int)").await;
    temporary.drop().await;
}

#[tokio::test]
async fn seed_then_serve_shows_exactly_the_seeded_schedule() {
    let temporary = TestDb::create("calendar_smoke_t").await;
    ensure_smoke_database(&temporary.url).await.expect("smoke");
    // Dua kali: seed kedua mengganti isi, bukan menambah.
    for id in ["jadwal-lama", "jadwal-baru"] {
        let input = format!("token-{id}\n{id}\n2027-03-02\n2027-03-04\n");
        let (code, stderr) = seed(&temporary.url, &input);
        assert_eq!(code, Some(0), "{stderr}");
    }
    let address = http::free_address();
    let config = Config {
        database_url: temporary.url.clone(),
        listen: address.clone(),
    };
    thread::spawn(move || launcher_api_test::run(Some("serve"), config).expect("serve"));

    let response = http::get_official(&address, "token-jadwal-baru", "2027-03");
    assert!(response.starts_with("HTTP/1.1 200"), "{response}");
    assert!(
        response.contains("\"scheduleId\":\"jadwal-baru\""),
        "{response}"
    );
    assert!(!response.contains("jadwal-lama"), "{response}");
    let replaced = http::get_official(&address, "token-jadwal-lama", "2027-03");
    assert!(replaced.starts_with("HTTP/1.1 401"), "{replaced}");
    temporary.drop().await;
}
