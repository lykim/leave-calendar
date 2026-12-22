// Profil coverage dari proses luar (smoke). Hanya sah untuk revisi dan isi pohon yang sama.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export function bacaProfil(dir, nama, { revisi, hashPohon }) {
  const berkas = join(dir, `${nama}.json`);
  if (!existsSync(berkas)) return null;
  const p = JSON.parse(readFileSync(berkas, "utf8"));
  if (p.revisi !== revisi || p.hashPohon !== hashPohon) {
    throw new Error(`bukti usang: profil ${nama} diukur pada revisi atau isi pohon lain (${berkas})`);
  }
  return { label: `smoke:${p.biner}`, cov: p, keRelatif: (f) => (f.startsWith(p.awalan) ? f.slice(p.awalan.length) : f).replaceAll("\\", "/") };
}
