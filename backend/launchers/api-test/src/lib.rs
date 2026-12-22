//! Perintah launcher uji smoke. `seed` membaca empat baris dari stdin: token, ID jadwal,
//! tanggal mulai, tanggal selesai.

use adapters_persistence::fixture::{self, Seed};
use launcher_api::Config;
use std::io::read_to_string;

pub type Error = Box<dyn std::error::Error + Send + Sync>;

pub fn run(command: Option<&str>, config: Config) -> Result<(), Error> {
    let runtime = tokio::runtime::Builder::new_multi_thread()
        .enable_all()
        .build()?;
    match command {
        Some("seed") => {
            let input = read_to_string(std::io::stdin())?;
            runtime.block_on(fixture::seed(&config.database_url, &parse_seed(&input)?))
        }
        Some("serve") => runtime.block_on(async {
            fixture::ensure_smoke_database(&config.database_url).await?;
            launcher_api::serve(config).await
        }),
        _ => Err("pakai: launcher-api-test seed|serve".into()),
    }
}

fn parse_seed(input: &str) -> Result<Seed<'_>, Error> {
    let lines: Vec<&str> = input.lines().map(str::trim).collect();
    let &[token, schedule_id, starts, ends] = lines.as_slice() else {
        return Err("seed butuh empat baris: token, ID jadwal, mulai, selesai".into());
    };
    Ok(Seed {
        token,
        schedule_id,
        starts,
        ends,
    })
}
