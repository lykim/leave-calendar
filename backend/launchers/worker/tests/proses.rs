//! Uji proses biner. cargo-llvm-cov mewariskan `LLVM_PROFILE_FILE` (unik per proses) ke proses anak,
//! sehingga baris `main` ikut terhitung. Setelah S0-07, ganti dengan uji start/stop tertib.
use std::process::Command;

#[test]
fn stub_mencetak_kerangka_dan_keluar_sukses() {
    let hasil = Command::new(env!("CARGO_BIN_EXE_launcher-worker"))
        .output()
        .expect("biner dapat dijalankan");
    assert!(hasil.status.success());
    assert_eq!(
        String::from_utf8_lossy(&hasil.stdout),
        "calendar worker: kerangka\n"
    );
}
