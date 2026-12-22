//! Uji proses biner: jalur start yang ditolak atau gagal, lalu keluar tertib dengan kode yang benar.
//! cargo-llvm-cov mewariskan `LLVM_PROFILE_FILE` (unik per proses) sehingga baris anak ikut terhitung.
//! Belum diuji: stop tertib server yang sudah mendengar; biner belum menangani sinyal berhenti, dan
//! proses yang dibunuh tidak menulis profil coverage.
use std::process::{Command, Output};

fn jalankan(env: &[(&str, &str)]) -> Output {
    let mut perintah = Command::new(env!("CARGO_BIN_EXE_launcher-api"));
    for nama in ["CALENDAR_TEST_FIXTURE", "DATABASE_URL", "CALENDAR_LISTEN"] {
        perintah.env_remove(nama);
    }
    perintah
        .envs(env.iter().copied())
        .output()
        .expect("biner dapat dijalankan")
}

#[test]
fn variabel_fixture_ditolak_dengan_kode_konfigurasi() {
    let hasil = jalankan(&[("CALENDAR_TEST_FIXTURE", "1")]);
    assert_eq!(hasil.status.code(), Some(78));
    assert!(String::from_utf8_lossy(&hasil.stderr).contains("menolak start"));
}

#[test]
fn tanpa_database_url_keluar_gagal() {
    let hasil = jalankan(&[]);
    assert_eq!(hasil.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&hasil.stderr).contains("DATABASE_URL belum diisi"));
}
