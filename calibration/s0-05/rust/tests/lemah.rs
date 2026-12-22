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

#[test]
fn asinkron() {
    use std::future::Future;
    use std::task::{Context, Poll, Waker};

    let mut konteks = Context::from_waker(Waker::noop());
    let masa_depan = std::pin::pin!(s0_05_calibration::asinkron::ditunggu(1));
    assert_eq!(masa_depan.poll(&mut konteks), Poll::Ready(4));
    // Dibuat tetapi tidak pernah dijalankan: badannya harus tetap tak tercakup.
    drop(s0_05_calibration::asinkron::tak_ditunggu(1));
}

#[test]
fn closure_sepele() {
    assert_eq!(s0_05_calibration::sepele::sepele(Err(9)), Err(1));
}
