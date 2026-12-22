// Lint diff PR (05-K): tolak pelemahan tes dan pengecualian alat tanpa label reviewer.
// Pemakaian: node ci/lint-diff.mjs [--base <rev> | --diff <berkas>] [--label <nama>]...
// Rantai JS yang dipecah (`it\n.skip`) disambung; isi snapshot inline tidak terdeteksi.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { jalan, REPO } from "./lib/jalan.mjs";

export const LABEL_REVIEWER = "reviewer-disetujui";
const KODE = /\.(rs|[cm]?[jt]sx?)$/;
// Menambah entri triase = meloloskan mutant, jadi butuh persetujuan reviewer.
const TRIASE = /^ci\/triase-mutasi\.json$/;
const SNAPSHOT = /\.snap$|(^|\/)__snapshots__\//;

const ATURAN = [
  ["ignore-rust", /#\[\s*(cfg_attr\s*\([^\]]*,\s*)?ignore\b/],
  ["skip", /\b(it|test|describe|suite|bench)(\.\w+)*\.(skip|skipIf|runIf|todo|fixme)\b|\b(xit|xtest|xdescribe)\s*\(|\bctx\.skip\s*\(|\bskip\s*:\s*true\b/],
  // Pelewatan lewat konteks tes yang dibongkar (parameter destructuring).
  ["skip-konteks", /\(\s*\{[^{}()]*\bsk[i]p\b[^{}()]*\}\s*[),:]/, /\.[cm]?[jt]sx?$/],
  ["cfg-mati", /#!?\[\s*cfg(_attr)?\s*\(\s*(any\s*\(\s*\)|not\s*\(\s*all\s*\(\s*\)\s*\)|FALSE\b)/],
  ["only", /\b(it|test|describe|suite|bench)(\.\w+)*\.only\b|\bonly\s*:\s*true\b/],
  ["pragma-coverage", /\b(c8|v8|istanbul)\s+ignore\b|LCOV_[E]XCL|\bcoverage\s*\(\s*off\s*\)|\bcfg(_attr)?\s*\(\s*(not\s*\(\s*)?coverage(_nightly)?\b/],
  ["pragma-mutation", /\bStryker\s+disable\b|#\[\s*mutants::skip\b/],
  ["snapshot", /toMatch(File|Inline)Snapshot|toThrowErrorMatchingInline[S]napshot/],
];

/** Diff apa adanya: `--text` mencegah .gitattributes (`-diff`) menyembunyikan isi berkas. */
export function ambilDiff(base, cwd) {
  const args = ["-c", "core.quotePath=false", "diff", "--text", "--no-textconv", "--no-ext-diff", "--no-color", "--src-prefix=a/", "--dst-prefix=b/", `${base}...HEAD`];
  return jalan("git", args, { cwd, diam: true }).stdout;
}

export function periksaDiff(diff, label = []) {
  const temuan = [];
  let file = null;
  let nomor = 0;
  let dalamHunk = false;
  // Pernyataan berjalan di berkas baru: baris yang berawal "." atau menyusul "." disambung.
  let rantai = "";
  const sambung = (isi) => {
    const t = isi.trim();
    if (t) rantai = t.startsWith(".") || rantai.endsWith(".") ? rantai + t : t;
    return rantai;
  };
  for (const baris of diff.split(/\r?\n/)) {
    const kepala = /^diff --git a\/.* b\/(.*)$/.exec(baris);
    if (kepala) {
      file = kepala[1];
      dalamHunk = false;
      if (SNAPSHOT.test(file)) temuan.push({ jenis: "snapshot", file, baris: 0 });
      if (TRIASE.test(file)) temuan.push({ jenis: "triase-mutasi", file, baris: 0 });
      continue;
    }
    const hunk = /^@@ -\S+ \+(\d+)/.exec(baris);
    if (hunk) {
      nomor = Number(hunk[1]);
      rantai = "";
      dalamHunk = true;
      continue;
    }
    if (!dalamHunk || file === null) continue;
    if (baris.startsWith("+")) {
      if (KODE.test(file)) {
        const isi = baris.slice(1);
        const utuh = /\.[cm]?[jt]sx?$/.test(file) ? sambung(isi) : isi;
        for (const [jenis, pola, hanya] of ATURAN) {
          if ((!hanya || hanya.test(file)) && (pola.test(isi) || pola.test(utuh))) temuan.push({ jenis, file, baris: nomor });
        }
      }
      nomor++;
    } else if (!baris.startsWith("-") && !baris.startsWith("\\")) {
      sambung(baris.slice(1));
      nomor++;
    }
  }
  return { temuan, lulus: !temuan.length || label.includes(LABEL_REVIEWER) };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2);
  const ambil = (nama) => a.flatMap((v, i) => (v === nama ? [a[i + 1]] : []));
  const label = [...ambil("--label"), ...(process.env.PR_LABELS ?? "").split(",").filter(Boolean)];
  const [berkas] = ambil("--diff");
  const base = ambil("--base")[0] ?? process.env.BASE_REF ?? "main";
  const diff = berkas ? readFileSync(berkas, "utf8") : ambilDiff(base, fileURLToPath(REPO));
  const { temuan, lulus } = periksaDiff(diff, label);
  for (const t of temuan) console.log(`${t.jenis}: ${t.file}:${t.baris}`);
  console.log(lulus ? `lint diff: lulus (${temuan.length} temuan${temuan.length ? ", disetujui label reviewer" : ""})` : `lint diff: GAGAL, ${temuan.length} temuan tanpa label "${LABEL_REVIEWER}"`);
  process.exit(lulus ? 0 : 1);
}
