// Deteksi duplikasi (jscpd). Temuan berstatus "terbuka" untuk triase, bukan lulus otomatis.
// Pemakaian: node ci/duplication.mjs <dir>...
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { hashGate, hashSumberBukti } from "./lib/bukti.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";

const repo = fileURLToPath(REPO);
export const MIN_TOKEN = 50;
export const ABAIKAN_DUPLIKASI = "**/node_modules/**,**/target/**,**/*.d.ts,**/*.test.*,**/tests/**";

export function duplikasi(dirs) {
  const identitas = { hashPohon: hashSumberBukti(dirs.map((d) => resolve(repo, d))), hashGate: hashGate() };
  const out = mkdtempSync(join(tmpdir(), "jscpd-"));
  try {
    jalan(
      "npx",
      ["--prefix", join(repo, "ci"), "jscpd", "--absolute", "--min-tokens", String(MIN_TOKEN), "--reporters", "json", "--output", out, "--ignore", ABAIKAN_DUPLIKASI, ...dirs.map((d) => resolve(repo, d))],
      { cwd: join(repo, "ci"), diam: true },
    );
    const d = JSON.parse(readFileSync(join(out, "jscpd-report.json"), "utf8"));
    const tempat = (f) => `${relative(repo, f.name.replace(/^\\\\\?\\/, "")).replaceAll("\\", "/")}:${f.start}-${f.end}`;
    const temuan = d.duplicates.map((x) => ({ a: tempat(x.firstFile), b: tempat(x.secondFile), baris: x.lines }));
    return { kelompok: "duplikasi", ...identitas, status: temuan.length ? "terbuka" : "lulus", berkasDipindai: d.statistics.total.sources, temuan };
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const l = duplikasi(process.argv.slice(2));
  console.log(`[duplikasi] ${l.status}: ${l.temuan.length} temuan dari ${l.berkasDipindai} berkas`);
  for (const t of l.temuan) console.log(`  ${t.a} <-> ${t.b} (${t.baris} baris)`);
}
