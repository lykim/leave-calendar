// Kelompok yang diukur. Pengecualian terbatas dan beralasan (ADR-009).

export const PRODUKSI = [
  { nama: "rust", bahasa: "rust", akar: "backend", sumber: /^(adapters|core|launchers)\/.*\/src\/.*\.rs$/,
    // Kode tes unit ada di berkas/folder `tests`; modul tes inline ditolak agar tidak ikut terhitung.
    // Fixture (cfg test-fixture) tidak ada di biner produksi; dinilai di kelompok rust-fixture.
    kecuali: /\/tests(\.rs$|\/)|^adapters\/persistence\/src\/fixture\.rs$|^launchers\/api-test\//,
    tanpaPaket: ["launcher-api-test"],
    profil: "produksi",
  },
  { nama: "rust-fixture", bahasa: "rust", akar: "backend", profil: "fixture",
    sumber: /^(adapters\/persistence\/src\/fixture\.rs|launchers\/api-test\/src\/.*\.rs)$/,
    // cargo mutants sudah mencakup seluruh workspace lewat kelompok rust.
    mutasi: false,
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
