// Adaptor Rust: rentang dan hit per fungsi dari JSON llvm-cov, CC dari rust-code-analysis.
// Rentang fungsi tidak di-parse sendiri; sumber hanya dibaca untuk menemukan modul tes inline.

const CODE = 0;
const EXPANSION = 1;

/**
 * Rentang modul \`#[cfg(test)] mod x { … }\` (kode tes, dikecualikan ADR-009). Mengandalkan rustfmt, yang
 * ditegakkan gate: penutup modul adalah \`}\` pertama pada indentasi yang sama. Bentuk lain tetap terhitung.
 */
export function rentangTes(sumber) {
  const baris = tanpaKomentarDanString(sumber).split(/\r?\n/);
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

/**
 * Kosongkan isi komentar (blok boleh bersarang) dan string tanpa mengubah jumlah baris, agar
 * `#[cfg(test)]` di dalamnya tidak membuang kode produksi dari ukuran.
 */
function tanpaKomentarDanString(sumber) {
  const token = /\/\/[^\n]*|\/\*|b?r(#*)"[\s\S]*?"\1|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[^']+|[^\\'\n])'/g;
  const kosong = (t) => t.replace(/[^\r\n]/g, " ");
  let hasil = "";
  let dari = 0;
  for (let m; (m = token.exec(sumber)); ) {
    let akhir = token.lastIndex;
    if (m[0] === "/*") {
      const pagar = /\/\*|\*\//g;
      pagar.lastIndex = akhir;
      for (let dalam = 1, p; dalam && (p = pagar.exec(sumber)); akhir = pagar.lastIndex) dalam += p[0] === "/*" ? 1 : -1;
      token.lastIndex = akhir;
    }
    hasil += sumber.slice(dari, m.index) + kosong(sumber.slice(m.index, akhir));
    dari = akhir;
  }
  return hasil + sumber.slice(dari);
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

/**
 * Gabungkan coverage dari beberapa sumber (tes, proses smoke) atas sumber kode yang sama.
 * `sumber` per fungsi = sumber yang mengeksekusi setidaknya satu barisnya.
 */
export function gabungLlvm(daftar) {
  const peta = new Map();
  for (const { label, cov, keRelatif } of daftar) {
    for (const f of fungsiLlvm(cov, keRelatif)) {
      const kunci = `${f.file}:${f.awal}:${f.kolom}:${f.akhir}`;
      const fn = peta.get(kunci) ?? { ...f, baris: new Map(), sumber: [] };
      for (const [l, hit] of f.baris) fn.baris.set(l, hit || fn.baris.get(l) === true);
      if ([...f.baris.values()].some(Boolean)) fn.sumber.push(label);
      peta.set(kunci, fn);
    }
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

/**
 * \`async fn\` tercatat dua kali di llvm-cov: cangkang (tanda tangan sampai \`{\`) dan badan (\`{\` sampai \`}\`).
 * Alat CC melihat satu fungsi, jadi keduanya digabung.
 */
function cariRekaman(c, sisa, kembar) {
  const seberkas = [...sisa].filter((v) => v.file === c.file);
  const utuh = seberkas.filter((v) => v.awal === c.awal && v.akhir === c.akhir);
  // Beberapa closure sebaris: pasangkan menurut urutan kolom (= urutan sumber), hanya bila jumlahnya sama.
  if (utuh.length) return utuh.length === kembar ? [utuh.sort((a, b) => a.kolom - b.kolom)[0]] : null;
  const pasangan = seberkas
    .filter((v) => v.awal === c.awal && v.akhir < c.akhir)
    .flatMap((cangkang) =>
      seberkas.filter((b) => b.awal === cangkang.akhir && b.akhir === c.akhir).map((badan) => [cangkang, badan]),
    );
  return pasangan.length === 1 ? pasangan[0] : null;
}

const memuat = (luar, a) => luar.file === a.file && luar.awal <= a.awal && luar.akhir >= a.akhir;
const beririsan = (a, b) => a.file === b.file && a.awal <= b.akhir && b.awal <= a.akhir;

/**
 * Cocokkan fungsi dari alat CC dengan fungsi dari llvm-cov; yang tak cocok = tak terukur.
 * `tanpaPasangan` pada hasil = rekaman llvm-cov di luar semua fungsi alat CC (inventaris tidak lengkap).
 * `tanpaRekaman` hanya untuk closure yang memang tidak direkam rustc: fungsi bernama pembungkusnya
 * terpetakan, dan tak ada rekaman sisa di rentangnya yang bisa berarti pemetaan gagal.
 */
export function padukan(dariCc, dariCov) {
  const sisa = new Set(dariCov);
  const kunci = (c) => `${c.file}:${c.awal}:${c.akhir}`;
  const hitung = (peta, c) => peta.set(kunci(c), (peta.get(kunci(c)) ?? 0) + 1).get(kunci(c));
  // Jumlah fungsi CC dengan rentang sama yang belum dipasangkan, dan nomor urut masing-masing.
  const belum = new Map();
  const urut = new Map();
  for (const c of dariCc) hitung(belum, c);
  const hasil = dariCc.map((c) => {
    const id = { ...c, identitas: `${kunci(c)}#${hitung(urut, c)}` };
    const rekaman = cariRekaman(c, sisa, belum.get(kunci(c)));
    if (!rekaman) return { ...id, baris: null };
    belum.set(kunci(c), belum.get(kunci(c)) - 1);
    const baris = new Map();
    for (const v of rekaman) {
      sisa.delete(v);
      for (const [l, hit] of v.baris) baris.set(l, hit || baris.get(l) === true);
    }
    const sumber = [...new Set(rekaman.flatMap((v) => v.sumber ?? []))];
    return { ...id, baris, sumber };
  });
  for (const f of hasil) {
    if (f.baris !== null || f.nama !== "<anonymous>") continue;
    const pembungkus = hasil.filter((p) => p.nama !== "<anonymous>" && memuat(p, f));
    f.tanpaRekaman =
      pembungkus.length > 0 &&
      pembungkus.every((p) => p.baris !== null) &&
      !dariCov.some((v) => v.file === f.file && v.awal === f.awal && v.akhir === f.akhir) &&
      ![...sisa].some((v) => beririsan(v, f));
  }
  hasil.tanpaPasangan = [...sisa].filter((v) => !dariCc.some((c) => memuat(c, v)));
  return hasil;
}
