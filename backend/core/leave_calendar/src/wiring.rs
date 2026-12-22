//! Konstruktor dan factory DI. Hanya modul ini yang boleh menyebut port pada tanda tangan publik;
//! hanya launchers yang boleh memakainya (ditegakkan arch-check).

use crate::application::OfficialCalendar;
use crate::contracts::{CalendarUnavailable, PersonalSchedule};
use crate::outport::OfficialScheduleRepository;

// Penerusan tipis: saringan resmi dan irisan bulan ada di kueri adapter, dibuktikan lewat smoke.
struct Service<R>(R);

impl<R: OfficialScheduleRepository> OfficialCalendar for Service<R> {
    async fn my_official_schedules(
        &self,
        member_id: &str,
        month: &str,
    ) -> Result<Vec<PersonalSchedule>, CalendarUnavailable> {
        self.0.official_in_month(member_id, month).await
    }
}

pub fn official_calendar(repository: impl OfficialScheduleRepository) -> impl OfficialCalendar {
    Service(repository)
}
