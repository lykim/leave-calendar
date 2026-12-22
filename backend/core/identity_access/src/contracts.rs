//! Tipe baca publik modul.

/// Kenapa sesi tidak memberi akses. Gangguan penyimpanan menahan akses tanpa menghapus sesi (ADR-008).
#[derive(Debug, PartialEq, Eq)]
pub enum AccessError {
    Unauthenticated,
    Unavailable,
}
