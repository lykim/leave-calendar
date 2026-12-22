// Smoke S0-07 (`npm run smoke`): 07-D, kontrol TLS, 07-A..C dan 07-S.
// Exit 0 hanya bila semua ID wajib benar-benar dijalankan dan lulus; 1 kasus gagal; 2 lingkungan.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { run07d } from "./check-07d.mjs";
import { CaseFailure, browserEndpoint, compose, composeFiles, expectUntrusted, settledVisit, trustCaddyCa } from "./tls.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const e2e = join(root, "e2e");
const out = resolve(process.env.CALENDAR_SMOKE_OUT || join(root, "calibration/s0-07/bukti"));
// Nama tetap agar `down -v` di awal run membersihkan sisa run sebelumnya: satu smoke per mesin.
const PROJECT = "calendar-s0-07";
const LOCK_PORT = 47007;
const ARTIFACTS = ["ringkasan.json", "layar", "video", "respons.json", "respons.jsonl", "07d.txt", "dist-manifest.txt", "log"];
const URLS = ["https://calendar.test/", "https://calendar-prod.test/"];

const sessionCases = [
  "sesi sah", "tanpa cookie", "token tak dikenal", "idle lewat 30 menit", "absolut lewat 12 jam",
  "anggota nonaktif", "sesi dicabut", "dua cookie", "hanya Bearer", "cookie bersama Authorization",
  "month salah", "jadwal dibatalkan dan milik orang lain",
];
// Daftar wajib ditulis terpisah dari spesifikasi: tes yang hilang harus terbaca sebagai gagal.
const REQUIRED = [
  "07-A/B demo", "07-A", "07-B", "07-C muat ulang", "07-C tanpa muat ulang",
  ...["uji", "produksi"].flatMap((target) => sessionCases.map((name) => `07-S ${target}: ${name}`)),
];

function run(command, options) {
  const result = spawnSync(command, { shell: true, stdio: "inherit", ...options });
  if (result.status !== 0) throw new Error(`perintah gagal: ${command}`);
}

const output = (command) => spawnSync(command, { shell: true, cwd: root, encoding: "utf8" }).stdout.trim();

/** Kunci port loopback: lepas sendiri bila proses mati; menutup celah sebelum container ada. */
async function acquireLock() {
  const server = createServer();
  await new Promise((done, fail) => server.once("error", fail).listen(LOCK_PORT, "127.0.0.1", done)).catch(() => {
    throw new Error(`smoke lain sedang berjalan (port ${LOCK_PORT} terpakai)`);
  });
  server.unref();
  if (compose(PROJECT, ["ps", "-q"]).stdout.trim()) {
    throw new Error(`proyek compose ${PROJECT} sedang berjalan; hentikan dengan \`docker compose -p ${PROJECT} down -v\``);
  }
}

function distManifest() {
  const dist = join(root, "frontend/dist");
  return readdirSync(dist, { recursive: true })
    .map((name) => join(dist, name))
    .filter((path) => statSync(path).isFile())
    .sort()
    .map((path) => {
      const sha = createHash("sha256").update(readFileSync(path)).digest("hex");
      return `${sha}  ${statSync(path).mtimeMs}  ${relative(dist, path).replaceAll("\\", "/")}`;
    })
    .join("\n");
}

function outcomes(report) {
  const found = new Map();
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      found.set(spec.title, spec.tests.flatMap((t) => t.results.map((r) => r.status)));
    }
    (suite.suites ?? []).forEach(walk);
  };
  report.suites.forEach(walk);
  return Object.fromEntries(
    [...new Set([...REQUIRED, ...found.keys()])].map((id) => {
      const statuses = found.get(id) ?? [];
      return [id, statuses.length === 1 && statuses[0] === "passed"];
    }),
  );
}

function collectLogs() {
  mkdirSync(join(out, "log"), { recursive: true });
  for (const service of ["api", "api-prod", "caddy", "postgres", "browser"]) {
    const logs = compose(PROJECT, ["logs", "--no-color", service], { allowFailure: true });
    writeFileSync(join(out, "log", `${service}.log`), `${logs.stdout ?? ""}${logs.stderr ?? ""}`);
  }
}

/** Token dan digestnya tidak boleh ada di artefak mana pun; berkas yang memuatnya dihapus. */
function scanForSecrets(secretsFile) {
  let tokens = [];
  try {
    tokens = readFileSync(secretsFile, "utf8").split("\n").filter(Boolean);
  } catch {
    return [];
  }
  const needles = tokens.flatMap((token) => [token, createHash("sha256").update(token).digest("hex")]);
  return readdirSync(out, { recursive: true })
    .map((name) => join(out, name))
    .filter((path) => statSync(path).isFile())
    .filter((path) => {
      const content = readFileSync(path);
      const leaked = needles.some((needle) => content.includes(needle));
      if (leaked) rmSync(path);
      return leaked;
    });
}

function finalizeResponses() {
  try {
    const lines = readFileSync(join(out, "respons.jsonl"), "utf8").split("\n").filter(Boolean);
    writeFileSync(join(out, "respons.json"), JSON.stringify(lines.map((line) => JSON.parse(line)), null, 2));
    rmSync(join(out, "respons.jsonl"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
}

async function smoke(results, scratch) {
  const note = join(out, "07d.txt");
  Object.assign(
    results,
    await run07d((line) => {
      console.log(line);
      appendFileSync(note, `${line}\n`);
    }),
  );

  run("npm ci && npm run build", { cwd: join(root, "frontend") });
  const before = distManifest();

  compose(PROJECT, ["down", "-v", "--remove-orphans"]);
  const build = spawnSync("docker", ["compose", ...composeFiles, "-p", PROJECT, "build"], { cwd: e2e, stdio: "inherit" });
  if (build.status !== 0) throw new Error("docker compose build gagal");
  compose(PROJECT, ["up", "-d", "--wait", "postgres", "api", "api-prod", "caddy", "browser"]);

  // Biner produksi Linux yang benar-benar dilayankan juga bebas sentinel fixture.
  const served = join(scratch, "launcher-api");
  compose(PROJECT, ["cp", "api-prod:/usr/local/bin/launcher-api", served]);
  results["D1 image"] = !readFileSync(served).includes("CALENDAR-FIXTURE-SENTINEL-7c1e4b");

  const endpoint = browserEndpoint(PROJECT);
  for (const url of URLS) await expectUntrusted(endpoint, url);
  console.log("TLS: kontrol negatif lulus (ERR_CERT_AUTHORITY_INVALID sebelum CA diimpor)");
  trustCaddyCa(PROJECT);
  for (const url of URLS) await settledVisit(endpoint, url);
  results["TLS"] = true;

  const report = join(scratch, "report.json");
  spawnSync(process.execPath, [join(e2e, "node_modules/@playwright/test/cli.js"), "test"], {
    cwd: e2e,
    stdio: "inherit",
    env: {
      ...process.env,
      CALENDAR_SMOKE_PROJECT: PROJECT,
      CALENDAR_SMOKE_OUT_DIR: out,
      CALENDAR_SMOKE_WS: endpoint,
      CALENDAR_SMOKE_SECRETS: join(scratch, "secrets"),
      CALENDAR_SMOKE_REPORT: report,
      CALENDAR_SMOKE_RESULTS: join(scratch, "results"),
    },
  });
  Object.assign(results, outcomes(JSON.parse(readFileSync(report, "utf8"))));

  const after = distManifest();
  writeFileSync(join(out, "dist-manifest.txt"), `# sebelum\n${before}\n# sesudah\n${after}\n`);
  results["07-B dist tidak dibangun ulang"] = before === after;
}

async function main() {
  await acquireLock();
  mkdirSync(out, { recursive: true });
  for (const name of ARTIFACTS) rmSync(join(out, name), { recursive: true, force: true });
  const scratch = mkdtempSync(join(tmpdir(), "calendar-smoke-"));
  const results = {};
  let failure;
  try {
    await smoke(results, scratch);
  } catch (error) {
    failure = error;
    console.error(error.message);
  }
  try {
    collectLogs();
    finalizeResponses();
    const leaked = scanForSecrets(join(scratch, "secrets"));
    results["artefak tanpa token"] = leaked.length === 0;
    const failed = Object.keys(results).filter((id) => !results[id]);
    const code = failure ? (failure instanceof CaseFailure ? 1 : 2) : failed.length ? 1 : 0;
    const summary = {
      revisi: output("git rev-parse HEAD"),
      kotor: output("git status --porcelain") !== "",
      alat: { node: process.version, cargo: output("cargo --version"), docker: output("docker --version") },
      exit: code,
      hasil: results,
      galat: failure?.message,
    };
    writeFileSync(join(out, "ringkasan.json"), `${JSON.stringify(summary, null, 2)}\n`);
    console.log(failed.length ? `GAGAL: ${failed.join("; ")}` : `${Object.keys(results).length} hasil, semua lulus`);
    console.log(`artefak: ${out} (exit ${code})`);
    process.exitCode = code;
  } finally {
    if (process.env.CALENDAR_SMOKE_KEEP !== "1") {
      compose(PROJECT, ["down", "-v", "--remove-orphans"], { allowFailure: true });
    }
    rmSync(scratch, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 2;
});
