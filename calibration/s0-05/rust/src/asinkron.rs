//! `async fn` tercatat sebagai dua rekaman di llvm-cov (cangkang dan badan).

pub async fn ditunggu(x: u32) -> u32 {
    let y = x + 1;
    y * 2
}

pub async fn tak_ditunggu(x: u32) -> u32 {
    let y = x + 1;
    y * 2
}
