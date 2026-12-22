// 02-J: `<modul>::wiring` dipakai selain oleh launchers. Jalankan: node calibration/s0-02/02-j.mjs
import { fixture } from "./lib.mjs";

const flows = "core/flows/src/lib.rs";
const call = "pub fn bocor() {\n    leave_management::wiring::baru();\n}";
const error = (rule, file) => new RegExp(`\\[${rule}\\] ${file}:\\d+`);

for (const [name, crate, path, text] of [
  ["flows", "core/flows", "../leave_management", call],
  ["flows lewat alias crate", "core/flows", "../leave_management", "use leave_management as lm;\npub fn bocor() {\n    lm::wiring::baru();\n}"],
  ["adapters/http", "adapters/http", "../../core/leave_management", call],
  ["modul core lain", "core/leave_calendar", "../leave_management", call],
  ["persistence", "adapters/persistence", "../../core/leave_management", call],
  ["persistence lewat glob", "adapters/persistence", "../../core/leave_management", "use leave_management::*;\npub fn bocor() {\n    wiring::baru();\n}"],
]) {
  fixture(`02-J ${name} memanggil wiring`, ({ append, addDep, arch, cargo }) => {
    const source = crate === "core/leave_calendar" ? `${crate}/src/application.rs` : `${crate}/src/lib.rs`;
    addDep(`${crate}/Cargo.toml`, `leave_management = { path = "${path}" }`);
    append("core/leave_management/src/wiring.rs", "pub fn baru() {}");
    arch("kontrol: wiring belum dipakai", true, "lulus");
    append(source, text);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, error("d", source));
  });
}

fixture("02-J application mengekspor ulang wiring", ({ append, arch }) => {
  append("core/leave_management/src/wiring.rs", "pub fn baru() {}");
  append("core/leave_management/src/application.rs", "pub use crate::wiring::baru;");
  arch("cacat ditolak", false, error("e", "core/leave_management/src/application.rs"));
});
