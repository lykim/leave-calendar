//! Closure berbadan konstanta: rustc tidak membuat rekaman coverage untuknya.

pub fn sepele(x: Result<u32, u32>) -> Result<u32, u8> {
    x.map_err(|_| 1u8)
}
