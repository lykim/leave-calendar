use s0_05_calibration::mutan::dewasa;

#[test]
fn dewasa_tepat_batas() {
    assert!(dewasa(18));
    assert!(!dewasa(17));
}
