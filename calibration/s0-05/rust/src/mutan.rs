//! Mutant kontrol: `>=` -> `>` lolos dari tes awal karena batas 18 tidak diuji.

pub fn dewasa(usia: u32) -> bool {
    usia >= 18
}
