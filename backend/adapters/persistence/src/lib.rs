//! Adapter penyimpanan.

mod database;
#[cfg(feature = "test-fixture")]
pub mod fixture;

pub use database::Database;
