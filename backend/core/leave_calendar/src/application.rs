//! Operasi publik modul.

use crate::contracts::{CalendarUnavailable, PersonalSchedule};
use std::future::Future;

pub trait OfficialCalendar: Send + Sync {
    /// `month` sudah divalidasi pemanggil ("YYYY-MM"); `member_id` berasal dari sesi.
    fn my_official_schedules(
        &self,
        member_id: &str,
        month: &str,
    ) -> impl Future<Output = Result<Vec<PersonalSchedule>, CalendarUnavailable>> + Send;
}
