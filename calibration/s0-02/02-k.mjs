// 02-K: method untuk tipe application ditulis di outport/domain/wiring. Jalankan: node calibration/s0-02/02-k.mjs
import { fixture } from "./lib.mjs";

const src = "core/leave_management/src";
const service = "pub struct Layanan {\n    #[allow(dead_code)]\n    pub(crate) repo: Box<dyn crate::outport::LeaveScheduleRepository>,\n}";
const open = "impl crate::application::Layanan {";
const error = (rule, file) => new RegExp(`\\[${rule}\\] ${src}/${file}:\\d+`);
const flows = `pub fn pakai(l: &leave_management::application::Layanan) {\n    let _ = l.repo();\n}`;

fixture("02-K impl di outport.rs mengembalikan port, dipakai flows", ({ append, addDep, arch, cargo }) => {
  append(`${src}/application.rs`, service);
  addDep("core/flows/Cargo.toml", 'leave_management = { path = "../leave_management" }');
  arch("kontrol: layanan tanpa method", true, "lulus");
  append(
    `${src}/outport.rs`,
    `${open}\n    pub fn repo(&self) -> &dyn LeaveScheduleRepository {\n        &*self.repo\n    }\n}`,
  );
  append("core/flows/src/lib.rs", flows);
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, error("e", "outport\\.rs"));
});

for (const [name, file, rule, method] of [
  ["domain.rs mengembalikan port", "domain.rs", "e", "pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {\n        &*self.repo\n    }"],
  ["domain.rs menerima tipe domain", "domain.rs", "f", "pub fn execute(&self, _: Saldo) {}"],
  ["wiring.rs menerima tipe domain", "wiring.rs", "e", "pub fn execute(&self, _: crate::domain::Saldo) {}"],
]) {
  fixture(`02-K varian: impl di ${name}`, ({ append, arch, cargo, replace }) => {
    replace("core/leave_management/src/lib.rs", "pub(crate) mod domain;", "pub mod domain;");
    append(`${src}/domain.rs`, "pub struct Saldo;");
    append(`${src}/application.rs`, service);
    append(`${src}/${file}`, `${open}\n    ${method}\n}`);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, error(rule, file.replace(".", "\\.")));
  });
}

// Method milik tipe domain dan definisi port tetap sah.
fixture("02-K kontrol: definisi domain dan port", ({ append, arch, cargo }) => {
  append(
    `${src}/domain.rs`,
    "pub struct Saldo;\nimpl Saldo {\n    pub fn baru() -> Saldo {\n        Saldo\n    }\n}\nimpl From<u64> for Saldo {\n    fn from(_: u64) -> Self {\n        Saldo\n    }\n}",
  );
  append(`${src}/outport.rs`, "pub trait Sumber {\n    fn ambil(&self) -> Option<Box<dyn LeaveScheduleRepository>>;\n}");
  cargo("kontrol: diterima compiler", true);
  arch("kontrol: diterima", true, "lulus");
});
