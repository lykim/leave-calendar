// 07-D: launcher produksi tanpa feature `test-fixture`, tanpa kode fixture, dan menolak variabel fixture.
// `npm run smoke:07d`. Hanya cargo dan Node. Exit: 0 lulus, 1 gagal, 2 lingkungan.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";

const backend = fileURLToPath(new URL("../backend/", import.meta.url));
// Literal yang sama dengan `SENTINEL` di adapters/persistence/src/fixture.rs.
const SENTINEL = "CALENDAR-FIXTURE-SENTINEL-7c1e4b";
const PRODUCTION = ["launcher-api", "launcher-worker"];
const GUARD_EXIT = 78;

class EnvironmentError extends Error {}

function cargo(dir, args, targetDir) {
  const env = { ...process.env };
  if (targetDir) env.CARGO_TARGET_DIR = targetDir;
  return spawnSync("cargo", args, { cwd: dir, env, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

/** D1 dan D2 untuk satu launcher: bersih atau terkontaminasi. Cargo gagal = error, bukan hasil. */
export function inspect(dir, launcher, targetDir) {
  const build = cargo(dir, ["build", "-p", launcher, "--locked", "--message-format=json"], targetDir);
  if (build.status !== 0) throw new EnvironmentError(`cargo build -p ${launcher} gagal:\n${build.stderr}`);
  const artifacts = build.stdout
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line))
    .filter((message) => message.reason === "compiler-artifact");
  const binary = artifacts.find((a) => a.target.name === launcher && a.executable)?.executable;
  if (!binary) throw new EnvironmentError(`biner ${launcher} tidak dilaporkan cargo`);
  const built = artifacts.filter((a) => a.features.includes("test-fixture")).map((a) => a.target.name);

  const tree = cargo(dir, ["tree", "-p", launcher, "-e", "features", "--locked"], targetDir);
  if (tree.status !== 0) throw new EnvironmentError(`cargo tree -p ${launcher} gagal:\n${tree.stderr}`);
  const inTree = tree.stdout.includes('feature "test-fixture"');

  return { binary, built, inTree, sentinel: readFileSync(binary).includes(SENTINEL) };
}

const contaminated = (r) => r.built.length > 0 || r.inTree;
const describe = (name, r) =>
  `${name}: fitur artefak=[${r.built.join(",")}] cargo-tree=${r.inTree ? "memuat" : "tidak memuat"} ` +
  `sentinel=${r.sentinel ? "ada" : "tidak ada"}`;

function mutate(file, from, to) {
  const text = readFileSync(file, "utf8");
  if (!text.includes(from)) throw new EnvironmentError(`mutasi D4 basi: \`${from}\` tidak ada di ${file}`);
  writeFileSync(file, text.replace(from, to));
}

/** D4: salinan utuh harus bersih; setiap cacat harus terbaca terkontaminasi (bukan sekadar cargo gagal). */
function negativeCases(log) {
  const targetDir = join(backend, "target", "smoke-d4");
  const cases = [
    { name: "salinan utuh", expected: false, apply() {} },
    {
      name: "launcher-api mengaktifkan feature",
      expected: true,
      apply: (dir) =>
        mutate(
          join(dir, "launchers/api/Cargo.toml"),
          'adapters-persistence = { path = "../../adapters/persistence" }',
          'adapters-persistence = { path = "../../adapters/persistence", features = ["test-fixture"] }',
        ),
    },
    {
      name: "feature menjadi default di persistence",
      expected: true,
      apply: (dir) =>
        mutate(join(dir, "adapters/persistence/Cargo.toml"), "[features]", '[features]\ndefault = ["test-fixture"]'),
    },
  ];
  let ok = true;
  for (const { name, expected, apply } of cases) {
    const dir = mkdtempSync(join(tmpdir(), "calendar-07d-"));
    try {
      cpSync(backend, dir, { recursive: true, filter: (path) => !["target", "calibration"].includes(basename(path)) });
      apply(dir);
      const result = inspect(dir, "launcher-api", targetDir);
      log(describe(`  ${name}`, result));
      ok &&= contaminated(result) === expected;
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }
  return ok;
}

/** Jalankan biner dengan DATABASE_URL ke listener milik kita; hitung koneksi sesudah proses selesai. */
async function launch(binary, fixtureVariable) {
  let connections = 0;
  const server = createServer((socket) => {
    connections++;
    socket.destroy();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const env = {
    ...process.env,
    DATABASE_URL: `postgres://postgres@127.0.0.1:${server.address().port}/calendar_smoke`,
    CALENDAR_LISTEN: "127.0.0.1:0",
  };
  delete env.CALENDAR_TEST_FIXTURE;
  if (fixtureVariable !== undefined) env.CALENDAR_TEST_FIXTURE = fixtureVariable;

  const child = spawn(binary, [], { env });
  let stderr = "";
  child.stderr.on("data", (chunk) => (stderr += chunk));
  const timer = setTimeout(() => child.kill(), 20_000);
  const code = await new Promise((resolve, reject) => child.on("error", reject).on("close", resolve));
  clearTimeout(timer);
  await sleep(200);
  server.close();
  return { code, stderr: stderr.trim(), connections };
}

/** Mengembalikan hasil per ID. Lemparan = lingkungan tidak bisa diperiksa. */
export async function run07d(log = console.log) {
  const results = {};

  const production = Object.fromEntries(PRODUCTION.map((name) => [name, inspect(backend, name)]));
  for (const [name, r] of Object.entries(production)) log(describe(`D1/D2 ${name}`, r));
  results.D1 = Object.values(production).every((r) => r.built.length === 0 && !r.sentinel);
  results.D2 = Object.values(production).every((r) => !r.inTree);

  const fixture = inspect(backend, "launcher-api-test");
  log(describe("D3 launcher-api-test (kontrol positif)", fixture));
  const migrations = join(backend, "adapters/persistence/migrations");
  const dataStatements = readdirSync(migrations).filter((file) =>
    /\b(insert|copy)\b/i.test(readFileSync(join(migrations, file), "utf8").replace(/--.*$/gm, "")),
  );
  log(`D3 migrasi berisi data: [${dataStatements.join(",")}]`);
  results.D3 = fixture.built.length > 0 && fixture.inTree && fixture.sentinel && dataStatements.length === 0;

  log("D4 uji negatif pada salinan backend:");
  results.D4 = negativeCases(log);

  const binary = production["launcher-api"].binary;
  results.D5 = true;
  for (const value of ["1", ""]) {
    const r = await launch(binary, value);
    log(`D5 CALENDAR_TEST_FIXTURE="${value}": exit=${r.code} koneksi=${r.connections} stderr=${r.stderr}`);
    results.D5 &&= r.code === GUARD_EXIT && r.connections === 0 && r.stderr.includes("CALENDAR_TEST_FIXTURE");
  }
  const control = await launch(binary);
  log(`D6 tanpa variabel: exit=${control.code} koneksi=${control.connections}`);
  results.D6 = control.connections > 0;

  for (const [id, ok] of Object.entries(results)) log(`${id} ${ok ? "LULUS" : "GAGAL"}`);
  return results;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  run07d().then(
    (results) => (process.exitCode = Object.values(results).every(Boolean) ? 0 : 1),
    (error) => {
      console.error(error.message);
      process.exitCode = 2;
    },
  );
}
