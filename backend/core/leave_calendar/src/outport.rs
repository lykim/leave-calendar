//! Kebutuhan modul (penyimpanan, jam). Privat bagi modul lain dan flows.

use crate::contracts::{CalendarUnavailable, PersonalSchedule};
use std::future::Future;

pub trait OfficialScheduleRepository: Send + Sync {
    /// Jadwal resmi milik anggota yang beririsan dengan bulan "YYYY-MM", urut tanggal mulai.
    fn official_in_month(
        &self,
        member_id: &str,
        month: &str,
    ) -> impl Future<Output = Result<Vec<PersonalSchedule>, CalendarUnavailable>> + Send;
}
