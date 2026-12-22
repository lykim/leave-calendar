//! Jalur lintas modul (tiruan `flows`): planning membaca, leave menulis, satu unit kerja.

use crate::leave::{self, Publication, Published};
use crate::planning::{self, Read};
use crate::uow::{Error, UnitOfWork};

pub async fn publish(
    uow: &mut UnitOfWork<'_>,
    request: Publication<'_>,
) -> Result<(Read, Published), Error> {
    request.lock(uow).await?;
    let read = planning::assess(uow, request.team, request.starts).await?;
    let published = leave::publish(uow, request.member, request.starts, request.ends).await?;
    Ok((read, published))
}
