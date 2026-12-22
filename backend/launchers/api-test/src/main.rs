//! Launcher uji smoke: `seed` mengisi basis data sementara, `serve` melayani API yang sama dengan produksi.

use std::process::ExitCode;

fn main() -> ExitCode {
    if std::env::var_os("CALENDAR_TEST_FIXTURE").is_none_or(|value| value != "1") {
        eprintln!("calendar api-test: menolak start: CALENDAR_TEST_FIXTURE=1 wajib");
        return ExitCode::from(78);
    }
    let command = std::env::args().nth(1);
    let result = launcher_api::Config::from_env()
        .map_err(Into::into)
        .and_then(|config| launcher_api_test::run(command.as_deref(), config));
    match result {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("calendar api-test: {error}");
            ExitCode::FAILURE
        }
    }
}
