//! Kebutuhan modul (penyimpanan, jam). Privat bagi modul lain dan flows.

use std::future::Future;

/// Keadaan tersimpan satu sesi web. Waktu dalam detik epoch.
pub struct SessionRecord {
    pub member_id: String,
    pub member_active: bool,
    pub revoked: bool,
    pub issued_at: i64,
    pub last_seen_at: i64,
}

pub struct StoreUnavailable;

pub trait SessionStore: Send + Sync {
    /// Sesi web dengan token ini. Token asli tidak disimpan; adapter mencari lewat digest.
    fn find_web_session(
        &self,
        token: &str,
    ) -> impl Future<Output = Result<Option<SessionRecord>, StoreUnavailable>> + Send;
}

pub trait Clock: Send + Sync {
    fn now_epoch_seconds(&self) -> i64;
}
