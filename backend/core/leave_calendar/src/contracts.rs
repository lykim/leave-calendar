//! Tipe baca publik modul.

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PersonalSchedule {
    pub schedule_id: String,
    pub start_date: String,
    pub end_date: String,
}

#[derive(Debug, PartialEq, Eq)]
pub struct CalendarUnavailable;
