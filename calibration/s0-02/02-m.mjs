// 02-M: alias tipe di domain/outport tidak membuat tipe application dianggap tak terjangkau.
// Jalankan: node calibration/s0-02/02-m.mjs
import { fixture } from "./lib.mjs";

const src = "core/leave_management/src";
const port = "crate::outport::LeaveScheduleRepository";
const service = `pub struct Layanan {\n    pub(crate) repo: Box<dyn ${port}>,\n}`;
const alias = "pub type Isi = crate::application::Layanan;";
const error = (rule, file) => new RegExp(`\\[${rule}\\] ${src}/${file}:\\d+`);
const method = (self) => `impl ${self} {\n    pub fn repo(&self) -> &dyn ${port} {\n        &*self.repo\n    }\n}`;
const deref = (self) =>
  `impl std::ops::Deref for ${self} {\n    type Target = dyn ${port};\n    fn deref(&self) -> &Self::Target {\n        &*self.repo\n    }\n}`;

for (const [name, file, text] of [
  ["method di outport.rs", "outport.rs", `${alias}\n${method("Isi")}`],
  ["method di domain.rs", "domain.rs", `${alias}\n${method("Isi")}`],
  ["Deref di outport.rs", "outport.rs", `${alias}\n${deref("Isi")}`],
  ["Deref di domain.rs", "domain.rs", `${alias}\n${deref("Isi")}`],
  ["alias berantai", "outport.rs", `${alias}\npub type Lagi = Isi;\n${method("Lagi")}`],
  ["alias generik", "outport.rs", `pub type Sama<T> = T;\n${method("Sama<crate::application::Layanan>")}`],
]) {
  fixture(`02-M ${name}`, ({ append, arch, cargo }) => {
    append(`${src}/application.rs`, service);
    append(`${src}/${file}`, text);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, error("e", file.replace(".", "\\.")));
  });
}

fixture("02-M alias domain disebut dari application", ({ append, arch, cargo }) => {
  append(`${src}/application.rs`, service);
  append(`${src}/domain.rs`, alias);
  append(`${src}/application.rs`, method("crate::domain::Isi"));
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, error("e", "application\\.rs"));
});

fixture("02-M kontrol: alias ke tipe domain", ({ append, arch, cargo }) => {
  append(
    `${src}/domain.rs`,
    "pub struct Saldo;\npub type Sisa = Saldo;\nimpl Sisa {\n    pub fn baru() -> Saldo {\n        Saldo\n    }\n}",
  );
  cargo("kontrol: diterima compiler", true);
  arch("kontrol: diterima", true, "lulus");
});
