//! Mutant kontrol: `>` -> `>=` lolos dari tes awal karena batas 17 tidak diuji.

pub fn dewasa(usia: u32) -> bool {
    usia > 17
}
