// 02-B: core mengimpor adapter (dan framework). Jalankan: node calibration/s0-02/02-b.mjs
import { fixture } from "./lib.mjs";

fixture("02-B core mengimpor adapter", ({ append, addDep, arch, cargo }) => {
  addDep("core/leave_calendar/Cargo.toml", 'adapters-persistence = { path = "../../adapters/persistence" }');
  append("core/leave_calendar/src/application.rs", "#[allow(unused_imports)]\nuse adapters_persistence as _;");
  // Compiler menerima impor ini, jadi penolakan sepenuhnya tugas arch-check.
  cargo("cacat diterima compiler", true);
  arch(
    "cacat ditolak",
    false,
    /\[a\] core\/leave_calendar\/Cargo\.toml:\d+/,
    "adapters-persistence",
    /core\/leave_calendar\/src\/application\.rs:\d+/,
  );
});

fixture("02-B varian: core bergantung pada framework", ({ addDep, arch }) => {
  addDep("core/leave_management/Cargo.toml", 'sqlx = "0.8"');
  arch("cacat ditolak", false, /\[a\] core\/leave_management\/Cargo\.toml:\d+/, "`sqlx`");
});
