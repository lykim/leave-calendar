// Mutation testing satu kelompok. Status "terbuka" bila ada mutant lolos/tanpa tes yang perlu ditriase.
// Pemakaian: node ci/mutation.mjs <kelompok> [--kuat]
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { KALIBRASI, PRODUKSI } from "./groups.mjs";
import { hashPohon } from "./lib/bukti.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";
import { simpan, sumberKelompok } from "./measure.mjs";

const repo = fileURLToPath(REPO);

function rust(g, akar, kuat) {
  const tes = [...(g.tes ?? []), ...(kuat ? ["kuat"] : [])].flatMap((t) => ["--test", t]);
  const out = join(repo, "reports", `${g.nama}-mutants`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  // exit 0 = semua tertangkap, 2 = ada lolos, 3 = timeout; lainnya = alat gagal.
  const r = jalan("cargo", ["mutants", "--colors", "never", "--output", out, "--", ...(tes.length ? tes : ["--workspace"])], { cwd: akar, bolehGagal: true });
  if (![0, 2, 3].includes(r.status)) throw new Error(`cargo mutants gagal (exit ${r.status})\n${r.stdout}`);
  const berkas = join(out, "mutants.out", "outcomes.json");
  if (!existsSync(berkas)) {
    if (/No mutants|Found 0 mutants/i.test(r.stdout)) return { total: 0, tertangkap: 0, lolos: [], timeout: 0, gagalKompilasi: 0 };
    throw new Error(`outcomes.json tidak ada\n${r.stdout}`);
  }
  const o = JSON.parse(readFileSync(berkas, "utf8"));
  return {
    total: o.total_mutants,
    tertangkap: o.caught,
    lolos: o.outcomes.filter((x) => x.summary === "MissedMutant").map((x) => x.scenario.Mutant.name),
    timeout: o.timeout,
    gagalKompilasi: o.unviable,
  };
}

function ts(g, akar, kuat) {
  const laporan = join(akar, "reports", "mutation.json");
  rmSync(laporan, { force: true });
  if (kuat) process.env.TES = "kuat";
  jalan("npx", ["stryker", "run"], { cwd: akar });
  const d = JSON.parse(readFileSync(laporan, "utf8"));
  const semua = Object.entries(d.files).flatMap(([file, f]) => f.mutants.map((m) => ({ file, ...m })));
  const nama = (m) => `${m.file}:${m.location.start.line}:${m.location.start.column}: ${m.mutatorName} -> ${m.replacement}`;
  return {
    total: semua.length,
    tertangkap: semua.filter((m) => m.status === "Killed").length,
    lolos: semua.filter((m) => m.status === "Survived" || m.status === "NoCoverage").map(nama),
    timeout: semua.filter((m) => m.status === "Timeout").length,
    gagalKompilasi: semua.filter((m) => m.status === "CompileError" || m.status === "RuntimeError").length,
  };
}

export function mutasi(g, { kuat = false } = {}) {
  const akar = join(repo, g.akar);
  const hash = hashPohon(akar);
  const hasil = !sumberKelompok(g).length
    ? { total: 0, tertangkap: 0, lolos: [], timeout: 0, gagalKompilasi: 0 }
    : (g.bahasa === "rust" ? rust : ts)(g, akar, kuat);
  const status = hasil.lolos.length || hasil.timeout ? "terbuka" : hasil.total ? "lulus" : "tanpa baris produksi";
  return { kelompok: `${g.nama}-mutasi`, hashPohon: hash, status, ...hasil };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const g = [...PRODUKSI, ...KALIBRASI].find((x) => x.nama === process.argv[2]);
  if (!g) throw new Error("Pemakaian: node ci/mutation.mjs <kelompok> [--kuat]");
  const l = mutasi(g, { kuat: process.argv.includes("--kuat") });
  simpan(l);
  console.log(`[${l.kelompok}] ${l.status}: ${l.tertangkap}/${l.total} tertangkap, ${l.lolos.length} lolos, ${l.timeout} timeout, ${l.gagalKompilasi} gagal kompilasi`);
  for (const m of l.lolos) console.log(`  lolos: ${m}`);
}
