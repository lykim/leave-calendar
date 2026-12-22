// 02-E: handler HTTP memanggil repository/outport langsung. Jalankan: node calibration/s0-02/02-e.mjs
import { fixture } from "./lib.mjs";

const dep = 'leave_management = { path = "../../core/leave_management" }';
const port = "leave_management::outport::LeaveScheduleRepository";

for (const [name, handler] of [
  ["use outport", `use ${port};\npub fn handler(_: &dyn LeaveScheduleRepository) {}`],
  ["lintasan penuh tanpa use", `pub fn handler(_: &dyn ::${port}) {}`],
]) {
  fixture(`02-E handler http memanggil repository: ${name}`, ({ append, addDep, arch, cargo }) => {
    addDep("adapters/http/Cargo.toml", dep);
    append(
      "adapters/http/src/lib.rs",
      "#[allow(unused_imports)]\nuse leave_management::{application as _, contracts as _};",
    );
    arch("kontrol: http memakai application dan contracts", true, "lulus");
    addDep("adapters/persistence/Cargo.toml", dep);
    append("adapters/persistence/src/lib.rs", `pub struct Jadwal;\nimpl ${port} for Jadwal {}`);
    arch("kontrol: persistence mengimplementasikan port", true, "lulus");
    cargo("kontrol: persistence mengimplementasikan port", true);

    append("adapters/http/src/lib.rs", handler);
    cargo("cacat diterima compiler", true);
    arch("cacat ditolak", false, /\[d\] adapters\/http\/src\/lib\.rs:\d+/, `\`${port.split("::", 2).join("::")}`);
  });
}
