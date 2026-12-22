// 02-G: port diekspor ulang lewat adapter lalu dipakai HTTP. Jalankan: node calibration/s0-02/02-g.mjs
import { fixture } from "./lib.mjs";

const port = "leave_management::outport::LeaveScheduleRepository";
const domain = 'leave_management = { path = "../../core/leave_management" }';
const viaPersistence = 'adapters-persistence = { path = "../persistence" }';
const http = "adapters/http/src/lib.rs";
const persistence = "adapters/persistence/src/lib.rs";
const persistenceError = /\[e\] adapters\/persistence\/src\/lib\.rs:\d+/;
const httpError = /\[d\] adapters\/http\/src\/lib\.rs:\d+/;

function setup({ append, addDep, arch, cargo }) {
  addDep("adapters/persistence/Cargo.toml", domain);
  addDep("adapters/http/Cargo.toml", viaPersistence);
  append(persistence, `pub struct Jadwal;\nimpl ${port} for Jadwal {}`);
  append(http, "pub fn sah(_: adapters_persistence::Jadwal) {}");
  arch("kontrol: http memakai tipe konkret adapter", true, "lulus");
  cargo("kontrol: http memakai tipe konkret adapter", true);
}

for (const [name, reexport, use] of [
  ["pub use", `pub use ${port};`, "use adapters_persistence::LeaveScheduleRepository as R;\npub fn h(_: &dyn R) {}"],
  ["pub use berganti nama", `pub use ${port} as Repo;`, "pub fn h(_: &dyn adapters_persistence::Repo) {}"],
  ["glob", "pub use leave_management::outport::*;", "pub fn h(_: &dyn adapters_persistence::LeaveScheduleRepository) {}"],
  ["pub type", `pub type Repo = dyn ${port};`, "pub fn h(_: &adapters_persistence::Repo) {}"],
  [
    "use lalu pub type",
    `use ${port};\npub type Repo = dyn LeaveScheduleRepository;`,
    "pub fn h(_: &adapters_persistence::Repo) {}",
  ],
  ["modul utuh", "pub use leave_management as lm;", "pub fn h(_: &dyn adapters_persistence::lm::outport::LeaveScheduleRepository) {}"],
]) {
  fixture(`02-G re-export via persistence: ${name}`, (tools) => {
    setup(tools);
    tools.append(persistence, reexport);
    tools.append(http, use);
    tools.cargo("cacat diterima compiler", true);
    tools.arch("cacat ditolak", false, persistenceError, httpError);
  });
}

fixture("02-G re-export dua tingkat: persistence lalu messaging", (tools) => {
  setup(tools);
  tools.append(persistence, `pub use ${port};`);
  tools.addDep("adapters/messaging/Cargo.toml", viaPersistence);
  tools.append("adapters/messaging/src/lib.rs", "pub use adapters_persistence::LeaveScheduleRepository as Lanjutan;");
  tools.addDep("adapters/http/Cargo.toml", 'adapters-messaging = { path = "../messaging" }');
  tools.append(http, "pub fn h(_: &dyn adapters_messaging::Lanjutan) {}");
  tools.cargo("cacat diterima compiler", true);
  tools.arch("cacat ditolak", false, persistenceError, /\[e\] adapters\/messaging\/src\/lib\.rs:\d+/, httpError);
});

fixture("02-G pub(crate) use di adapter", (tools) => {
  setup(tools);
  tools.append(persistence, `#[allow(unused_imports)]\npub(crate) use ${port};`);
  tools.arch("cacat ditolak", false, persistenceError);
});

// Penulisan lintasan yang sah bagi compiler tetapi berbeda bentuk.
for (const [name, path] of [
  ["dyn:: tanpa spasi", `&dyn::${port}`],
  ["r#ident", "&dyn leave_management::r#outport::LeaveScheduleRepository"],
  ["spasi di sekitar ::", "&dyn leave_management :: outport :: LeaveScheduleRepository"],
  ["leading ::", `&dyn ::${port}`],
]) {
  fixture(`02-G normalisasi: ${name}`, ({ append, addDep, arch, cargo }) => {
    addDep("adapters/http/Cargo.toml", domain);
    append(http, `pub fn h(_: ${path}) {}`);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, httpError);
  });
}
