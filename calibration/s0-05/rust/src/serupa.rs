//! Dua fungsi serupa (lokasi diketahui) untuk deteksi duplikasi.

pub fn ringkas_cuti(hari: &[u32]) -> (u32, u32, u32) {
    let mut total = 0;
    let mut maksimum = 0;
    let mut jumlah = 0;
    for &h in hari {
        if h > 0 {
            total += h;
            jumlah += 1;
        }
        if h > maksimum {
            maksimum = h;
        }
    }
    (total, maksimum, jumlah)
}

pub fn ringkas_libur(hari: &[u32]) -> (u32, u32, u32) {
    let mut total = 0;
    let mut maksimum = 0;
    let mut jumlah = 0;
    for &h in hari {
        if h > 0 {
            total += h;
            jumlah += 1;
        }
        if h > maksimum {
            maksimum = h;
        }
    }
    (total, maksimum, jumlah)
}
