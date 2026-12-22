// Jalankan smoke dengan biner terinstrumentasi, lalu ekspor profil per launcher ke reports/profil-smoke/.
// Terpisah dari smoke penerimaan, yang tetap menguji biner tanpa instrumentasi.
// Exit: 0 profil terkumpul, 1 gagal, 2 prasyarat.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { hashPohon } from "./lib/bukti.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";

const repo = fileURLToPath(REPO);
const keluaran = join(repo, "reports", "profil-smoke");
const ALAT = "calendar-cov-alat";
const PROFIL = { produksi: "launcher-api", fixture: "launcher-api-test" };
const volume = (nama) => `calendar-cov-${nama}`;
const docker = (args, opsi) => jalan("docker", args, { cwd: repo, ...opsi });

function buangVolume() {
  for (const nama of Object.keys(PROFIL)) docker(["volume", "rm", "-f", volume(nama)], { diam: true });
}

function kumpulkan() {
  rmSync(keluaran, { recursive: true, force: true });
  mkdirSync(keluaran, { recursive: true });
  const meta = {
    revisi: jalan("git", ["rev-parse", "HEAD"], { cwd: repo, diam: true }).stdout.trim(),
    hashPohon: hashPohon(join(repo, "backend")),
  };
  buangVolume();
  for (const nama of Object.keys(PROFIL)) docker(["volume", "create", volume(nama)], { diam: true });
  process.env.CALENDAR_SMOKE_COMPOSE_OVERRIDE = join(repo, "ci", "instrumentasi", "compose.yml");
  process.env.CALENDAR_SMOKE_OUT = join(repo, "reports", "smoke-instrumentasi");
  for (const args of [["ci"], ["run", "smoke"]]) {
    const r = jalan("npm", args, { cwd: join(repo, "e2e"), bolehGagal: true });
    process.stdout.write(r.stdout ?? "");
    if (r.status !== 0) return r.status === 2 ? 2 : 1;
  }
  docker(["build", "-q", "--target", "alat", "-t", ALAT, "-f", "e2e/launchers-instrumentasi.Dockerfile", "backend"]);
  for (const [nama, biner] of Object.entries(PROFIL)) {
    const skrip =
      'set -e; B=$(dirname $(rustc --print target-libdir))/bin; ' +
      '$B/llvm-profdata merge -sparse /cov/*.profraw -o /tmp/p.profdata; ' +
      `$B/llvm-cov export -instr-profile=/tmp/p.profdata /out/${biner} -ignore-filename-regex='(/usr/local/cargo|/rustc/)'`;
    const cov = JSON.parse(docker(["run", "--rm", "-v", `${volume(nama)}:/cov:ro`, ALAT, "bash", "-c", skrip], { diam: true }).stdout);
    const jalanSungguhan = cov.data[0].functions.some((f) => f.filenames[0].startsWith("/src/") && f.count > 0);
    if (!jalanSungguhan) throw new Error(`profil ${nama} kosong: tak satu fungsi pun tercatat jalan`);
    writeFileSync(join(keluaran, `${nama}.json`), JSON.stringify({ ...meta, biner, awalan: "/src/", data: cov.data }));
    console.log(`profil ${nama} (${biner}): ${cov.data[0].functions.length} rekaman`);
  }
  return 0;
}

let kode = 1;
try {
  kode = kumpulkan();
} catch (e) {
  console.error(e.message);
} finally {
  buangVolume();
}
process.exit(kode);
