// 02-I: port atau tipe domain pada tanda tangan publik di luar wiring, atau keluar dari mana pun.
// Kontrol positif: launcher merakit lewat wiring. Jalankan: node calibration/s0-02/02-i.mjs
import { fixture } from "./lib.mjs";

const app = "core/leave_management/src/application.rs";
const wiring = "core/leave_management/src/wiring.rs";
const domain = "core/leave_management/src/domain.rs";
const persistence = "adapters/persistence/src/lib.rs";
const port = "leave_management::outport::LeaveScheduleRepository";
const use = "use crate::outport::LeaveScheduleRepository as Repo;\n";
const error = (rule, file) => new RegExp(`\\[${rule}\\] ${file}:\\d+`);

function wire({ append, addDep }) {
  const dep = 'leave_management = { path = "../../core/leave_management" }';
  addDep("adapters/persistence/Cargo.toml", dep);
  addDep("launchers/api/Cargo.toml", dep);
  addDep("launchers/api/Cargo.toml", 'adapters-persistence = { path = "../../adapters/persistence" }');
  addDep("core/flows/Cargo.toml", 'leave_management = { path = "../leave_management" }');
  append(persistence, `pub struct Jadwal;\nimpl ${port} for Jadwal {}\nimpl Jadwal {\n    pub fn baru() -> Self {\n        Jadwal\n    }\n}`);
  append("core/leave_management/src/contracts.rs", "pub struct Perintah;");
  append(
    app,
    `${use}use crate::contracts::Perintah;
pub struct Layanan {
    #[allow(dead_code)]
    pub(crate) repo: Box<dyn Repo>,
}
impl Layanan {
    pub fn execute(&self, _perintah: Perintah, _catatan: &[String]) -> Result<u64, std::fmt::Error> {
        Ok(0)
    }
}
pub struct Generik<R> {
    #[allow(dead_code)]
    pub(crate) repo: R,
}`,
  );
  append(
    wiring,
    `use crate::application::{Generik, Layanan};\n${use}
pub fn new(repo: Box<dyn Repo>) -> Layanan {
    Layanan { repo }
}
pub fn generik<R: Repo>(repo: R) -> Generik<R> {
    Generik { repo }
}`,
  );
  append(
    "launchers/api/src/main.rs",
    `pub fn rakit() {
    use leave_management::wiring;
    let _ = wiring::new(Box::new(adapters_persistence::Jadwal::baru()));
    let _ = wiring::generik(adapters_persistence::Jadwal::baru());
}`,
  );
  append(
    "core/flows/src/lib.rs",
    `pub fn jalankan(l: &leave_management::application::Layanan) {
    let _ = l.execute(todo!(), &[]);
}`,
  );
}

fixture("02-I positif: launcher merakit lewat wiring::new dengan repo persistence", (tools) => {
  wire(tools);
  tools.cargo("perakitan diterima compiler", true);
  tools.arch("perakitan diterima", true, "lulus");
});

fixture("02-I pub fn execute menerima tipe domain", ({ append, arch, cargo, replace }) => {
  // Domain `pub` seperti bila port merujuk tipenya; flows bisa membangun nilai lewat `into()` tanpa menyebutnya.
  replace("core/leave_management/src/lib.rs", "pub(crate) mod domain;", "pub mod domain;");
  append(domain, "pub struct DomainId;\nimpl From<u64> for DomainId {\n    fn from(_: u64) -> Self {\n        DomainId\n    }\n}");
  append(app, "pub fn execute(_: crate::domain::DomainId) {}");
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, error("e", app), error("f", app));
});

const method = (signature) => `${use}pub struct L<R>(R);\nimpl<R: Repo> L<R> {\n    pub ${signature} {\n        todo!()\n    }\n}`;

for (const [name, rule, text] of [
  ["parameter port", "e", `${use}pub fn execute(_: &dyn Repo) {}`],
  ["batas generik port", "e", `${use}pub fn execute<R: Repo>(_: R) {}`],
  ["konstruktor DI di luar wiring", "e", method("fn baru(repo: R) -> Self")],
  ["mengembalikan referensi port", "e", `${use}pub fn ambil() -> &'static dyn Repo {\n    todo!()\n}`],
  ["mengembalikan Option Box", "e", `${use}pub fn ambil() -> Option<Box<dyn Repo>> {\n    None\n}`],
  ["mengembalikan generik dari impl", "e", method("fn isi(&self) -> &R")],
  ["alias privat", "e", `${use}type Kotak = Box<dyn Repo>;\npub fn ambil() -> Option<Kotak> {\n    None\n}`],
  ["tipe application bukan contracts", "f", "pub struct Perintah;\npub fn execute(_: Perintah) {}"],
  ["tipe application sebagai hasil", "f", "pub struct Hasil;\npub fn execute() -> Option<Hasil> {\n    None\n}"],
  ["method trait publik", "f", "pub struct Perintah;\npub trait Kasus {\n    fn execute(&self, perintah: Perintah);\n}"],
]) {
  fixture(`02-I application: ${name}`, ({ append, arch, cargo }) => {
    append(app, text);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, error(rule, app));
  });
}

fixture("02-I wiring mengembalikan port", ({ append, arch, cargo }) => {
  append(wiring, `${use}pub fn bocor() -> Option<Box<dyn Repo>> {\n    None\n}`);
  cargo("cacat diterima compiler", true);
  arch("cacat ditolak", false, error("e", wiring));
});

for (const [name, text] of [
  ["pub fn mengembalikan trait object", `pub fn bocor() -> Box<dyn ${port}> {\n    Box::new(Jadwal)\n}`],
  ["pub fn mengembalikan impl Trait", `pub fn bocor() -> impl ${port} {\n    Jadwal\n}`],
  ["field pub", `pub struct Wadah {\n    pub repo: Box<dyn ${port}>,\n}`],
]) {
  fixture(`02-I adapter mengeluarkan port: ${name}`, (tools) => {
    wire(tools);
    tools.append(persistence, text);
    tools.cargo("cacat diterima compiler", true);
    tools.arch("cacat ditolak", false, error("e", persistence));
  });
}
