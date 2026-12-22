// Pembantu fixture kalibrasi S0-02. Cacat hanya diterapkan ke salinan backend di direktori sementara.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const backend = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "backend");

// Sidik jari seluruh sumber produksi, untuk membuktikan fixture tidak menyentuhnya.
function fingerprint(dir, hash = createHash("sha256")) {
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(dir, entry.name);
    if (entry.name === "target") continue;
    if (entry.isDirectory()) fingerprint(path, hash);
    else hash.update(relative(backend, path)).update(readFileSync(path));
  }
  return hash;
}

function run(command, args, cwd, env) {
  const result = spawnSync(command, args, { cwd, env: { ...process.env, ...env }, encoding: "utf8" });
  if (result.error) throw result.error;
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function expect(label, result, succeed, markers) {
  const missing = markers.filter((m) => !(m instanceof RegExp ? m.test(result.output) : result.output.includes(m)));
  console.log(`--- ${label} (keluar ${result.status})`);
  console.log(result.output.trimEnd());
  if ((result.status === 0) !== succeed || missing.length) {
    throw new Error(`${label}: hasil tidak sesuai, keluar ${result.status}, penanda hilang: ${missing.join(" | ")}`);
  }
}

/** Jalankan satu cacat pada salinan bersih. `scenario` menerima alat: append, replace, addDep, arch, cargo. */
export function fixture(title, scenario) {
  const before = fingerprint(backend).digest("hex");
  const temp = mkdtempSync(join(tmpdir(), "s0-02-"));
  console.log(`\n=== ${title}`);
  try {
    const copy = join(temp, "backend");
    cpSync(backend, copy, { recursive: true, filter: (src) => basename(src) !== "target" });
    const tools = {
      append: (file, text) => appendFileSync(join(copy, file), `${text}\n`),
      replace(file, from, to) {
        const path = join(copy, file);
        const text = readFileSync(path, "utf8");
        if (!text.includes(from)) throw new Error(`${file}: teks "${from}" tidak ditemukan`);
        writeFileSync(path, text.replace(from, to));
      },
      addDep(file, line, table = "dependencies") {
        const path = join(copy, file);
        const manifest = readFileSync(path, "utf8");
        const header = `[${table}]\n`;
        writeFileSync(
          path,
          manifest.includes(header) ? manifest.replace(header, `${header}${line}\n`) : `${manifest}\n${header}${line}\n`,
        );
      },
      arch: (label, succeed, ...markers) =>
        expect(`arch-check: ${label}`, run("node", [join(copy, "scripts", "arch-check.mjs")], copy), succeed, markers),
      cargo: (label, succeed, ...markers) =>
        expect(
          `cargo build: ${label}`,
          run("cargo", ["build", "--workspace", "--offline", "--quiet"], copy, { CARGO_TARGET_DIR: join(temp, "target") }),
          succeed,
          markers,
        ),
    };
    tools.arch("salinan bersih sebelum cacat", true, "lulus");
    tools.cargo("salinan bersih sebelum cacat", true);
    scenario(tools);
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  if (fingerprint(backend).digest("hex") !== before) throw new Error(`${title}: kode produksi berubah`);
  console.log(`LULUS: ${title}; kode produksi tidak berubah (sha256 ${before.slice(0, 12)})`);
}
