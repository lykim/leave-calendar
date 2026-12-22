// Ulang evaluasi Lunox (ADR-011-D) pada salinan sementara paket kalibrasi; keluaran mentah ke keluaran/.
// Butuh `lunox` di PATH (sumber commit 4644628), cargo-mutants dan cargo-llvm-cov.
// Pemakaian: node calibration/s0-05/lunox/jalankan.mjs
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { jalan, REPO } from "../../../ci/lib/jalan.mjs";

const paket = join(fileURLToPath(REPO), "calibration", "s0-05", "rust");
const keluaran = fileURLToPath(new URL("keluaran/", import.meta.url));
const salinan = mkdtempSync(join(tmpdir(), "lunox-"));
const crate = join(salinan, "core", "kalibrasi");

// Lunox hanya mengukur Crate Layer `core`, jadi paket disalin ke core/kalibrasi.
function siapkan() {
  mkdirSync(join(crate, "tests"), { recursive: true });
  cpSync(join(paket, "src"), join(crate, "src"), { recursive: true });
  for (const t of ["lemah.rs", "sebagian.rs"]) cpSync(join(paket, "tests", t), join(crate, "tests", t));
  const manifes = readFileSync(join(paket, "Cargo.toml"), "utf8").replace(/^# Workspace sendiri.*\n|^\[workspace\]\n/gm, "");
  writeFileSync(join(crate, "Cargo.toml"), manifes);
  writeFileSync(join(salinan, "Cargo.toml"), '[workspace]\nresolver = "3"\nmembers = ["core/kalibrasi"]\n');
  cpSync(join(paket, "rust-toolchain.toml"), join(salinan, "rust-toolchain.toml"));
}

const tes = ["--test", "sebagian", "--test", "lemah"];
function ukur() {
  // Exit 2 = ada mutant lolos; itu memang diharapkan.
  jalan("cargo", ["mutants", "--colors", "never", "--output", "target", "--", ...tes], { cwd: salinan, bolehGagal: true, diam: true });
  jalan("cargo", ["llvm-cov", ...tes, "--lcov", "--output-path", "target/lunox-lcov.info"], { cwd: salinan, diam: true });
}

function periksa(kasus) {
  const r = jalan("lunox", ["check", "."], { cwd: salinan, bolehGagal: true, diam: true });
  const isi = `${r.stdout}${r.stderr}exit=${r.status}\n`.replaceAll(salinan, "<salinan>").replaceAll(salinan.replaceAll("\\", "/"), "<salinan>");
  writeFileSync(join(keluaran, `${kasus}.txt`), isi);
  console.log(`${kasus}: exit ${r.status}`);
}

const ubah = (berkas, cari, ganti) => {
  const f = join(crate, berkas);
  writeFileSync(f, readFileSync(f, "utf8").replace(cari, ganti));
};

mkdirSync(keluaran, { recursive: true });
try {
  siapkan();
  ukur();
  periksa("1-skor-10.0001");
  appendFileSync(join(crate, "src", "kontrol.rs"), "\n// sumber berubah\n");
  periksa("2-usang-sumber");
  ukur();
  ubah("tests/sebagian.rs", /^(\s*)assert!\(kontrol\(20\) > kontrol\(0\)\);/m, "$1let _ = (kontrol(20), kontrol(0));");
  periksa("3-usang-tes-saja");
  appendFileSync(join(crate, "src", "mutan.rs"), `
pub fn sedang(x: u32) -> u32 {
    if x > 1 {
        return 1;
    }
    if x > 2 {
        return 2;
    }
    if x > 3 {
        return 3;
    }
    0
}
`);
  ukur();
  periksa("4-skor-20");
  rmSync(join(salinan, "target", "lunox-lcov.info"));
  periksa("5-tanpa-coverage");
} finally {
  rmSync(salinan, { recursive: true, force: true });
}
