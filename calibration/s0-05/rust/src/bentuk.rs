//! Bentuk yang rawan salah hitung: fungsi tak dipanggil, closure, makro, generik.

pub fn tak_dipanggil(x: u32) -> u32 {
    let y = x + 1;
    y * 2
}

pub fn bersarang(xs: &[u32]) -> Vec<u32> {
    let ganjil = |v: &u32| {
        let sisa = v % 2;
        sisa == 1
    };
    let tak_jalan = || {
        let z = 1;
        z + 1
    };
    if xs.len() > 100 {
        return vec![tak_jalan()];
    }
    xs.iter().copied().filter(|v| ganjil(v)).collect()
}

macro_rules! banyak_baris {
    ($a:expr) => {{
        let b = $a + 1;
        let c = b + 1;
        let d = c + 1;
        d
    }};
}

pub fn pakai_makro(x: u32) -> u32 {
    banyak_baris!(x)
}

pub fn generik<T: Default + Copy>(t: Option<T>) -> T {
    t.unwrap_or_default()
}

pub fn makro_multibaris(x: u32) -> Vec<u32> {
    vec![
        x,
        x + 1,
        x + 2,
    ]
}
