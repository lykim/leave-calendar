//! Jalur lintas modul (tiruan `flows`): planning membaca, leave menulis, satu unit kerja.

use crate::leave::{self, Published};
use crate::planning::{self, Read};
use crate::uow::{Error, UnitOfWork};

pub async fn publish(
    uow: &mut UnitOfWork<'_>,
    team: i32,
    member: i32,
    starts: &str,
    ends: &str,
) -> Result<(Read, Published), Error> {
    uow.lock_scope(1, &[team], &[member]).await?;
    let read = planning::assess(uow, team, starts).await?;
    let published = leave::publish(uow, member, starts, ends).await?;
    Ok((read, published))
}
