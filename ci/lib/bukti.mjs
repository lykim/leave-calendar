// Identitas bukti (05-J): hash atas seluruh sumber, tes, manifest dan konfigurasi yang diukur.
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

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

/** Bukti lama sah hanya bila pohon sumber + tes identik dengan saat diukur. */
export function periksaBukti(laporan, akar) {
  if (!laporan?.hashPohon) return "bukti tidak lengkap";
  return laporan.hashPohon === hashPohon(akar) ? "sah" : "bukti usang";
}
