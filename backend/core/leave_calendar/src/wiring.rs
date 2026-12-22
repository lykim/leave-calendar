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

#[cfg(test)]
mod tests {
    use super::*;
    use std::future::Future;
    use std::pin::pin;
    use std::task::{Context, Poll, Waker};

    /// Repository palsu selesai pada poll pertama; core tidak memakai runtime.
    fn ready<T>(future: impl Future<Output = T>) -> T {
        match pin!(future).poll(&mut Context::from_waker(Waker::noop())) {
            Poll::Ready(value) => value,
            Poll::Pending => panic!("future belum selesai"),
        }
    }

    struct Repository;

    impl OfficialScheduleRepository for Repository {
        async fn official_in_month(
            &self,
            member_id: &str,
            month: &str,
        ) -> Result<Vec<PersonalSchedule>, CalendarUnavailable> {
            if month == "mati" {
                return Err(CalendarUnavailable);
            }
            Ok(vec![PersonalSchedule {
                schedule_id: format!("{member_id}-{month}"),
                start_date: "2027-03-02".into(),
                end_date: "2027-03-04".into(),
            }])
        }
    }

    #[test]
    fn calendar_returns_what_the_repository_holds_for_that_member_and_month() {
        let calendar = official_calendar(Repository);
        let found = ready(calendar.my_official_schedules("anggota", "2027-03")).unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].schedule_id, "anggota-2027-03");
        assert_eq!(
            ready(calendar.my_official_schedules("anggota", "mati")),
            Err(CalendarUnavailable)
        );
    }
}
