//! Kerangka worker: berjalan dan keluar normal.

use std::process::Command;

#[test]
fn skeleton_worker_announces_itself_and_exits() {
    let output = Command::new(env!("CARGO_BIN_EXE_launcher-worker"))
        .output()
        .expect("jalankan launcher-worker");
    assert!(output.status.success());
    assert!(String::from_utf8_lossy(&output.stdout).contains("calendar worker"));
}
