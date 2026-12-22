// Keputusan gate. Semua perbandingan ambang memakai bilangan bulat, tanpa pembulatan.

export const BATAS_CRAP = 10n;
export const BATAS_COVERAGE = 95;

/** CRAP = CC^2 * (1 - c)^3 + CC, dengan c = tercakup/total. */
export function crap(cc, tercakup, total) {
  const n = BigInt(total);
  const luput = n - BigInt(tercakup);
  const pembilang = BigInt(cc) ** 2n * luput ** 3n + BigInt(cc) * n ** 3n;
  return { nilai: Number(pembilang) / Number(n ** 3n), lulus: pembilang <= BATAS_CRAP * n ** 3n };
}

export function crapFungsi(f) {
  const id = { file: f.file, nama: f.nama, baris: f.awal, cc: f.cc };
  if (f.baris === null) return { ...id, status: "tak terukur" };
  const total = f.baris.size;
  const tercakup = [...f.baris.values()].filter(Boolean).length;
  // Fungsi tanpa baris executable dihitung pada kasus terburuk (c = 0).
  const { nilai, lulus } = crap(f.cc, tercakup, total || 1);
  return { ...id, tercakup, total, crap: nilai, status: lulus ? "lulus" : "gagal" };
}

export function gateCrap(fungsi) {
  const rinci = fungsi.map(crapFungsi);
  const status = rinci.some((r) => r.status === "tak terukur")
    ? "tertahan: CRAP tak terukur (coverage baris per fungsi tidak tersedia)"
    : rinci.some((r) => r.status === "gagal")
      ? "gagal"
      : rinci.length
        ? "lulus"
        : "tanpa baris produksi";
  return { status, rinci };
}

export function gateCoverage(tercakup, total) {
  if (total === 0) return { status: "tanpa baris produksi", tercakup, total };
  const lulus = tercakup * 100 >= BATAS_COVERAGE * total;
  return { status: lulus ? "lulus" : "gagal", tercakup, total, persen: (tercakup * 100) / total };
}

/**
 * Satu kelompok produksi. `ukuran` = { fungsi, berkas: Map<file, Map<baris, hit>> } hasil pengukuran,
 * `adaKode` = berkas yang menurut alat CC memuat fungsi.
 */
export function nilaiKelompok(ukuran, adaKode) {
  const hilang = adaKode.filter((f) => !ukuran.berkas.get(f)?.size);
  if (hilang.length) {
    return { status: "bukti tidak lengkap", alasan: `ada kode tanpa data coverage: ${hilang.join(", ")}` };
  }
  let total = 0;
  let tercakup = 0;
  for (const baris of ukuran.berkas.values()) {
    total += baris.size;
    tercakup += [...baris.values()].filter(Boolean).length;
  }
  const coverage = gateCoverage(tercakup, total);
  const crapHasil = gateCrap(ukuran.fungsi);
  const baik = (s) => s === "lulus" || s === "tanpa baris produksi";
  return {
    status: baik(coverage.status) && baik(crapHasil.status) ? "lulus" : "tidak lulus",
    coverage,
    crap: crapHasil,
  };
}
