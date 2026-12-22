//! Modul core `team_availability`. Modul lain memakai `application` dan `contracts`;
//! `outport` publik hanya bagi adapter pelaksana port (ditegakkan arch-check).

pub mod application;
pub mod contracts;
pub mod outport;
pub mod wiring;

pub(crate) mod domain;
