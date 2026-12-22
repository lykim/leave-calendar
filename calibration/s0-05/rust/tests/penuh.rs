use s0_05_calibration::kontrol::kontrol;

#[test]
fn kontrol_semua_baris() {
    assert!(kontrol(999) > kontrol(0));
}
