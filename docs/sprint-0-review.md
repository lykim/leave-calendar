# Sprint 0 · Agenda Sprint Review

**Pemilik: T1 · Disusun 23 Desember 2026 atas keputusan PO menarik Sprint Review lebih awal dari 4 Januari 2027.**

| Acuan | Nilai |
|---|---|
| Kandidat yang didemokan | `kandidat-s0-uji5` = `147dc7291e6780d361b7bf105fa89b1691a40c6b` · OpenAPI 0.2.1 · [Run CI 51177396640](https://github.com/lykim/leave-calendar/actions/runs/51177396640) lulus 31/31 langkah |
| Bukti CI | Artefak `bukti-147dc72…` dari run tersebut: `ringkasan-kandidat.json`, `rust.json`, `rust-fixture.json`, `typescript.json`, `*-mutasi.json`, `duplikasi.json`, `smoke/`, `smoke-instrumentasi/`, `profil-smoke/` |
| Papan dan catatan sprint | [docs/sprint-0.md](sprint-0.md) (milik T2) · [rencana teknis](sprint-0-plan.md) (milik T1) |
| Lampiran bukti T2 | [sprint-0-bukti.md](sprint-0-bukti.md): bukti yang dibuka sebelum demo, panduan bukti per kartu, batas yang disampaikan ke PO |
| Usulan waktu | **24 Desember 2026**, durasi 60 menit. PO menetapkan jam. |
| Peserta | PO (pemutus), T1 (koordinator teknis, pembawa demo), T2 (penyusun AC, pembaca bukti) |
| Aturan | Keputusan Done per kartu dipisah dari keputusan rilis. Sprint 0 tidak mencakup deployment. Bukti yang ditunjukkan harus berasal dari revisi kandidat yang sama. |

## Prasyarat sebelum sesi (T1, H-1)

1. Docker Desktop berjalan. Saat ini daemon tidak aktif setelah restart mesin; PO atau T1 menyalakannya sebelum sesi.
2. Checkout bersih kandidat ke folder terpisah agar tidak tercampur worktree kerja:
   ```
   git clone https://github.com/lykim/leave-calendar ../calendar-demo
   cd ../calendar-demo && git checkout kandidat-s0-uji5
   ```
3. Build biner produksi dan bukti fitur fixture tidak ikut (07-D):
   ```
   cd backend && cargo build -p launcher-api --locked && cargo tree -p launcher-api -e features | grep -c test-fixture
   ```
   Hasil `grep` harus 0.
4. Pastikan tidak ada proyek compose smoke lain yang berjalan (`npm run smoke` keluar dengan kode 2 bila ada).
5. Artefak `bukti-147dc72…` run 5 sudah diunduh T1 ke `C:\Ruly Soft Tech\calendar-demo-bukti\` (di luar repo). Buka `ringkasan-kandidat.json` di layar kedua.

## Susunan acara

| Menit | Bagian | Pembawa | Isi |
|---|---|---|---|
| 0–5 | Pembukaan | T1 | Tujuan demo Sprint 0, revisi kandidat, apa yang di luar lingkup (undangan, login nyata, kalender bisnis penuh, rilis). |
| 5–25 | Demo E2E nyata | T1 | Dari checkout bersih: `cd e2e && npm ci && npm run smoke`. Tunjukkan di browser Playwright dan di artefak `CALENDAR_SMOKE_OUT`: 07-A data sintetis dari PostgreSQL tampil lewat API Rust; 07-B nilai diubah lewat SQL, muat ulang, nilai baru tampil tanpa build ulang; 07-C PostgreSQL dihentikan, UI menampilkan kegagalan (503 `UNAVAILABLE`), bukan data lama. Lalu `npm run smoke:07d`: biner produksi menolak start bila `CALENDAR_TEST_FIXTURE` ada. |
| 25–35 | Fondasi visual S0-06 | T1 | Tangkapan layar browser dan WebView Android di `calibration/s0-06/` (memuat, kosong, libur resmi, luar rentang, sentuh tanggal, akses ditolak, koneksi terputus). Navigasi keyboard dan fokus terlihat ditunjukkan langsung di UI yang sedang berjalan dari demo E2E. |
| 35–45 | Gate kualitas menolak contoh cacat | T1, T2 | Dari `ringkasan-kandidat.json`: coverage Rust 213/214, fixture Rust 81/82, TypeScript 153/153; CRAP maksimum terukur Rust 6, TypeScript 9, 4/44 fungsi Rust lewat batas atas ADR-009-E; mutasi Rust 62/72 terbunuh + 10 tak valid, TypeScript 486/502 terbunuh + 16 triase; duplikasi 0 klon. Bukti penolakan: run 4 gagal pada satu langkah dan diperbaiki (fix2), kalibrasi `calibration/s0-05/HASIL.md` menunjukkan gate menolak fixture cacat. |
| 45–50 | Fondasi tim S0-01, S0-02, S0-03, S0-04 | T2 | Ringkas per kartu dari papan: 01-A–D pemulihan sesi (01-D terjadi nyata 23 Desember), 02 build dan arch-check, 03 kontrak tunggal 0.2.1 dengan klien TS yang dihasilkan, 04 konkurensi dan rollback (`calibration/s0-04/HASIL.md`). |
| 50–55 | Keterbatasan yang diungkap | T1 | Lihat bagian berikut. Tidak ada yang disembunyikan dari PO. |
| 55–60 | Keputusan PO | PO | Done per kartu, kembali ke backlog, rekomendasi Sprint 1, tanggal penutupan sprint. |

## Bukti per kartu yang ditunjukkan

| Kartu | AC | Bukti utama | Reviewer independen |
|---|---|---|---|
| S0-01 Sesi dan checkpoint dapat dipulihkan | 01-A–D | Catatan LAB-001 di papan, 01-D pemulihan T1 setelah restart 23 Desember | T2 (01-D), QA-01 |
| S0-02 Build dan batas modul | 02-A–D | `calibration/s0-02/HASIL.md`, arch-check lulus di CI | QA-02 |
| S0-03 Satu kontrak | 03-A–D | `contracts/openapi.json` 0.2.1, `contract:*` lulus di CI, `calibration/s0-03/HASIL.md` | QA-03, QA-07 (0.2.1) |
| S0-04 Konkurensi dan rollback | 04-A–G | `calibration/s0-04/HASIL.md`, tes kalibrasi PostgreSQL lulus di CI | QA-04, QA-fix |
| S0-05 Gate kualitas | 05-A–L | Run 5 31/31, artefak bukti, `calibration/s0-05/HASIL.md` | QA-05, QA-fix2, T2 (fix2) |
| S0-06 Fondasi visual | 06-A–E | Tangkapan layar `calibration/s0-06/`, `HASIL-CRAP.md`, `HASIL-MUTAN.md` | QA-06, QA-07 (F04), QA-fix (triase) |
| S0-07 Demo E2E | 07-A–D | Demo langsung, `calibration/s0-07/HASIL.md`, artefak smoke run 5 | QA-07, QA-fix |

## Keterbatasan yang wajib diungkap

- **P4 (S0-05):** tes gate tidak dapat mendeteksi status yang dipaksa dari dalam `measure.mjs` atau `pipeline.mjs`. Integritas bergantung pada review perubahan `ci/`.
- **ACV-05 (S0-04):** bukti konkurensi memakai alur kalibrasi tiruan, belum pada core dan flow produksi. Backlog Sprint 1.
- **Dua entri triase usang (S0-06):** mutan `tanggal.ts` 23:20 dan 58:50 bergantung urutan tes. Entri dipertahankan sengaja; pembersihan menunggu tes dibuat independen urutan dan dikonfirmasi lewat CI penuh.
- **Batas atas CRAP (ADR-009-E):** 4 dari 44 fungsi Rust tidak punya rekaman coverage dan dinilai lewat batas atas, bukan pengukuran. Disetujui PO 23 Desember.
- **npm audit:** frontend 10 kerentanan dependensi (5 tinggi), contracts beberapa di dependensi dev. Belum ditangani; Sprint 1.
- **Android (S0-06):** bukti WebView memakai emulator dan dev server. APK dengan aset terbundel belum memuat data sampai transport native Bearer tersedia (Sprint 1). TalkBack baru diuji sebagian.
- **Belum ada:** statement timeout basis data, penjaga variabel lingkungan untuk worker, pembedaan kode keluar build 2 vs 1, rincian TalkBack.
- **Langkah instrumentasi smoke** baru lulus di CI pada run 5; run 3 dan 4 gagal karena `.gitignore` dan batasan bake Compose. Uji lokal sebelumnya tidak setara dengan CI.
- **Kuota per tugas** agen tidak tersedia untuk dilaporkan.

## Keputusan yang diminta dari PO

1. Done atau kembali ke backlog untuk masing-masing S0-01 sampai S0-07.
2. Penutupan Sprint 0 pada tanggal review, atau tetap 4 Januari 2027.
3. Prioritas awal Sprint 1 dari backlog: ACV-05 produksi, npm audit, deterministik urutan tes, VPS dan deployment (ditunda dari Sprint 0), kontrak undangan dan login.
4. Konfirmasi bahwa keputusan rilis tidak dibuat pada review ini.
