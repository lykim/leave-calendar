# Hasil S0-05 · Kalibrasi CI, kualitas dan Lunox

Pelaksana: gate-005 (Sonnet), 22 Desember 2026, branch `s0/S0-05` (`main` sampai `424a6c5` sudah di-merge). **Belum ditinjau QA atas hasil.**

Semua 15 kasus di `jalankan.mjs` sesuai harapan pada eksekusi lokal (Windows 11). **Eksekusi nyata GitHub Actions: 05-A, 05-B dan 05-C terbukti** (menurut ringkasan dan artefak dari T1; log GitHub tidak saya periksa sendiri). Run kedua (`7596f95`) berakhir **merah pada gate kualitas** (lihat di bawah).

## Cara mengulang

```sh
node ci/setup.mjs kandidat          # npm ci, pasang alat cargo berversi tetap
node calibration/s0-05/jalankan.mjs # kalibrasi alat; keluar 0 = sesuai harapan (~6 menit)
node --test ci/test/*.test.mjs      # aritmetika gate, adaptor, lint diff, pemicu
node ci/pipeline.mjs --pemicu pull_request --ref refs/pull/1/merge
node ci/pipeline.mjs --pemicu push --ref refs/tags/kandidat-s0
```

Hasil mentah kalibrasi ditulis ke `reports/kalibrasi-hasil-mentah.json`; [hasil-mentah.json](hasil-mentah.json) adalah cuplikan yang dikomit. Laporan gate ditulis ke `reports/` (tidak dikomit; diunggah sebagai artefak di CI).

## Pemisahan kalibrasi dan produksi

Paket kalibrasi (`calibration/s0-05/{rust,ts}`) adalah workspace terpisah dan tidak masuk build produksi. `jalankan.mjs` memeriksa hasil yang **diharapkan** (termasuk yang sengaja gagal). Kelompok produksi diukur terpisah oleh `ci/measure.mjs produksi`.

## Alat dan versi

| Fungsi | Rust | TypeScript |
|---|---|---|
| Coverage | cargo-llvm-cov 0.9.4 (`llvm-tools-preview`) | vitest 5.1.2 + @vitest/coverage-v8 5.1.2 |
| Kompleksitas | rust-code-analysis-cli 0.0.25 | ESLint 10.17.0 `complexity` + typescript-eslint 8.77.0 |
| Mutation | cargo-mutants 27.1.0 | @stryker-mutator/core dan vitest-runner 10.2.0 |
| Duplikasi | jscpd 5.4.4 (`--min-tokens 50`) | jscpd 5.4.4 |

Lainnya: rustc/cargo 1.100.1, Node 26.7.0 (`.nvmrc`), TypeScript 5.9.3, Docker 29.8.0, PostgreSQL 16 Alpine (digest di `backend/calibration-db/compose.yml`). Alat cargo dipasang `ci/setup.mjs` dengan `--version` tetap; alat npm dipin di `package-lock.json`.

## Konfigurasi dan aturan ukur

- **CRAP** dihitung `ci/lib/gate.mjs` dengan bilangan bulat (BigInt), tanpa pembulatan: `CC²·(1−c)³ + CC ≤ 10`. Coverage kelompok: `tercakup·100 ≥ 95·total`.
- **Coverage per fungsi (05-L):** tidak ada alat yang memberi persen baris per fungsi. Skrip menurunkannya: rentang dan hit diambil dari data alat (regions per fungsi di JSON llvm-cov; `fnMap` + `statementMap` v8), tanpa mem-parse sumber. Baris milik closure tidak dihitung ke fungsi luar. Jumlah turunan sama persis dengan ringkasan baris llvm-cov pada `bentuk.rs` dan `serupa.rs`. Fungsi tanpa padanan data coverage = "CRAP tak terukur", gate tertahan (kecuali closure tanpa rekaman rustc, lihat di bawah). `async fn` tercatat sebagai dua rekaman llvm-cov (cangkang dan badan) dan digabung; beberapa closure sebaris dipasangkan menurut kolom.
- Fungsi tanpa baris executable dihitung pada kasus terburuk (c = 0).
- Makro: kode hasil ekspansi `macro_rules` tidak menambah baris; yang dihitung hanya baris di titik panggil.
- CC dari rca adalah `sum` dikurangi `sum` anak langsung.
- Bukti diikat ke hash SHA-256 seluruh pohon kelompok (sumber, tes, manifest, lockfile). Berubah apa pun = "bukti usang".

## Pengecualian (path dan alasan)

| Path | Alasan |
|---|---|
| `frontend/src/**/*.d.ts` | Hasil generator kontrak (`schema.d.ts`) |
| `*.test.ts(x)`, `**/tests/**`, `tests.rs` | Kode tes |
| `frontend/scripts/`, `contracts/tooling/`, `ci/`, `backend/scripts/`, konfigurasi | Alat build dan pemeriksaan, bukan kode produksi (**perlu konfirmasi reviewer**, terutama `contracts/tooling`) |
| `backend/calibration/`, `calibration/` | Kode kalibrasi |
| Native Kotlin tulisan tim | Tidak ada pada inventaris ini; adapter Android hanya hasil generator Capacitor |

**Closure Rust tanpa rekaman rustc (keputusan T1 dan T2).** rustc tidak membuat rekaman coverage untuk closure berbadan konstanta seperti `|_| Galat` (direproduksi di `rust/src/sepele.rs`). Untuk closure seperti itu gate memakai **bukti ambang**, bukan pengukuran: CRAP ≤ CC² + CC, jadi CC 1 atau 2 pasti di bawah 10. Skor dan coverage tetap `null`; laporan memisahkan CRAP maksimum terukur dari batas atas. Syaratnya: CC terukur oleh rust-code-analysis, berkas terukur, fungsi bernama pembungkusnya terpetakan, dan tak ada rekaman sisa di rentang closure. CC 3 (batas atas 12), kegagalan pemetaan, dan rekaman di luar semua fungsi alat CC menahan gate. Bila lebih dari 10% fungsi produksi Rust dinilai dengan cara ini, gate tertahan untuk ditinjau manusia. Coverage baris 95% dihitung terpisah dan penyebutnya tidak berubah. Teks 05-L dan ADR-009 belum memuat aturan ini.

Modul tes inline `#[cfg(test)] mod x { … }` di sumber Rust dikeluarkan dari coverage dan CRAP (kode tes, ADR-009). Rentangnya ditemukan dari sumber dengan mengandalkan rustfmt (`fmt --check` ada di gate); bentuk lain seperti `cfg(all(test, …))` tidak dikenali dan tetap terhitung.

## Hasil 05-A..05-L

| ID | Hasil lokal | Bukti |
|---|---|---|
| 05-A | push rutin tidak menjalankan CRAP, mutation, duplikasi | `ci/test/pipeline.test.mjs`, `pipeline.mjs --rencana` |
| 05-B | pull request sama, ditambah lint diff | sama |
| 05-C | tag `kandidat-*` menjalankan seluruhnya | sama |
| 05-D / 05-E | 95/100 lulus, 94/100 gagal (18999/20000 juga gagal) | `gate.test.mjs` (masukan sintetis) |
| 05-F | Rust dan TS: CC 10, 100/100 baris → CRAP 10, lulus | `jalankan.mjs`, alat sungguhan |
| 05-G | Rust dan TS: 99/100 → 10,0001, gagal | sama |
| 05-H | inventaris fungsi ada, laporan kosong → "bukti tidak lengkap" | sama |
| 05-I | mutant kontrol `>`→`>=` lolos dengan tes lemah, tertangkap dengan tes kuat (Rust dan TS); jscpd melaporkan kedua lokasi `serupa.rs` dan `serupa.ts` | sama |
| 05-J | satu asersi dihapus → "bukti usang" | sama |
| 05-K | tujuh diff (`#[ignore]`, `.skip`, `xit`, `it.only`, dua pragma coverage, snapshot) gagal tanpa label, lulus dengan `reviewer-disetujui`; diff bersih lulus | `ci/test/diffs/`, `gate.test.mjs` |
| 05-L | `llvm-cov --summary-only` (hanya per berkas) → "tertahan: CRAP tak terukur" | `jalankan.mjs` |

### 05-A..05-C di GitHub Actions

`.github/workflows/pr.yml` dan `candidate.yml` hanya memanggil `ci/setup.mjs` dan `ci/pipeline.mjs`. Repo: https://github.com/lykim/leave-calendar.

Branch `s0/S0-05` dan tag `kandidat-s0-uji1` (commit `c978819`) didorong oleh T1; PR https://github.com/lykim/leave-calendar/pull/1.

| Run | Kasus | URL | Hasil |
|---|---|---|---|
| `pr.yml`, push `s0/S0-05` | 05-A | https://github.com/lykim/leave-calendar/actions/runs/51043696813 | **sukses** |
| `pr.yml`, pull_request #1 | 05-B | https://github.com/lykim/leave-calendar/actions/runs/51043786316 | **sukses** |
| `candidate.yml`, tag `kandidat-s0-uji1` | 05-C | https://github.com/lykim/leave-calendar/actions/runs/51043697325 | **gagal di gate kualitas, sesuai perkiraan** |

`act` tidak tersedia; runner GitHub adalah Ubuntu. 05-A dan 05-B terbukti di Linux (dilaporkan T1: job rutin tanpa langkah gagal). 05-C: candidate menjalankan seluruh pemeriksaan.

## Temuan alat yang perlu diketahui

1. **llvm-cov menghilangkan kode yang tak ditautkan.** Bila hanya sebagian target tes dipilih (`--test x`), modul yang tidak dirujuk hilang dari laporan, bukan tercatat 0. Gate menahannya sebagai "bukti tidak lengkap". Skrip memakai `--lib` atau `--workspace`. Fungsi yang tidak pernah dikompilasi (misalnya `cfg` platform lain) juga menjadi "tak terukur".
2. **Kurung tutup menutupi cabang.** `if x {\n  stmt }` pada satu baris dengan `}` dihitung tercakup walau `stmt` tak dijalankan. Coverage baris bukan coverage cabang.
3. **cargo-mutants 27.1.0 tidak membuat mutant `>=`→`>`** (hanya `<`). Batas `>=` diuji lebih lemah daripada di Stryker.
4. **v8 `fnMap`** menaruh awal badan arrow berkurung sebelum `=>`; pencocokan CC menanganinya (ada tes).
5. Paket kalibrasi punya banyak mutant lolos pada `kontrol`; itu disengaja (asersi hanya perbandingan) dan tetap dilaporkan sebagai temuan terbuka.

## Evaluasi Lunox (ADR-011-D)

Dijalankan dengan `lunox check` (biner terpasang, sumber `C:\claude\lunox` `4644628`) pada salinan sementara paket kalibrasi Rust dengan tata letak `core/kalibrasi` (Lunox hanya mengukur Crate Layer `core`). Masukan: `target/mutants.out` dan `target/lunox-lcov.info`.

| Kasus | Lunox | Hitungan manual / jalur gate |
|---|---|---|
| Kontrol CC 10, 99/100 | "Angka risiko tertinggi 10, 0 function berisiko" | 10,0001, gagal |
| Skor 20 (CC 4, tanpa tes) | "tertinggi 20, 0 function berisiko" | gagal (> 10) |
| Sumber berubah sesudah ukur | ditandai "basi" | usang |
| Hanya tes berubah (tes di dalam crate) | ditandai "basi" (berdasarkan waktu ubah berkas) | usang (hash isi) |
| Tanpa berkas coverage | "belum diukur", exit 0 | bukti tidak lengkap |
| Dua fungsi serupa `ringkas_cuti`/`ringkas_libur` | **tidak dilaporkan**; hanya pengulangan di dalam `kontrol` | jscpd melaporkan keduanya |
| Mutant lolos | daftar dengan berkas, baris dan fungsi; exit 0 | cargo-mutants, status terbuka |
| Semua kasus di atas | exit code 0 | exit 1 |

Rekomendasi:

| Bagian Lunox | Keputusan |
|---|---|
| Quality / angka risiko | **Jangan dipakai sebagai gate.** Ambang 30, tampilan membulatkan, hanya Layer core, tanpa TypeScript. |
| Duplicate | Alat bantu triase saja. Gate memakai jscpd (Lunox melewatkan pasangan fungsi serupa kalibrasi). |
| Mutant dan penanda basi | Alat bantu membaca hasil; penanda basi berbasis waktu ubah, bukan isi. |
| Check arah dependensi | Tidak dikalibrasi di kartu ini; gate tetap memakai `arch-check`. Berguna sebagai alat bantu lokal. |

Lunox tidak dipasang di CI. Ulang: `node calibration/s0-05/lunox/jalankan.mjs`; keluaran mentah di `calibration/s0-05/lunox/keluaran/`.

## Tes database S0-04 di gate

- `candidate.yml` (lewat `pipeline.mjs`) menjalankan **seluruh** suite `backend/calibration` secara eksplisit (tanpa jumlah tetap) dengan Compose `backend/calibration-db/compose.yml` (PostgreSQL 16 Alpine, digest dipin), lalu `cargo fmt --check` dan `clippy -D warnings`. Log: `reports/db-kalibrasi.log`, ikut artefak. `pr.yml` tidak menjalankannya.
- Bila Compose atau crate tidak ada, langkah berstatus "bukti tidak lengkap", bukan dilewati.
- **`arch-check` utama tidak dijalankan pada crate ini:** pemeriksa mensyaratkan `core/flows` dan modul core (keluar 2 pada crate tiruan ini). Crate kalibrasi dikecualikan; bukan kode produksi.

## Smoke E2E dan pemisahan build

Antarmuka S0-07 sudah ada (`e2e/`), jadi langkah ini aktif. Smoke lokal pada `30657b4`: exit 0, 39 hasil lulus. Antarmuka mengikuti `calibration/s0-07/RENCANA-UJI.md` (branch `s0/S0-07`, `4870e1a`): `candidate.yml` menjalankan `cd e2e && npm ci && npm run smoke` dengan `CALENDAR_SMOKE_OUT=reports/smoke`; exit 1 = gagal, 2 = prasyarat tidak terpenuhi. Di GitHub (Linux, run uji2) smoke **lulus**, 173 s.

Penyatuan feature Cargo: `build`, `clippy` dan `test` memakai `--workspace --exclude launcher-api-test`, lalu crate itu dijalankan sendiri. Kandidat membangun artefak produksi dengan `cargo build -p launcher-api --locked`. Pengukuran coverage dan mutation masih `--workspace` (bukan artefak produksi). `launchers/api-test/src` dan `adapters/persistence/src/fixture.rs` terhitung sebagai kelompok Rust produksi kecuali reviewer menetapkannya sebagai kode fixture; kartu ini tidak menambah pengecualian.

## Triase mutant dan identitas bukti

- `ci/triase-mutasi.json` (format di `ci/lib/triase.mjs`): identitas = berkas, rentang awal-akhir, mutator, pengganti, `sha256Sumber`. `setara` hanya untuk survivor; `timeout-loop` hanya bila Stryker mencatat `Hit limit reached`. Entri tak cocok = peringatan tanpa kredit. Survivor tanpa entri, timeout biasa, error, entri ganda atau ambigu menahan gate. Laporan memisahkan terbunuh, setara, timeout-loop dan terbuka. Verdict hanya dari run penuh di CI.
- Mengubah berkas triase gagal di lint diff tanpa label `reviewer-disetujui`.
- Identitas bukti: laporan coverage, mutation dan duplikasi diikat ke hash sumber **dan** hash folder `ci/`.
- Ambang, pengecualian kelompok dan daftar abaikan duplikasi dipatok di `ci/test/gate.test.mjs`.
- Tidak ada status "belum didukung" yang lulus: `e2e/` atau feature `db-tests` yang tidak ada = "bukti tidak lengkap". Di branch ini feature `db-tests` belum ada sampai fix-007 di-merge.
- Port database: `CALIBRATION_DB_PORT` (bawaan 55433).

## Coverage lintas proses dan tes database

- `ci/coverage-smoke.mjs` menjalankan smoke sekali lagi dengan biner terinstrumentasi (override `ci/instrumentasi/compose.yml`; Dockerfile di `e2e/launchers-instrumentasi.Dockerfile` karena bake Compose hanya membaca dari direktori proyek compose dan konteks build, dan ikut `hashGate`), terpisah dari smoke penerimaan. Profil ditulis selagi proses jalan (`%c`): API tidak menangani SIGTERM, dan tanpa mode ini profilnya kosong (diuji di container).
- Kelompok `rust` memakai tes tanpa crate fixture dan profil `launcher-api`. Kelompok `rust-fixture` (`fixture.rs`, `launchers/api-test`) memakai profil `launcher-api-test`, dengan ambang yang sama. Jadi penyebut kelompok produksi berkurang; tidak ada berkas yang lolos dari gate.
- Profil terikat revisi git dan `hashPohon`; yang lain ditolak sebagai bukti usang. Laporan mencatat `sumber` per fungsi.
- Feature `db-tests` (fix-007) dinyalakan otomatis untuk tes dan llvm-cov kandidat, mutation, serta build dan clippy. Server: `backend/calibration-db`, port 55433. `pr.yml` tidak menjalankan tes database.

## Hasil pada kode produksi (terpisah dari kalibrasi)

Eksekusi lokal `pipeline.mjs`. Ambang tidak diturunkan dan tidak ada pengecualian ditambahkan untuk meloloskan kode.

**Sesudah profil smoke digabung (lokal, `39b900a`):** Rust produksi **lulus** (coverage 204/214, CRAP maksimum terukur 6, 4 dari 44 fungsi batas atas). Kelompok `rust-fixture` gagal di coverage (69/77), CRAP lulus. Belum dijalankan di GitHub.

Angka terkini = run `candidate.yml` uji2 (`7596f95`). QA-05 atas `6a8a773`: 05-A..05-L lulus.

| Pemeriksaan | Awal (`main` 9febd1a + S0-05) | Terkini (run uji2) |
|---|---|---|
| Rust coverage | **gagal 0/6** (fn main kedua launcher) | **gagal** 119/291 (kode S0-07) |
| Rust CRAP | lulus | **gagal**, maksimum 90 |
| Rust mutation | 2 lolos | **terbuka**: 45/71 tertangkap, 18 lolos |
| TS coverage | lulus 138/142 | lulus 150/153 |
| TS CRAP | **gagal** (`DateGrid.tsx:87`) | lulus |
| TS mutation | terbuka | **terbuka**: 395/502 tertangkap, 99 lolos, 7 timeout |
| Duplikasi | terbuka | **terbuka**: 1 (kalibrasi S0-04) |
| Tes database S0-04 | lulus | lulus |
| Smoke E2E | belum didukung | lulus |

Kedua temuan yang diminta dicatat T1 (`DateGrid.tsx:87` dan launcher 0/6) sudah tertangani. Uji proses launcher hanya untuk stub; setelah API hidup (S0-07) harus diganti dengan uji start/stop tertib. cargo-llvm-cov menggabungkan profil biner anak sendiri (`LLVM_PROFILE_FILE` per proses); laporan menyebut `revisi` git, `pohonKotor` dan `hashPohon`.

**`candidate.yml` merah** (dua run) dan akan tetap merah sampai temuan ditutup. Belum ada mekanisme menandai mutant ekuivalen atau duplikasi yang disengaja; itu perlu keputusan sebelum Sprint 1. Jumlah timeout Stryker berbeda antarrun (angka lolos dan tertangkap ikut bergeser), jadi bandingkan per mutant, bukan per total.

### Sesudah S0-07 di-merge (lokal, gate Rust)

Tabel di atas memakai kode sebelum S0-07. Pada `424a6c5`:

| Pemeriksaan | Hasil |
|---|---|
| Coverage Rust | **gagal**: 119/291 |
| CRAP Rust | **gagal**: maksimum terukur 90; 4 dari 50 fungsi dinilai batas atas (2). Di atas 10: `database.rs` `session` 42 dan `schedule` 20; `fixture.rs` `smoke_connection` 20, `ensure_smoke_database` 12, `seed` 90; `launchers/api` `serve` 20; `launchers/api-test` `main` 20 dan `run` 72 |
| Mutation Rust | **terbuka**: 45/71 tertangkap, 18 lolos, 8 gagal kompilasi |
| Smoke E2E | lulus |

Sebagian kode itu hanya dijalankan oleh tes database atau smoke, yang tidak ikut pengukuran coverage. Belum ditriase; tidak diperbaiki di kartu ini. Uji proses `launchers/api` kini memeriksa dua jalur keluar (fixture ditolak, `DATABASE_URL` kosong). Start/stop tertib server yang mendengarkan **belum diuji**; API belum menangani sinyal berhenti.

## Run kedua di GitHub: `kandidat-s0-uji2`, commit `7596f95`

| Run | URL | Hasil |
|---|---|---|
| `pr.yml`, push | https://github.com/lykim/leave-calendar/actions/runs/51056430979 | sukses |
| `pr.yml`, pull_request #1 | https://github.com/lykim/leave-calendar/actions/runs/51056438927 | sukses |
| `candidate.yml` | https://github.com/lykim/leave-calendar/actions/runs/51056440205 | **gagal pada gate kualitas** |

| Gate | Status | Angka (dari artefak `bukti-7596f95…`) |
|---|---|---|
| Build, lint, arch-check, kontrak, tes (termasuk fixture) | lulus | |
| Kalibrasi alat | lulus | 85 s |
| Coverage Rust | **gagal** | 119/291 (40,9%) |
| CRAP Rust | **gagal** | maksimum terukur 90; 8 fungsi di atas 10; 4 dari 50 dinilai batas atas |
| Coverage TypeScript | lulus | 150/153 (98,0%) |
| CRAP TypeScript | lulus | maksimum 9 |
| Mutation Rust | **terbuka** | 45/71 tertangkap, 18 lolos, 8 gagal kompilasi |
| Mutation TypeScript | **terbuka** | 395/502 tertangkap, 99 lolos, 7 timeout, 1 gagal kompilasi; daftar lolos sama dengan run pertama |
| Duplikasi | **terbuka** | 1 temuan, sama dengan run pertama |
| Tes database S0-04 | lulus | 17 tes |
| Identitas bukti, build produksi api | lulus | |
| Smoke E2E | lulus | pertama kali di Linux |

Angka Rust sama dengan eksekusi lokal. Temuan CRAP, coverage dan mutation Rust berasal dari kode S0-07 dan **belum ditriase**; perlu pemilik.

Laporan run ini mencatat `pohonKotor: true`. Salah satu penyebabnya pasti: `jalankan.mjs` menulis ulang `hasil-mentah.json` yang dikomit sebelum gate produksi mengukur. Pengikatan bukti memakai `hashPohon` per kelompok sehingga tidak terpengaruh, tetapi penanda itu jadi tidak bisa dipakai untuk mendeteksi perubahan lain. Belum diperbaiki.

## Run pertama di GitHub (run 51043697325, commit `c978819`)

Dicocokkan dengan artefak run (`typescript-mutasi.json`, `ringkasan-kandidat.json`, `duplikasi.json`; unduh dari halaman run). Tes kalibrasi PostgreSQL lulus (44,3 s), identitas bukti dan build produksi api lulus, smoke E2E belum didukung pada revisi itu.

| Pemeriksaan | Hasil |
|---|---|
| Build, lint, arch-check, kontrak, tes | lulus |
| Kalibrasi alat | sesuai harapan |
| Coverage+CRAP Rust dan TypeScript | lulus |
| Mutation Rust | 2/2 tertangkap |
| Mutation TypeScript | **terbuka**: 395/502 tertangkap, 99 lolos, 7 timeout, 1 gagal kompilasi |
| Duplikasi | **terbuka**: 1 temuan |
| Pipeline | exit 1 |

## Triase temuan terbuka

Tidak ada yang diperbaiki di kartu ini. Daftar di bawah dicocokkan dengan artefak GitHub (99 lolos, 7 timeout): semua 84 mutant lolos pada run lokal ada di sana, dan 15 sisanya di lokal berstatus timeout (13 di `tanggal.ts`, 2 di `navigasi.ts`). Nomor baris mengacu pada `c978819`. Pengelompokan dari pembacaan sumber, **belum dibuktikan per mutant**, jadi "kemungkinan ekuivalen" belum boleh dipakai untuk menutup temuan.

| Prioritas | Lokasi | Celah tes | Usulan pemilik |
|---|---|---|---|
| Tinggi | `CalendarPage.tsx` 117–118 (`inMonth`) | Jadwal di batas atau melintasi bulan tidak diuji; pesan "tidak ada libur" bisa salah | S0-06 |
| Tinggi | `api/client.ts` 12–21 | `createAndroidClient` tidak diuji, termasuk `credentials: omit` (terkait ADR-008) | S0-06 atau kartu Android |
| Tinggi | `MonthNav.tsx` 5, 12 | Label tombol bulan sebelumnya dan klik tombol berikutnya tidak diasersi | S0-06 |
| Sedang | `CalendarPage.tsx` 21–29 (`isDate`, `isMonth`) | Respons cacat (item `null`, tanggal berekor) tidak diuji | S0-06 |
| Sedang | `CalendarPage.tsx` 60–99, 112 | Syarat 200, visibilitas, pelepasan listener, balapan setelah offline, pindah bulan, fokus setelah coba lagi | S0-06 |
| Sedang | `DateGrid.tsx` 21–75; `CalendarState.tsx` 38–39 | Sel aktif awal dan pengelolaan fokus keyboard | S0-06 |
| Sedang | `DayDetail.tsx` 9, 12; `DateCell.tsx` 27 | Penanda "Hari ini", `aria-current`, pesan tanggal kosong | S0-06 |
| Sedang | `ui/navigasi.ts` 38–39 | Batas sel pertama dan terakhir bulan (`<` vs `<=`, `>` vs `>=`) tidak diasersi; mungkin ekuivalen | S0-06 |
| Rendah | `ui/tanggal.ts` 7–10 (nama hari dan bulan) | String nama tidak diasersi satu per satu | S0-06 |
| Rendah | `Icon.tsx`; string kelas di `CalendarState.tsx` | Tampilan dekoratif; usul dicatat sebagai diterima setelah ditinjau | reviewer |
| Rendah | `main.tsx` 8 | Titik masuk dengan tanggal sintetis sementara | hilang saat tanggal datang dari server |
| Kemungkinan ekuivalen | `CalendarPage.tsx` 51 (`--latest.current`) | ID tetap unik walau menurun | reviewer |

7 mutant timeout di GitHub belum ditriase (artefak hanya menyimpan jumlahnya, bukan lokasinya).

**Duplikasi** `backend/calibration/src/app_local.rs:3-12` ↔ `flow.rs:4-13`: import, tanda tangan `publish` dan `lock_scope`. Kedua berkas sengaja memisahkan jalur lokal dan lintas modul pada kalibrasi S0-04, bukan kode produksi. Usul: terima sebagai disengaja; perlu persetujuan reviewer.

## Biaya waktu (Windows 11, lokal, cache sudah hangat)

| Langkah | Detik |
|---|---|
| Pipeline PR seluruhnya | sekitar 30 |
| Kalibrasi alat (mutation Rust kalibrasi sekitar 290) | 339–394 |
| Mutation TypeScript produksi | 239–251 |
| Mutation Rust produksi (stub) | 12–18 |
| Tes database (termasuk Compose) | 14–50 |
| Coverage+CRAP Rust / TypeScript | 5–11 / 9–14 |
| Duplikasi | 2–3 |
| Pipeline kandidat seluruhnya | sekitar 12 menit |
| Pasang rust-code-analysis-cli (sekali) | sekitar 150 |

Runner GitHub tanpa cache akan lebih lama; belum diukur.
