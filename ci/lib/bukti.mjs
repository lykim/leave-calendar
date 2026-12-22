// Identitas bukti (05-J): hash atas seluruh sumber, tes, manifest dan konfigurasi yang diukur.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ABAIKAN = new Set(["node_modules", "target", "coverage", "dist", "android", "reports", ".stryker-tmp", "mutants.out", "mutants.out.old"]);

export function daftarBerkas(dir) {
  if (!existsSync(dir)) return [];
  if (statSync(dir).isFile()) return [dir];
  return readdirSync(dir)
    .filter((n) => !ABAIKAN.has(n))
    .sort()
    .flatMap((n) => daftarBerkas(join(dir, n)));
}

export function hashPohon(akar) {
  const h = createHash("sha256");
  for (const f of daftarBerkas(akar)) {
    h.update(relative(akar, f).replaceAll("\\", "/"));
    h.update("\0");
    h.update(readFileSync(f));
    h.update("\0");
  }
  return h.digest("hex");
}

const GATE = fileURLToPath(new URL("../", import.meta.url));
/** Dockerfile instrumentasi smoke harus di e2e/ (bake Compose hanya membaca direktori proyek compose dan konteks build). */
export const BERKAS_GATE_LUAR = [fileURLToPath(new URL("../../e2e/launchers-instrumentasi.Dockerfile", import.meta.url))];

/** Skrip, ambang, pengecualian (groups.mjs), triase dan versi alat gate: seluruh folder ci/, ditambah berkas gate di luar ci/. */
export const hashGate = (dir = GATE, luar = BERKAS_GATE_LUAR) =>
  createHash("sha256").update([dir, ...luar].map(hashPohon).join()).digest("hex");

/** Satu akar, atau beberapa (duplikasi memindai lebih dari satu pohon). */
export function hashSumberBukti(akar) {
  const daftar = [akar].flat();
  return daftar.length === 1 ? hashPohon(daftar[0]) : createHash("sha256").update(daftar.map(hashPohon).join()).digest("hex");
}

/** Bukti lama sah hanya bila sumber, tes DAN konfigurasi gate identik dengan saat diukur. */
export function periksaBukti(laporan, akar, gate = hashGate()) {
  if (!laporan?.hashPohon || !laporan.hashGate) return "bukti tidak lengkap";
  return laporan.hashPohon === hashSumberBukti(akar) && laporan.hashGate === gate ? "sah" : "bukti usang";
}
