//! Operasi publik modul.

use crate::contracts::AccessError;
use std::future::Future;

pub trait WebSessions: Send + Sync {
    /// ID anggota pemilik sesi web yang masih berlaku.
    fn authenticate(&self, token: &str)
    -> impl Future<Output = Result<String, AccessError>> + Send;
}
