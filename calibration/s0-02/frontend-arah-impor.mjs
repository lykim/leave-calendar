// Arah impor frontend: dependency-cruiser menolak impor terbalik pada salinan sementara.
// Jalankan setelah `npm ci` di frontend/: node calibration/s0-02/frontend-arah-impor.mjs
import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, mkdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const frontend = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "frontend");
const depcruise = join(frontend, "node_modules", "dependency-cruiser", "bin", "dependency-cruiser.mjs");

function cruise(files) {
  const copy = mkdtempSync(join(tmpdir(), "s0-02-fe-"));
  try {
    for (const name of ["src", ".dependency-cruiser.cjs", "tsconfig.json"]) {
      cpSync(join(frontend, name), join(copy, name), { recursive: true });
    }
    // Tautan agar impor paket (react) ter-resolve; dilepas sebelum salinan dihapus.
    symlinkSync(join(frontend, "node_modules"), join(copy, "node_modules"), "junction");
    for (const [file, text] of Object.entries(files)) {
      mkdirSync(dirname(join(copy, file)), { recursive: true });
      writeFileSync(join(copy, file), text);
    }
    const result = spawnSync(process.execPath, [depcruise, "src"], { cwd: copy, encoding: "utf8" });
    return { status: result.status, output: `${result.stdout}${result.stderr}`.trim() };
  } finally {
    unlinkSync(join(copy, "node_modules"));
    rmSync(copy, { recursive: true, force: true });
  }
}

const probe = 'import "../calendar/CalendarPage";\n';
const cases = [
  ["kontrol: kode bersih", {}, null],
  ["ui mengimpor fitur", { "src/ui/bocor.ts": probe }, "ui-hanya-ui"],
  ["api mengimpor fitur", { "src/api/bocor.ts": probe }, "api-hanya-api"],
  ["api mengimpor ui", { "src/api/bocor.ts": 'import "../ui/Page";\n' }, "api-hanya-api"],
];

let failed = false;
for (const [title, files, rule] of cases) {
  const { status, output } = cruise(files);
  const ok = rule ? status !== 0 && output.includes(rule) && output.includes("bocor.ts") : status === 0;
  console.log(`=== ${title} (keluar ${status})\n${output}\n${ok ? "LULUS" : "GAGAL"}: ${title}`);
  failed ||= !ok;
}
process.exit(failed ? 1 : 0);
