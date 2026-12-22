use s0_05_calibration::kontrol::kontrol;

#[test]
fn kontrol_tanpa_satu_baris() {
    assert!(kontrol(20) > kontrol(0));
}
