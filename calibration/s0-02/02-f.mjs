// 02-F: flows memakai lintasan penuh ke domain modul tanpa `use`. Jalankan: node calibration/s0-02/02-f.mjs
import { fixture } from "./lib.mjs";

for (const [name, path] of [
  ["leave_management::domain::T", "leave_management::domain::Saldo"],
  ["::leave_management::domain::T", "::leave_management::domain::Saldo"],
]) {
  fixture(`02-F flows memakai lintasan penuh ${name}`, ({ append, addDep, replace, arch, cargo }) => {
    // Domain dibuka seperti saat port merujuk tipenya, sehingga compiler tidak lagi menjaga batas ini.
    replace("core/leave_management/src/lib.rs", "pub(crate) mod domain;", "pub mod domain;");
    append("core/leave_management/src/domain.rs", "pub struct Saldo;");
    addDep("core/flows/Cargo.toml", 'leave_management = { path = "../leave_management" }');
    arch("kontrol: domain publik tanpa pemakai luar", true, "lulus");
    append("core/flows/src/lib.rs", `pub fn bocor(_: ${path}) {}`);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, /\[d\] core\/flows\/src\/lib\.rs:\d+/, "`leave_management::domain`");
  });
}
