use s0_05_calibration::{bentuk, mutan, serupa};

#[test]
fn bentuk_dasar() {
    assert_eq!(bentuk::bersarang(&[1, 2, 3]), vec![1, 3]);
    assert_eq!(bentuk::pakai_makro(1), 4);
    assert_eq!(bentuk::generik(Some(7u32)), 7);
}

#[test]
fn dewasa_jauh_dari_batas() {
    assert!(mutan::dewasa(30));
    assert!(!mutan::dewasa(5));
}

#[test]
fn ringkas() {
    assert_eq!(serupa::ringkas_cuti(&[0, 3, 1]), (4, 3, 2));
    assert_eq!(serupa::ringkas_libur(&[0, 3, 1]), (4, 3, 2));
}

#[test]
fn makro_multibaris() {
    assert_eq!(bentuk::makro_multibaris(1), vec![1, 2, 3]);
}
