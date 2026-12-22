// Adaptor Rust: rentang dan hit per fungsi dari JSON llvm-cov, CC dari rust-code-analysis.
// Rentang fungsi tidak di-parse sendiri; sumber hanya dibaca untuk menemukan modul tes inline.

const CODE = 0;
const EXPANSION = 1;

/**
 * Rentang modul \`#[cfg(test)] mod x { … }\` (kode tes, dikecualikan ADR-009). Mengandalkan rustfmt, yang
 * ditegakkan gate: penutup modul adalah \`}\` pertama pada indentasi yang sama. Bentuk lain tetap terhitung.
 */
export function rentangTes(sumber) {
  const baris = sumber.split(/\r?\n/);
  const hasil = [];
  for (let i = 0; i < baris.length; i++) {
    const atribut = /^(\s*)#\[cfg\(test\)\]\s*$/.exec(baris[i]);
    if (!atribut) continue;
    let j = i + 1;
    while (/^\s*(#\[|\/\/)/.test(baris[j] ?? "")) j++;
    if (!/^\s*(pub(\([^)]*\))?\s+)?mod\s+\w+\s*\{\s*$/.test(baris[j] ?? "")) continue;
    const tutup = baris.indexOf(`${atribut[1]}}`, j + 1);
    if (tutup < 0) continue;
    hasil.push([i + 1, tutup + 1]);
    i = tutup;
  }
  return hasil;
}

/** Baris executable milik satu fungsi: Map<baris, tercakup>, hanya dari region fungsi itu. */
export function barisDariRegion(regions) {
  // region: [barisAwal, kolAwal, barisAkhir, kolAkhir, hit, fileId, expandedFileId, jenis]
  const kode = regions.filter((r) => r[5] === 0 && (r[7] === CODE || r[7] === EXPANSION));
  const baris = new Map();
  for (const r of kode) {
    for (let l = r[0]; l <= r[2]; l++) {
      if (baris.has(l)) continue;
      const mulai = kode.filter((x) => x[0] === l);
      const pembungkus = kode
        .filter((x) => x[0] < l && x[2] >= l)
        .sort((a, b) => a[2] - a[0] - (b[2] - b[0]));
      const kandidat = mulai.length ? [...mulai, ...pembungkus.slice(0, 1)] : pembungkus.slice(0, 1);
      baris.set(l, kandidat.some((x) => x[4] > 0));
    }
  }
  return baris;
}

/** Gabungkan instansiasi generik (rentang sama) menjadi satu fungsi per berkas. */
export function fungsiLlvm(cov, keRelatif) {
  const peta = new Map();
  for (const f of cov.data[0].functions ?? []) {
    const file = keRelatif(f.filenames[0]);
    if (file === null) continue;
    const kode = f.regions.filter((r) => r[5] === 0 && r[7] === CODE);
    if (!kode.length) continue;
    const awal = Math.min(...kode.map((r) => r[0]));
    const akhir = Math.max(...kode.map((r) => r[2]));
    const kolom = Math.min(...kode.filter((r) => r[0] === awal).map((r) => r[1]));
    const kunci = `${file}:${awal}:${kolom}:${akhir}`;
    const fn = peta.get(kunci) ?? { file, awal, akhir, kolom, baris: new Map() };
    for (const [l, hit] of barisDariRegion(f.regions)) fn.baris.set(l, hit || fn.baris.get(l) === true);
    peta.set(kunci, fn);
  }
  return [...peta.values()];
}

/** CC milik fungsi itu sendiri: `sum` rca mencakup anak, jadi kurangi anak langsung. */
export function fungsiRca(unit, file) {
  const hasil = [];
  const jalan = (ruang) => {
    if (ruang.kind === "function" || ruang.kind === "closure") {
      const anak = ruang.spaces.reduce((n, s) => n + s.metrics.cyclomatic.sum, 0);
      hasil.push({
        file,
        nama: ruang.name,
        awal: ruang.start_line,
        akhir: ruang.end_line,
        cc: ruang.metrics.cyclomatic.sum - anak,
      });
    }
    ruang.spaces.forEach(jalan);
  };
  jalan(unit);
  return hasil;
}

/** Cocokkan fungsi dari alat CC dengan fungsi dari llvm-cov; yang tak cocok = tak terukur. */
export function padukan(dariCc, dariCov) {
  const sisa = new Set(dariCov);
  return dariCc.map((c) => {
    const calon = [...sisa].filter((v) => v.file === c.file && v.awal === c.awal && v.akhir === c.akhir);
    if (calon.length !== 1) return { ...c, baris: null };
    sisa.delete(calon[0]);
    return { ...c, baris: calon[0].baris };
  });
}
