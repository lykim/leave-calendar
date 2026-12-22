use std::process::ExitCode;

/// EX_CONFIG: konfigurasi ditolak.
const REFUSED: u8 = 78;

fn main() -> ExitCode {
    // 07-D: harus tetap pernyataan pertama, sebelum konfigurasi basis data dibaca.
    if std::env::var_os("CALENDAR_TEST_FIXTURE").is_some() {
        eprintln!(
            "calendar api: menolak start: CALENDAR_TEST_FIXTURE terpasang di lingkungan produksi"
        );
        return ExitCode::from(REFUSED);
    }
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        Err(error) => {
            eprintln!("calendar api: {error}");
            ExitCode::FAILURE
        }
    }
}

fn run() -> Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let config = launcher_api::Config::from_env()?;
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()?;
    runtime.block_on(launcher_api::serve(config))
}
