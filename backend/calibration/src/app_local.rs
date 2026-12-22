//! Jalur lokal: satu modul mengubah faktanya sendiri.

use crate::leave::{self, Published};
use crate::uow::{Error, UnitOfWork};

pub async fn publish(
    uow: &mut UnitOfWork<'_>,
    team: i32,
    member: i32,
    starts: &str,
    ends: &str,
) -> Result<Published, Error> {
    uow.lock_scope(1, &[team], &[member]).await?;
    leave::publish(uow, member, starts, ends).await
}
