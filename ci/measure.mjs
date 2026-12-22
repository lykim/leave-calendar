// Ukur coverage + CRAP satu atau beberapa kelompok, tulis laporan berikat hash sumber.
// Pemakaian: node ci/measure.mjs [kalibrasi|produksi|<nama>]
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { KALIBRASI, PRODUKSI } from "./groups.mjs";
import { daftarBerkas, hashGate, hashPohon } from "./lib/bukti.mjs";
import { denganDatabase, fiturDb } from "./lib/db.mjs";
import { bacaProfil } from "./lib/profil.mjs";
import { nilaiKelompok } from "./lib/gate.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";
import * as rust from "./lib/rust.mjs";
import * as ts from "./lib/ts.mjs";

const repo = fileURLToPath(REPO);
const rel = (akar, f) => relative(akar, f).replaceAll("\\", "/");

export function sumberKelompok(g) {
  const akar = join(repo, g.akar);
  return daftarBerkas(akar)
    .map((f) => rel(akar, f))
    .filter((f) => g.sumber.test(f) && !g.kecuali?.test(f));
}

const git = (...a) => jalan("git", a, { cwd: repo, diam: true }).stdout.trim();

/** Coverage dari tes; feature db-tests menyalakan PostgreSQL sementara. */
function covTes(g, akar, tes) {
  const keluaran = join(akar, "target", "llvm-cov.json");
  mkdirSync(join(akar, "target"), { recursive: true });
  jalan("cargo", ["llvm-cov", "clean", "--workspace"], { cwd: akar });
  // `--lib` wajib: modul yang tak dirujuk biner tes mana pun hilang dari laporan llvm-cov.
  const pilih = tes.length ? ["--lib", ...tes.flatMap((t) => ["--test", t])] : ["--workspace"];
  // Kelompok produksi tidak boleh membangun crate fixture: penyatuan feature akan menyalakan test-fixture.
  if (!tes.length) pilih.push(...(g.tanpaPaket ?? []).flatMap((p) => ["--exclude", p]));
  const fitur = tes.length ? [] : fiturDb(akar).filter((f) => !(g.tanpaPaket ?? []).includes(f.split("/")[0]));
  const ukur = () =>
    jalan("cargo", ["llvm-cov", "--locked", ...pilih, ...(fitur.length ? ["--features", fitur.join(",")] : []), "--json", "--output-path", keluaran], { cwd: akar });
  if (fitur.length) denganDatabase(ukur);
  else ukur();
  return { label: fitur.length ? "tes+db" : "tes", cov: JSON.parse(readFileSync(keluaran, "utf8")), keRelatif: (f) => rel(akar, f) };
}

function ukurRust(g, berkas, tes, { dirProfil, hash }) {
  const akar = join(repo, g.akar);
  const daftar = [covTes(g, akar, tes)];
  const profil = g.profil && bacaProfil(dirProfil, g.profil, { revisi: git("rev-parse", "HEAD"), hashPohon: hash });
  if (profil) daftar.push(profil);
  const set = new Set(berkas);
  const tesInline = new Map(berkas.map((f) => [f, rust.rentangTes(readFileSync(join(akar, f), "utf8"))]));
  const produksi = (fn) => !tesInline.get(fn.file).some(([a, b]) => fn.awal >= a && fn.awal <= b);
  const hanyaKelompok = (s) => ({ ...s, keRelatif: (f) => (set.has(s.keRelatif(f)) ? s.keRelatif(f) : null) });
  const dariCov = rust.gabungLlvm(daftar.map(hanyaKelompok)).filter(produksi);
  const semuaCc = berkas.flatMap((f) => {
    const r = jalan("rust-code-analysis-cli", ["-m", "-O", "json", "-p", f], { cwd: akar });
    return r.stdout.trim() ? rust.fungsiRca(JSON.parse(r.stdout), f) : [];
  });
  const dariCc = semuaCc.filter(produksi);
  const baris = new Map();
  for (const fn of dariCov) {
    const b = baris.get(fn.file) ?? new Map();
    for (const [l, hit] of fn.baris) b.set(l, hit || b.get(l) === true);
    baris.set(fn.file, b);
  }
  const fungsi = rust.padukan(dariCc, dariCov);
  return { sumberProfil: daftar.map((s) => s.label), fungsi, tanpaPasangan: fungsi.tanpaPasangan, berkas: baris, adaKode: [...new Set(dariCc.map((f) => f.file))] };
}

function ukurTs(g, berkas, tes) {
  const akar = join(repo, g.akar);
  const dir = join(akar, "coverage");
  jalan(
    "npx",
    ["vitest", "run", ...tes, "--coverage.enabled", "--coverage.provider=v8", "--coverage.reporter=json", `--coverage.reportsDirectory=coverage`, ...berkas.map((f) => `--coverage.include=${f}`)],
    { cwd: akar },
  );
  const cov = JSON.parse(readFileSync(join(dir, "coverage-final.json"), "utf8"));
  const perBerkas = new Map(Object.values(cov).map((e) => [rel(akar, e.path), ts.ukurBerkas(e)]));
  const eslintDir = join(repo, "ci");
  const konfig = join(eslintDir, "eslint.complexity.mjs");
  const r = jalan(
    "npx",
    ["--prefix", eslintDir, "eslint", "--no-config-lookup", "-c", konfig, "-f", "json", ...berkas],
    { cwd: akar, bolehGagal: true },
  );
  const lint = JSON.parse(r.stdout);
  const fungsi = [];
  const adaKode = [];
  for (const hasil of lint) {
    const f = rel(akar, hasil.filePath);
    const fatal = hasil.messages.find((m) => m.fatal);
    if (fatal) throw new Error(`ESLint gagal mem-parse ${f}: ${fatal.message}`);
    const pesan = hasil.messages.filter((m) => m.ruleId === "complexity");
    if (pesan.length) adaKode.push(f);
    fungsi.push(...ts.padukan(pesan, perBerkas.get(f)?.fungsi ?? [], f));
  }
  const baris = new Map([...perBerkas].map(([f, v]) => [f, v.baris]));
  return { fungsi, berkas: baris, adaKode };
}

export function ukur(g, tes = g.tes ?? [], { dirProfil = join(repo, "reports", "profil-smoke") } = {}) {
  const akar = join(repo, g.akar);
  const hash = hashPohon(akar);
  const gate = hashGate();
  const berkas = sumberKelompok(g);
  const ukuran = !berkas.length
    ? { fungsi: [], berkas: new Map(), adaKode: [] }
    : (g.bahasa === "rust" ? ukurRust : ukurTs)(g, berkas, tes, { dirProfil, hash });
  return { kelompok: g.nama, hashPohon: hash, hashGate: gate, sumberProfil: ukuran.sumberProfil, ...nilaiKelompok(ukuran, ukuran.adaKode) };
}

export function ringkas(l) {
  const c = l.coverage;
  console.log(`[${l.kelompok}] ${l.status}${l.alasan ? `: ${l.alasan}` : ""}`);
  if (!c) return;
  console.log(`  coverage: ${c.status}${c.total ? ` (${c.tercakup}/${c.total})` : ""}`);
  console.log(`  CRAP: ${l.crap.status}`);
  console.log(`  CRAP maksimum terukur: ${l.crap.maksimumTerukur}; batas atas (bukti ambang): ${l.crap.maksimumBatasAtas ?? "-"}, ${l.crap.batasAtas} dari ${l.crap.jumlahFungsi} fungsi`);
  for (const f of l.crap.rinci.filter((f) => f.status !== "lulus")) {
    console.log(`    ${f.status}: ${f.file}:${f.baris} ${f.nama} CC=${f.cc}${f.crap ? ` CRAP=${f.crap}` : ""}${f.alasan ? ` batas atas=${f.batasAtas} (${f.alasan})` : ""}`);
  }
}

export function simpan(laporan) {
  const dir = join(repo, "reports");
  mkdirSync(dir, { recursive: true });
  // Artefak menyebut commit yang diukur; hashPohon tetap penentu sah atau usang.
  const isi = { revisi: git("rev-parse", "HEAD"), pohonKotor: git("status", "--porcelain") !== "", ...laporan };
  writeFileSync(join(dir, `${laporan.kelompok}.json`), `${JSON.stringify(isi, null, 2)}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pilih = process.argv[2] ?? "kalibrasi";
  const semua = [...PRODUKSI, ...KALIBRASI];
  const kelompok = pilih === "kalibrasi" ? KALIBRASI : pilih === "produksi" ? PRODUKSI : semua.filter((g) => g.nama === pilih);
  if (!kelompok.length) throw new Error(`Kelompok tidak dikenal: ${pilih}`);
  let gagal = false;
  for (const g of kelompok) {
    const l = ukur(g);
    simpan(l);
    ringkas(l);
    gagal ||= l.status !== "lulus";
  }
  process.exit(gagal ? 1 : 0);
}
