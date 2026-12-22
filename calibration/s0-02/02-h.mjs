// 02-H: application membocorkan port lewat tanda tangan publik. Jalankan: node calibration/s0-02/02-h.mjs
import { fixture } from "./lib.mjs";

const app = "core/leave_management/src/application.rs";
const port = "crate::outport::LeaveScheduleRepository";
const imported = `use ${port};\n`;
const appError = /\[e\] core\/leave_management\/src\/application\.rs:\d+/;

fixture("02-H pub type di application dipakai flows", ({ append, addDep, arch, cargo }) => {
  addDep("core/flows/Cargo.toml", 'leave_management = { path = "../leave_management" }');
  append(app, `pub type Repo = dyn ${port};`);
  append("core/flows/src/lib.rs", "pub fn bocor(_: &leave_management::application::Repo) {}");
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, appError);
});

for (const [name, text] of [
  ["use lalu pub type", `${imported}pub type Repo = dyn LeaveScheduleRepository;`],
  ["alias privat berantai", `type Dalam = dyn ${port};\npub type Repo = Dalam;`],
  ["pub fn menerima port", `${imported}pub fn terima(_: &dyn LeaveScheduleRepository) {}`],
  ["pub fn mengembalikan port", `pub fn ambil() -> Option<Box<dyn ${port}>> {\n    None\n}`],
  ["batas generik pub fn", `pub fn jalan<R>(_: R)\nwhere\n    R: ${port},\n{\n}`],
  ["field pub pada struct", `${imported}pub struct S {\n    pub repo: Box<dyn LeaveScheduleRepository>,\n}`],
  ["tuple struct", `pub struct S(pub Box<dyn ${port}>);`],
  ["varian enum", `pub enum E {\n    Repo(Box<dyn ${port}>),\n}`],
  ["supertrait publik", `pub trait T: ${port} {}`],
  ["glob lalu pub type", "use crate::outport::*;\npub type Repo = dyn LeaveScheduleRepository;"],
]) {
  fixture(`02-H varian: ${name}`, ({ append, arch, cargo }) => {
    append(app, text);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, appError);
  });
}

// Pemakaian port di dalam modul tetap sah.
fixture("02-H kontrol: port hanya di bagian privat", ({ append, arch, cargo }) => {
  append(
    app,
    `${imported}pub struct Layanan {\n    #[allow(dead_code)]\n    repo: Box<dyn LeaveScheduleRepository>,\n    pub nama: String,\n}
#[allow(dead_code)]\npub(crate) fn dalam(_: &dyn LeaveScheduleRepository) {}
pub fn luar() {\n    let _: Option<Box<dyn LeaveScheduleRepository>> = None;\n}`,
  );
  cargo("kontrol: diterima compiler", true);
  arch("kontrol: diterima", true, "lulus");
});
