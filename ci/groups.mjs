// Kelompok yang diukur. Pengecualian terbatas dan beralasan (ADR-009).

export const PRODUKSI = [
  { nama: "rust", bahasa: "rust", akar: "backend", sumber: /^(adapters|core|launchers)\/.*\/src\/.*\.rs$/,
    // Kode tes unit ada di berkas/folder `tests`; modul tes inline ditolak agar tidak ikut terhitung.
    kecuali: /\/tests(\.rs$|\/)/,
  },
  {
    nama: "typescript",
    bahasa: "ts",
    akar: "frontend",
    sumber: /^src\/.*\.tsx?$/,
    // .d.ts: hasil generator kontrak; *.test.*: kode tes.
    kecuali: /(\.d\.ts|\.test\.tsx?)$/,
    tes: [],
  },
];

export const KALIBRASI = [
  { nama: "kalibrasi-rust", bahasa: "rust", akar: "calibration/s0-05/rust", sumber: /^src\/.*\.rs$/, tes: ["penuh", "lemah"] },
  {
    nama: "kalibrasi-ts",
    bahasa: "ts",
    akar: "calibration/s0-05/ts",
    sumber: /^src\/.*\.ts$/,
    tes: ["test/penuh.test.ts", "test/lemah.test.ts"],
  },
];
