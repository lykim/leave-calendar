//! Launcher uji smoke: `seed` mengisi basis data sementara, `serve` melayani API yang sama dengan produksi.
//! `seed` membaca empat baris dari stdin: token, ID jadwal, tanggal mulai, tanggal selesai.

use adapters_persistence::fixture::{self, Seed};
use std::io::read_to_string;
use std::process::ExitCode;

type Error = Box<dyn std::error::Error + Send + Sync>;

fn main() -> ExitCode {
    if std::env::var_os("CALENDAR_TEST_FIXTURE").is_none_or(|value| value != "1") {
        eprintln!("calendar api-test: menolak start: CALENDAR_TEST_FIXTURE=1 wajib");
        return ExitCode::from(78);
    }
    match run(std::env::args().nth(1).as_deref()) {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("calendar api-test: {error}");
            ExitCode::FAILURE
        }
    }
}

fn run(command: Option<&str>) -> Result<(), Error> {
    let config = launcher_api::Config::from_env()?;
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()?;
    match command {
        Some("seed") => {
            let input = read_to_string(std::io::stdin())?;
            let lines: Vec<&str> = input.lines().map(str::trim).collect();
            let &[token, schedule_id, starts, ends] = lines.as_slice() else {
                return Err("seed butuh empat baris: token, ID jadwal, mulai, selesai".into());
            };
            let seed = Seed {
                token,
                schedule_id,
                starts,
                ends,
            };
            runtime.block_on(fixture::seed(&config.database_url, &seed))
        }
        Some("serve") => runtime.block_on(async {
            fixture::ensure_smoke_database(&config.database_url).await?;
            launcher_api::serve(config).await
        }),
        _ => Err("pakai: launcher-api-test seed|serve".into()),
    }
}
