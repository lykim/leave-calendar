// 02-C: dua modul saling membaca kontrak. Jalankan: node calibration/s0-02/02-c.mjs
import { fixture } from "./lib.mjs";

const read = (module) => `#[allow(unused_imports)]\nuse ${module}::contracts as _;`;

function mutualRead({ append, addDep }, secondTable) {
  addDep("core/work_rotation/Cargo.toml", 'rotation_ledger = { path = "../rotation_ledger" }');
  append("core/work_rotation/src/application.rs", read("rotation_ledger"));
  addDep("core/rotation_ledger/Cargo.toml", 'work_rotation = { path = "../work_rotation" }', secondTable);
}

const cyclePath = /siklus antar-crate core: (work_rotation -> rotation_ledger -> work_rotation|rotation_ledger -> work_rotation -> rotation_ledger)/;

fixture("02-C dua modul saling membaca kontrak", (tools) => {
  mutualRead(tools, "dependencies");
  tools.append("core/rotation_ledger/src/application.rs", read("work_rotation"));
  tools.arch("cacat ditolak", false, "[b]", cyclePath);
  tools.cargo("cargo juga menolak", false, "cyclic package dependency");
});

fixture("02-C varian: siklus lewat dev-dependency", (tools) => {
  mutualRead(tools, "dev-dependencies");
  // Cargo mengizinkan siklus dev-dependency, jadi hanya arch-check yang menolaknya.
  tools.cargo("cacat diterima compiler", true);
  tools.arch("cacat ditolak", false, "[b]", cyclePath);
});
