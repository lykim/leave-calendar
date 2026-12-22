// 02-L: trait konversi atau deref menyerahkan port. Jalankan: node calibration/s0-02/02-l.mjs
import { fixture } from "./lib.mjs";

const src = "core/leave_management/src";
const port = "crate::outport::LeaveScheduleRepository";
const service = `pub struct Layanan {\n    pub(crate) repo: Box<dyn ${port}>,\n}`;
const error = (file) => new RegExp(`\\[e\\] ${file}:\\d+`);
const app = `${src}/application.rs`;

const deref = `impl std::ops::Deref for crate::application::Layanan {
    type Target = dyn ${port};
    fn deref(&self) -> &Self::Target {
        &*self.repo
    }
}`;

for (const file of ["application.rs", "outport.rs"]) {
  fixture(`02-L impl Deref ke port di ${file}`, ({ append, arch, cargo }) => {
    append(app, service);
    append(`${src}/${file}`, deref);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, error(`${src}/${file.replace(".", "\\.")}`));
  });
}

const dyn = `dyn ${port}`;
for (const [name, text] of [
  ["AsRef", `impl AsRef<${dyn}> for Layanan {\n    fn as_ref(&self) -> &(${dyn} + 'static) {\n        &*self.repo\n    }\n}`],
  ["Borrow", `impl std::borrow::Borrow<${dyn}> for Layanan {\n    fn borrow(&self) -> &(${dyn} + 'static) {\n        &*self.repo\n    }\n}`],
  ["Into", `impl Into<Box<${dyn}>> for Layanan {\n    fn into(self) -> Box<${dyn}> {\n        self.repo\n    }\n}`],
  ["From ke port", `impl From<Layanan> for Box<${dyn}> {\n    fn from(l: Layanan) -> Self {\n        l.repo\n    }\n}`],
  ["IntoIterator", `impl IntoIterator for Layanan {\n    type Item = Box<${dyn}>;\n    type IntoIter = std::iter::Once<Self::Item>;\n    fn into_iter(self) -> Self::IntoIter {\n        std::iter::once(self.repo)\n    }\n}`],
  ["Iterator", `impl Iterator for Layanan {\n    type Item = Box<${dyn}>;\n    fn next(&mut self) -> Option<Self::Item> {\n        None\n    }\n}`],
]) {
  fixture(`02-L varian: impl ${name}`, ({ append, arch, cargo }) => {
    append(app, `${service}\n${text}`);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, error(`${src}/application\\.rs`));
  });
}

fixture("02-L varian: From dari tipe contracts ke tipe domain", ({ append, arch, cargo }) => {
  append(`${src}/contracts.rs`, "pub struct Perintah;");
  append(`${src}/domain.rs`, "pub struct Saldo;\nimpl From<crate::contracts::Perintah> for Saldo {\n    fn from(_: crate::contracts::Perintah) -> Self {\n        Saldo\n    }\n}");
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, error(`${src}/domain\\.rs`));
});

fixture("02-L varian: Deref pada tipe adapter", ({ append, addDep, arch, cargo }) => {
  const outside = "leave_management::outport::LeaveScheduleRepository";
  addDep("adapters/persistence/Cargo.toml", 'leave_management = { path = "../../core/leave_management" }');
  append("adapters/persistence/src/lib.rs", `pub struct Jadwal;\nimpl ${outside} for Jadwal {}`);
  arch("kontrol: implementasi port", true, "lulus");
  append(
    "adapters/persistence/src/lib.rs",
    `pub struct Wadah(pub(crate) Jadwal);\nimpl std::ops::Deref for Wadah {\n    type Target = dyn ${outside};\n    fn deref(&self) -> &Self::Target {\n        &self.0\n    }\n}`,
  );
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, error("adapters/persistence/src/lib\\.rs"));
});
