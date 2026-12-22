//! Penolakan launcher uji tanpa basis data.

use std::io::Write;
use std::process::{Command, Stdio};

fn launch(fixture: Option<&str>, argument: &str, input: &str) -> (Option<i32>, String) {
    let mut command = Command::new(env!("CARGO_BIN_EXE_launcher-api-test"));
    command
        .arg(argument)
        .env_remove("CALENDAR_TEST_FIXTURE")
        .env(
            "DATABASE_URL",
            "postgres://postgres@127.0.0.1:1/calendar_smoke",
        )
        .envs(fixture.map(|value| ("CALENDAR_TEST_FIXTURE", value)))
        .stdin(Stdio::piped())
        .stderr(Stdio::piped());
    let mut child = command.spawn().expect("jalankan launcher-api-test");
    // Biner boleh sudah keluar sebelum stdin terbaca.
    let _ = child
        .stdin
        .take()
        .expect("stdin")
        .write_all(input.as_bytes());
    let output = child.wait_with_output().expect("tunggu launcher-api-test");
    (
        output.status.code(),
        String::from_utf8_lossy(&output.stderr).into_owned(),
    )
}

#[test]
fn only_the_exact_fixture_value_is_accepted() {
    for fixture in [None, Some(""), Some("0")] {
        let (code, stderr) = launch(fixture, "seed", "");
        assert_eq!(code, Some(78), "{fixture:?}: {stderr}");
    }
}

#[test]
fn unknown_command_shows_usage() {
    let (code, stderr) = launch(Some("1"), "lain", "");
    assert_eq!(code, Some(1), "{stderr}");
    assert!(stderr.contains("seed|serve"), "{stderr}");
}

#[test]
fn seed_requires_exactly_four_lines() {
    for input in ["a\nb\nc\n", "a\nb\nc\nd\ne\n"] {
        let (code, stderr) = launch(Some("1"), "seed", input);
        assert_eq!(code, Some(1), "{stderr}");
        assert!(stderr.contains("empat baris"), "{stderr}");
    }
}
