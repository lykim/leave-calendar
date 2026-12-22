// Adaptor TS: rentang dari fnMap, baris dari statementMap (istanbul/v8), CC dari ESLint `complexity`.

const sebelum = (a, b) => a.line < b.line || (a.line === b.line && a.column <= (b.column ?? Infinity));
const dalam = (pos, rentang) => sebelum(rentang.start, pos) && sebelum(pos, rentang.end);
const lebar = (r) => (r.end.line - r.start.line) * 100000 + (r.end.column ?? 99999) - r.start.column;

/** Setiap statement dimiliki fungsi terdalam yang memuat posisi awalnya, sehingga tidak ganda. */
export function ukurBerkas(entri) {
  const fungsi = Object.values(entri.fnMap).map((f) => ({ ...f, baris: new Map() }));
  const semua = new Map();
  for (const [id, s] of Object.entries(entri.statementMap)) {
    const hit = entri.s[id] > 0;
    const l = s.start.line;
    semua.set(l, hit || semua.get(l) === true);
    const pemilik = fungsi
      .filter((f) => dalam(s.start, f.loc))
      .sort((a, b) => lebar(a.loc) - lebar(b.loc))[0];
    if (pemilik) pemilik.baris.set(l, hit || pemilik.baris.get(l) === true);
  }
  return { fungsi, baris: semua };
}

/** Pasangkan pesan `complexity` ESLint (kepala fungsi) dengan entri fnMap. */
export function padukan(pesan, fungsi, file) {
  const sisa = new Set(fungsi);
  return pesan.map((m) => {
    const hasil = /has a complexity of (\d+)/.exec(m.message);
    if (!hasil) throw new Error(`Pesan ESLint tak dikenal di ${file}:${m.line}: ${m.message}`);
    const pos = { line: m.line, column: m.column - 1 };
    let calon = [...sisa].filter((f) => dalam(pos, { start: f.decl.start, end: f.loc.start }));
    if (!calon.length && m.message.startsWith("Arrow")) {
      // v8 kadang menaruh awal badan sebelum `=>` (badan berkurung): ambil arrow terdalam yang memuat posisi.
      calon = [...sisa]
        .filter((f) => dalam(pos, { start: f.decl.start, end: f.loc.end }))
        .sort((a, b) => (sebelum(a.decl.start, b.decl.start) ? 1 : -1))
        .slice(0, 1);
    } else if (!calon.length) {
      // `function nama`: posisi pesan mendahului decl (nama).
      calon = [...sisa]
        .filter((f) => f.decl.start.line === pos.line && sebelum(pos, f.decl.start))
        .sort((a, b) => a.decl.start.column - b.decl.start.column)
        .slice(0, 1);
    }
    const dasar = { file, nama: m.message.replace(/ has a complexity.*/, ""), awal: m.line, cc: Number(hasil[1]) };
    if (calon.length !== 1) return { ...dasar, baris: null };
    sisa.delete(calon[0]);
    return { ...dasar, baris: calon[0].baris };
  });
}
