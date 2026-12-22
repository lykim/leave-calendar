// Mutation testing satu kelompok. Status "terbuka" bila ada mutant lolos/tanpa tes yang perlu ditriase.
// Pemakaian: node ci/mutation.mjs <kelompok> [--kuat]
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { KALIBRASI, PRODUKSI } from "./groups.mjs";
import { hashGate, hashPohon } from "./lib/bukti.mjs";
import { denganDatabase, fiturDb } from "./lib/db.mjs";
import { bacaTriase, hashSumber, nilaiTriase } from "./lib/triase.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";
import { simpan, sumberKelompok } from "./measure.mjs";

const repo = fileURLToPath(REPO);
export const TRIASE = join(repo, "ci", "triase-mutasi.json");
// Selain yang dipetakan (mis. RuntimeError, Ignored, Failure) = "error", menahan gate.
const HASIL_RUST = { MissedMutant: "lolos", Timeout: "timeout", CaughtMutant: "tertangkap", Unviable: "tak-valid" };
const HASIL_TS = { Survived: "lolos", NoCoverage: "tanpa-tes", Timeout: "timeout", Killed: "tertangkap", CompileError: "tak-valid" };
const posisi = (s) => ({ baris: s.start.line, kolom: s.start.column, barisAkhir: s.end.line, kolomAkhir: s.end.column });
const kosong = { total: 0, tertangkap: 0, lolos: [], timeout: 0, gagalKompilasi: 0, mutan: [] };

function rust(g, akar, kuat) {
  const tes = [...(g.tes ?? []), ...(kuat ? ["kuat"] : [])].flatMap((t) => ["--test", t]);
  const out = join(repo, "reports", `${g.nama}-mutants`);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  // exit 0 = semua tertangkap, 2 = ada lolos, 3 = timeout; lainnya = alat gagal.
  // Tanpa feature db-tests, mutant di adapter database selalu lolos.
  const fitur = tes.length ? [] : fiturDb(akar);
  const opsi = fitur.length ? ["--features", fitur.join(",")] : [];
  const mutants = () =>
    jalan("cargo", // --test-workspace: tanpanya paket yang tak punya feature db-tests jadi unviable semua.
    ["mutants", "--colors", "never", "--output", out, ...(tes.length ? [] : ["--test-workspace=true"]), ...opsi, "--", ...(tes.length ? tes : ["--workspace"])], { cwd: akar, bolehGagal: true });
  const r = fitur.length ? denganDatabase(mutants) : mutants();
  if (![0, 2, 3].includes(r.status)) throw new Error(`cargo mutants gagal (exit ${r.status})\n${r.stdout}`);
  const berkas = join(out, "mutants.out", "outcomes.json");
  if (!existsSync(berkas)) {
    if (/No mutants|Found 0 mutants/i.test(r.stdout)) return kosong;
    throw new Error(`outcomes.json tidak ada\n${r.stdout}`);
  }
  const o = JSON.parse(readFileSync(berkas, "utf8"));
  return {
    total: o.total_mutants,
    tertangkap: o.caught,
    lolos: o.outcomes.filter((x) => x.summary === "MissedMutant").map((x) => x.scenario.Mutant.name),
    timeout: o.timeout,
    gagalKompilasi: o.unviable,
    mutan: o.outcomes
      .filter((x) => x.scenario.Mutant)
      .map((x) => {
        const m = x.scenario.Mutant;
        const p = posisi(m.span);
        const teks = m.name.slice(`${m.file}:${p.baris}:${p.kolom}: `.length);
        return { berkas: m.file.replaceAll("\\", "/"), ...p, mutator: m.genre, mutan: teks, hasil: HASIL_RUST[x.summary] ?? "error" };
      }),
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
    mutan: semua.map((m) => ({
      berkas: m.file.replaceAll("\\", "/"),
      ...posisi(m.location),
      mutator: m.mutatorName,
      mutan: m.replacement,
      hasil: HASIL_TS[m.status] ?? "error",
      bukti: m.statusReason,
    })),
  };
}

export function statusMutasi({ cacat, tahan, kategori }) {
  if (cacat.length) return "gagal";
  if (tahan.length) return "tertahan";
  // Semua mutant gagal kompilasi = tidak ada yang diuji, bukan lulus.
  if (kategori.total && !kategori.terbunuh) return "bukti tidak lengkap";
  return kategori.total ? "lulus" : "tanpa baris produksi";
}

/** Verdict hanya dari run penuh di CI pada commit kandidat; hasil lokal tidak digabung dan bukan verdict. */
const verdikSah = (kuat) =>
  !kuat && process.env.GITHUB_ACTIONS === "true" && process.env.GITHUB_SHA === jalan("git", ["rev-parse", "HEAD"], { cwd: repo, diam: true }).stdout.trim();

export function mutasi(g, { kuat = false, triase = TRIASE } = {}) {
  const akar = join(repo, g.akar);
  const hash = hashPohon(akar);
  const gate = hashGate();
  const hasil = !sumberKelompok(g).length
    ? kosong
    : (g.bahasa === "rust" ? rust : ts)(g, akar, kuat);
  // Hash berkas diambil setelah alat selesai; hashPohon di atas menolak sumber yang berubah di tengah run.
  const sha256Sumber = new Map();
  const mutan = hasil.mutan.map((m) => {
    if (!sha256Sumber.has(m.berkas)) sha256Sumber.set(m.berkas, hashSumber(readFileSync(join(akar, m.berkas), "utf8")));
    return { ...m, sha256Sumber: sha256Sumber.get(m.berkas) };
  });
  const periksa = nilaiTriase(g.nama, mutan, bacaTriase(triase));
  return { kelompok: `${g.nama}-mutasi`, hashPohon: hash, hashGate: gate, status: statusMutasi(periksa), verdikSah: verdikSah(kuat), triase: periksa, ...hasil, mutan };
}

export function ringkasTriase({ triase: t, verdikSah: sah }) {
  const k = t.kategori;
  console.log(`  terbunuh ${k.terbunuh}, setara-tertriase ${k.setara}, timeout-loop-tertriase ${k.timeoutLoop}, terbuka ${k.terbuka}, tak valid ${k.takValid} (total ${k.total})`);
  if (!sah) console.log("  bukan verdict: hanya run penuh di CI pada commit kandidat yang dihitung");
  t.tahan.forEach((m) => console.log(`  ${m}`));
  t.cacat.forEach((m) => console.log(`  triase cacat: ${m}`));
  t.usang.forEach((m) => console.log(`  PERINGATAN triase usang: ${m}`));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const g = [...PRODUKSI, ...KALIBRASI].find((x) => x.nama === process.argv[2]);
  if (!g) throw new Error("Pemakaian: node ci/mutation.mjs <kelompok> [--kuat]");
  const l = mutasi(g, { kuat: process.argv.includes("--kuat") });
  simpan(l);
  console.log(`[${l.kelompok}] ${l.status}`);
  ringkasTriase(l);
}
