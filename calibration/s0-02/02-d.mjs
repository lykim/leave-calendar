// 02-D: flow mengakses repository privat. Jalankan: node calibration/s0-02/02-d.mjs
import { fixture } from "./lib.mjs";

const dep = 'leave_management = { path = "../leave_management" }';
const use = (line) => `#[allow(unused_imports)]\n${line}`;

fixture("02-D flow mengakses repository privat", ({ append, addDep, arch, cargo }) => {
  addDep("core/flows/Cargo.toml", dep);
  append("core/flows/src/lib.rs", use("use leave_management::application as _;"));
  arch("kontrol: akses application sah", true, "lulus");
  cargo("kontrol: akses application sah", true);

  append("core/flows/src/lib.rs", use("use leave_management::outport::LeaveScheduleRepository;"));
  arch(
    "cacat ditolak",
    false,
    /\[d\] core\/flows\/src\/lib\.rs:\d+/,
    "`leave_management::outport::LeaveScheduleRepository`",
  );
  // outport publik bagi adapter, jadi compiler menerima akses ini; penolakan adalah tugas arch-check.
  cargo("cacat diterima compiler", true);
});

// Bentuk yang diterima compiler tetapi melewati batas application.
for (const [name, line] of [
  ["kontrak dalam use bergrup", "use leave_management::{application as _, contracts as _};"],
  ["alias crate", "use leave_management as lm;"],
  ["lintasan lengkap tanpa use", "pub fn bocor() { let _ = ::core::any::type_name::<leave_management::contracts::Tidak>; }"],
  ["glob", "use leave_management::*;"],
]) {
  fixture(`02-D varian: ${name}`, ({ append, addDep, arch }) => {
    addDep("core/flows/Cargo.toml", dep);
    append("core/flows/src/lib.rs", use(line));
    arch("cacat ditolak", false, /\[c\] core\/flows\/src\/lib\.rs:\d+/);
  });
}

// Jalur memutar: application mengekspor ulang port sehingga flows memakainya "secara sah".
fixture("02-D varian: application membocorkan outport", ({ append, arch }) => {
  append("core/leave_management/src/application.rs", "pub use crate::outport::LeaveScheduleRepository;");
  arch("cacat ditolak", false, /\[e\] core\/leave_management\/src\/application\.rs:\d+/);
});
