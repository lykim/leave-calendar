//! Jalur lokal: satu modul mengubah faktanya sendiri.

use crate::leave::{self, Publication, Published};
use crate::uow::{Error, UnitOfWork};

pub async fn publish(
    uow: &mut UnitOfWork<'_>,
    request: Publication<'_>,
) -> Result<Published, Error> {
    request.lock(uow).await?;
    leave::publish(uow, request.member, request.starts, request.ends).await
}
