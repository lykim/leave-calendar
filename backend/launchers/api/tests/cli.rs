//! Perilaku biner produksi tanpa basis data.

use std::process::{Command, Output};

fn launch(variables: &[(&str, &str)]) -> Output {
    Command::new(env!("CARGO_BIN_EXE_launcher-api"))
        .env_remove("CALENDAR_TEST_FIXTURE")
        .env_remove("DATABASE_URL")
        .env_remove("CALENDAR_LISTEN")
        .envs(variables.iter().copied())
        .output()
        .expect("jalankan launcher-api")
}

fn outcome(output: Output) -> (Option<i32>, String) {
    (
        output.status.code(),
        String::from_utf8_lossy(&output.stderr).into_owned(),
    )
}

#[test]
fn fixture_variable_is_refused_before_configuration() {
    for value in ["1", ""] {
        let (code, stderr) = outcome(launch(&[("CALENDAR_TEST_FIXTURE", value)]));
        assert_eq!(code, Some(78), "{stderr}");
        assert!(stderr.contains("CALENDAR_TEST_FIXTURE"), "{stderr}");
    }
}

#[test]
fn missing_database_url_fails() {
    let (code, stderr) = outcome(launch(&[]));
    assert_eq!(code, Some(1), "{stderr}");
    assert!(stderr.contains("DATABASE_URL belum diisi"), "{stderr}");
}

#[test]
fn unreachable_database_fails_instead_of_serving() {
    let url = "postgres://postgres@127.0.0.1:1/calendar";
    let (code, stderr) = outcome(launch(&[("DATABASE_URL", url)]));
    assert_eq!(code, Some(1), "{stderr}");
    assert!(!stderr.contains("mendengar"), "{stderr}");
}
