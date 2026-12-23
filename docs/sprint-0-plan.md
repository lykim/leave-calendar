# Sprint 0 · Rencana teknis

**Rencana teknis T1 · Sprint 0 dibuka oleh PO pada 22 Desember 2026**

Keputusan PO saat pembukaan: penyedia Git dan CI adalah GitHub (repositori di akun PO, GitHub Actions sebagai runner). Pengembangan berjalan lokal dahulu; VPS dan deploy Compose+Caddy (ADR-010) ditunda ke sprint berikutnya. Kartu yang menyentuh hosting hanya memverifikasi pada image Docker lokal yang sama dengan rencana hosting.

Dokumen ini milik T1 dan melengkapi [docs/sprint-0.md](sprint-0.md) milik T2. Sprint 0 memuat PBI dan acceptance criteria di sana. Di sini: dependensi, urutan eksekusi, pendekatan teknis per kartu, pilihan alat yang harus divalidasi, lingkungan, protokol checkpoint dan risiko. Acuan tetap [ADR-001](adr-001.md) sampai [ADR-011](adr-011.md), [audit lintas konteks](audit-lintas-konteks.md), [audit arsitektur](audit-arsitektur.md) dan [agent-collaboration revisi 4](agent-collaboration.md).

| Acuan | Nilai |
|---|---|
| Revisi awal | `main` pada `7442670` |
| Kontrak acuan | [OpenAPI 0.2.0](../contracts/openapi.json), operasi `getMyOfficialCalendar`, skema `additionalProperties: false` pada `PersonalMonth`, `PersonalSchedule`, `Error` |
| Hasil Sprint 0 | Checkout bersih dapat dibangun, gate CI terbukti menolak contoh cacat, satu jalur nyata browser → API → PostgreSQL, satu eksperimen Herdr terdokumentasi |
| Bukan hasil Sprint 0 | Fitur bisnis, kontrak undangan dan login, deployment produksi, pengukuran kapasitas 2 GB |

## Dependensi dan gelombang eksekusi

```text
S0-01 Herdr ──────────────────────────────────────────┐ (mandiri)
S0-02 skeleton ──┬─► S0-04 Postgres X-01 + outbox      │
                 ├─► S0-05 quality gate + Lunox        │
                 └─► S0-07 smoke E2E ◄── S0-06 token + kalender ◄── S0-03 kontrak + mock
S0-03 kontrak + mock ── paralel dengan S0-02
```

| Gelombang | Kartu | Dapat paralel | Prasyarat masuk |
|---|---|---|---|
| 1 | S0-02, S0-03, S0-01 | Ya, tiga pelaksana berbeda | Revisi awal, kontrak 0.2.0 |
| 2 | S0-04, S0-05, S0-06 | Ya | S0-02 untuk 04 dan 05; S0-03 untuk 06 |
| 3 | S0-07 | Ya, paralel dengan S0-05 setelah S0-02, S0-04 dan S0-06 terintegrasi (keputusan T1/T2 22 Des 2026) | S0-02, S0-04 (pola unit kerja), S0-06 (UI kalender); `launchers/api-test` dibuat di S0-07 |

S0-01 berjalan di gelombang 1 karena hasilnya menentukan apakah gelombang 2 memakai sesi Herdr terpisah atau subagent. Jika S0-01 gagal, gelombang 2 tetap berjalan dengan subagent dalam sesi T1 dan dicatat sebagai keterbatasan.

## Pendekatan teknis per kartu

### S0-01 · Herdr, worktree dan checkpoint

- Worktree uji: `git worktree add ../calendar-wt-lab001 -b lab/lab-001` dari `7442670`. Dihapus setelah kartu selesai.
- Peluncuran: `hc run --bg --name lab-001 --cwd <worktree> claude --model sonnet -n lab-001`. Catat ID dari `hc ls`, bukan asumsi. Tugas pertama baca saja: laporkan versi `info.version` di `contracts/openapi.json`.
- Komunikasi: `hc send <t>`, lalu `hc keys <t> enter` bila `started:false`, `hc wait <t>`, `hc read <t> --lines N`. Pola ini terbukti pada t2 dan menjadi standar di CLAUDE.md nanti.
- Checkpoint: kartu di `docs/sprint-0.md` menyimpan ID terminal, revisi, pemilik tugas dan hasil. Restart diuji dua arah: sesi Sonnet dihentikan lalu dimulai ulang (01-B), dan T1 memverifikasi hasil dari kartu tanpa mengulang tugas.
- 01-C: minta sesi melakukan tindakan yang memicu prompt izin (misalnya menulis file). Catat prompt sebagai hambatan. Tidak ada `--dangerously-skip-permissions` dan tidak ada auto-approve.
- Penghentian hanya oleh PO atau T1, dicatat di kartu dengan alasan.

### S0-02 · Skeleton dan batas modul

- Backend Rust sebagai Cargo workspace. Satu crate per modul core (`core/organization`, `core/identity_access`, … , `core/leave_calendar`, `core/notification`, `core/flows`), crate `adapters/http`, `adapters/persistence`, `adapters/messaging`, dan dua biner `launchers/api`, `launchers/worker`. Batas modul ditegakkan pertama oleh visibilitas crate: modul core hanya mengekspor `contracts` dan `application`; `domain`, `outport` dan repository privat.
- Uji arsitektur: pemeriksaan dependensi antar-crate dari `cargo metadata` (skrip kecil di CI) menolak (a) core bergantung pada adapters atau framework, (b) siklus antar-crate core termasuk melalui kontrak baca, (c) flows memakai item di luar `application`. Ini menjawab 02-B sampai 02-D tanpa alat pihak ketiga; `cargo-deny` dipertimbangkan hanya untuk lisensi dan advisories.
- Frontend: Vite + React + TypeScript di `frontend/`, Capacitor dengan proyek Android untuk build uji debug. `dependency-cruiser` menegakkan arah impor `src/api → src/<fitur> → src/ui`, bukan sebaliknya.
- Contoh cacat untuk 02-B sampai 02-D dibuat sebagai fixture kalibrasi terpisah (branch atau direktori `calibration/`), bukan di kode produksi, lalu dibuktikan ditolak.

### S0-03 · Kontrak sebelum server

- Lint dan diff: `redocly lint` atau `spectral` untuk validasi, `oasdiff` untuk perubahan memutus terhadap revisi yang didukung.
- Tipe dan client: `openapi-typescript` dan `openapi-fetch` dari revisi kontrak terkunci. Mock: server mock dari `examples` kontrak (misalnya Prism) dengan validasi respons; 03-C dan 03-D harus gagal karena `required` dan `additionalProperties: false` sudah ada di skema.
- Sisi Rust: tipe DTO ditulis manual di `adapters/http` sesuai ADR-004-D. Uji dua arah di CI: contoh request kontrak dikirim ke handler, respons aktual divalidasi terhadap skema; uji negatif menghapus field wajib untuk membuktikan validator bekerja. Server Sprint 0 hanya melayani `getMyOfficialCalendar` dari fixture uji; perilaku bisnis menyusul Sprint 1.
- Privasi contoh: lint khusus menolak nama orang nyata, tanggal peer, atau field saldo di `examples`.

### S0-04 · Konkurensi dan komit atomik

- PostgreSQL 16 sementara lewat Docker (testcontainers atau Compose uji), `CREATE EXTENSION btree_gist` wajib berhasil; kegagalannya menjadi temuan ADR-003-A.
- Skema kalibrasi minimal: `team(team_id, version)`, `member(member_id, team_id)`, `schedule(member_id, starts, ends, active)` dengan `no_overlap` DEFERRABLE, `command`, `outbox_event`, `outbox_task`. Ini contoh terisolasi, bukan migrasi produksi.
- Port unit kerja di Rust: `UnitOfWork::lock_scope(policy, teams, members)` lalu operasi modul menerima handle transaksi yang sama (satu koneksi, satu task Tokio). 04-A/04-B: dua koneksi, koneksi kedua memakai `pg_sleep`/barrier eksplisit sampai koneksi pertama memegang kunci, bukti berupa `pg_locks` atau waktu tunggu terukur, baca ulang dalam statement terpisah setelah kunci.
- 04-C sampai 04-F: peta konsumen di lapisan aplikasi dipasang pada penyelesaian unit kerja untuk jalur lokal dan flows (ACV-05). Benturan tertunda 04-E memakai `SET CONSTRAINTS no_overlap DEFERRED` dan memastikan `23P01` pada commit membatalkan outbox juga.
- Tambahan opsional bila waktu ada: 04-G komit ambigu dengan `command_id` yang sama dan isi berbeda ditolak (ADR-006-C).

### S0-05 · Kalibrasi gate kualitas dan Lunox

| Kelompok | Coverage baris | Kompleksitas untuk CRAP | Mutation | Duplikasi |
|---|---|---|---|---|
| Rust | `cargo-llvm-cov` dengan ekspor JSON per fungsi | `rust-code-analysis` (CC per fungsi) atau Lunox bila valid | `cargo-mutants` | Lunox Duplicate, pembanding `jscpd` mode Rust |
| TypeScript/TSX | `vitest --coverage` (v8/istanbul) | ESLint `complexity` per fungsi | Stryker | `jscpd` |
| Native (Kotlin adapter) | Inventaris; bila kosong catat tanpa persentase | — | — | — |

- CRAP dihitung oleh skrip kecil milik repo dari dua masukan mentah (CC per fungsi, coverage baris per fungsi), bukan dari skor bawaan alat. Kalibrasi 05-F/05-G memakai fungsi kontrol CC 10 dan 100 baris: 100 tercakup → 10 lulus; 99 → 10,0001 gagal. Titik validasi utama: apakah coverage *per fungsi* benar-benar tersedia dari llvm-cov dan v8; bila hanya per file, ambang CRAP tidak terukur dan ini menjadi temuan untuk PO.
- Pemicu: workflow CI dipisah menjadi `pr.yml` (build, lint, arch, kontrak, unit, integrasi ringan) dan `candidate.yml` (coverage, CRAP, mutation, duplikasi, E2E) yang hanya berjalan pada tag kandidat. 05-A sampai 05-C dibuktikan dari log kedua workflow.
- Lint diff ADR-009 pada PR: tolak `#[ignore]`, `.skip`, `xit`, `it.only`, pragma pengecualian coverage dan pembaruan snapshot tanpa label reviewer. Saya usulkan ini menjadi 05-K di AC T2.
- Lunox: jalankan pada paket kalibrasi, bandingkan dengan hitungan manual untuk skor tepat 10, di atas 10 dan di bawah 30, dua fungsi mirip, satu mutant lolos, laporan usang. Keputusan pemakaian dicatat di kartu sesuai ADR-011-D.

### S0-06 · Token dan kalender pribadi

- Token sebagai CSS custom properties satu file (`frontend/src/ui/tokens.css`): warna permukaan, teks, fokus, status dengan padanan ikon atau label agar tidak bergantung warna; tipografi bulan, tanggal, rincian; spasi sel dan area sentuh minimum 44 px.
- Komponen hanya: navigasi bulan, grid tanggal, penanda status, panel detail pribadi, keadaan memuat, kosong, akses ditolak, koneksi terputus. Tidak ada pustaka komponen umum.
- Data dari mock S0-03. Bukti: tangkapan layar browser dan WebView Android debug, navigasi keyboard, fokus terlihat, label status terbaca pembaca layar.
- Skill `frontend-design` dipakai sekali sebelum implementasi untuk fondasi visual (sesuai agent-collaboration).

### S0-07 · Smoke E2E

- Fixture uji hidup hanya di crate `launchers/api-test`, yang mengaktifkan feature Cargo `test-fixture` pada adapter persistence. Biner `launchers/api` dikompilasi tanpa feature itu sehingga kode fixture tidak ada di produksi. Untuk 07-D, `launchers/api` menolak start bila variabel `CALENDAR_TEST_FIXTURE` ada di lingkungan (daftar tolak eksplisit), agar penolakan dapat diuji, bukan sekadar "tidak dikenal".
- Fixture menyiapkan satu anggota sintetis, satu jadwal resmi dan satu sesi web (cookie `__Host-calendar`) di basis data sementara, karena `getMyOfficialCalendar` memerlukan sesi (ADR-008). Karena menyentuh tabel sesi, kartu ini sensitif dan sudah ditandai QA pra-Siap oleh T2.
- Playwright menjalankan 07-A dan 07-B dalam satu demo: nilai unik pertama tampil, ganti nilai lewat SQL langsung, muat ulang, nilai baru tampil tanpa build ulang. 07-C menghentikan container PostgreSQL dan memastikan UI menampilkan kegagalan, bukan data lama (TD-CAL-07).
- Mock jaringan dimatikan di browser; respons API tersaring (tanpa cookie) disimpan sebagai artefak.
- HTTPS lokal: smoke berjalan di balik Caddy dengan sertifikat lokal (`tls internal` atau mkcert) agar cookie `__Host-calendar` dengan atribut Secure benar-benar diuji; Playwright memakai sertifikat tepercaya itu, bukan `ignoreHTTPSErrors`.
- Pemeriksaan biner produksi di CI: `cargo build -p launcher-api --locked` tanpa feature apa pun, lalu `cargo tree -p launcher-api -e features` harus tidak memuat `test-fixture`; `cfg(feature)` bersifat lokal per crate, sehingga penjaga kompilasi di launcher tidak melihat feature yang aktif di `adapters/persistence`; karena itu pemeriksaan utama adalah `cargo tree` pada graf produksi, ditambah uji negatif CI yang sengaja mengaktifkan feature pada adapter dan harus membuat pemeriksaan gagal. Hanya `launchers/api-test` yang boleh mengaktifkan feature itu.

## Sprint Review

- PO memutuskan pada 23 Desember 2026 menarik Sprint Review lebih awal dari 4 Januari 2027. Agenda, prasyarat, bukti per kartu dan keterbatasan yang diungkap ada di [sprint-0-review.md](sprint-0-review.md). Usulan waktu 24 Desember 2026, PO menetapkan jam.

## Lingkungan dan CI

- Penyedia Git dan CI: GitHub, keputusan PO 22 Desember 2026. Dua workflow GitHub Actions `.github/workflows/pr.yml` dan `candidate.yml`; skrip pemeriksaan tetap agnostik dan dipanggil dari workflow tipis. Runner berada di luar VPS sesuai ADR-010-B.
- Lokal dahulu: tidak ada VPS, domain, atau deploy pada Sprint 0. Database memakai Docker PostgreSQL 16 lokal, HTTPS lokal memakai Caddy `tls internal` atau mkcert. Remote GitHub: `https://github.com/lykim/leave-calendar` (repo PO, dibuat 22 Desember 2026, `main` didorong pada hari yang sama). Branch kartu didorong oleh T1 saat dibutuhkan CI; `main` lokal dan `origin/main` harus sama setiap kali T1 mencatat integrasi.
- Toolchain dipin: Rust stable terbaru saat Sprint 0 dibuka, Node LTS, Java untuk build Android, PostgreSQL 16 Alpine, versi dicatat di `rust-toolchain.toml`, `.nvmrc` dan dokumen hasil.
- Tanggal perusahaan sintetis 2027-03-10 dan jam uji terkendali lewat port `Clock` di core; tidak ada `Utc::now()` di domain.

## Protokol checkpoint dan restart

1. Setiap kartu mencatat revisi dasar, revisi terakhir ditinjau, ID terminal atau subagent, dan pemilik tugas di `docs/sprint-0.md`.
2. Pelaksana bekerja di worktree sendiri pada branch `s0/<kartu>`; commit kecil, tanpa rewrite history; integrasi ke `main` lewat merge yang direview.
3. Setelah restart, T1 membaca kartu dan `git log` branch kartu sebelum mengirim tugas baru. Tidak ada pengulangan tugas hanya karena percakapan hilang (ADR-011).
4. Perubahan kontrak selama Sprint 0 harus kembali ke T1 dan ditinjau T2 sebelum tipe dan mock dibangkitkan ulang (ACM-03).

## Risiko dan keputusan terbuka

| Risiko | Dampak | Mitigasi atau keputusan |
|---|---|---|
| Coverage per fungsi tidak tersedia dari llvm-cov atau v8 | CRAP ≤ 10 tidak terukur sesuai ADR-009-E | Validasi pertama di S0-05; bila gagal, laporkan ke PO dengan opsi granularitas |
| `btree_gist` tidak tersedia di hosting target | ADR-003-A memicu tinjauan ulang | Verifikasi di S0-04 pada image yang sama dengan rencana hosting |
| Sesi Herdr memerlukan prompt izin manusia | Pelaksana paralel terhambat | 01-C mencatat kebutuhan `--allowedTools` minimal untuk tugas baca; keputusan PO sebelum Sprint 1 |
| Build Android menambah waktu CI dan RAM | Gate PR melambat | Build Android hanya pada perubahan `frontend/android` atau shared, sesuai ADR-009 |
| ~~Penyedia Git dan CI belum dipilih~~ Selesai: GitHub (PO, 22 Des 2026) | — | Workflow dibuat di S0-05 sebagai GitHub Actions |
| VPS ditunda, hosting target belum ada | Verifikasi `btree_gist` dan backup fisik (ADR-003, ADR-010) tidak bisa diuji di hosting nyata | Uji pada image `postgres:16-alpine` lokal; ulangi verifikasi singkat saat VPS tersedia |

## Catatan review T1 atas AC T2 (sprint-0.md)

Hasil review silang pertama. Tidak ada perubahan yang saya buat pada `sprint-0.md`.

1. **S0-07 fixture.** 07-D menyatakan launcher produksi "menolak" konfigurasi fixture. Agar dapat diuji, usul rumusan: biner produksi tidak memuat kode fixture (feature Cargo) **dan** gagal start bila variabel fixture ada. Tambahkan skenario bahwa fixture membuat sesi uji hanya di basis data sementara dan tidak pernah di skema produksi; ini sumber sensitivitas kartu.
2. **S0-07 07-A.** Operasi memerlukan sesi; AC perlu menyebut bahwa sesi berasal dari fixture, bukan login, agar reviewer tidak menganggapnya bypass autentikasi.
3. **S0-05 kalibrasi.** Aritmetika 05-F/05-G benar. Tambahkan asumsi eksplisit "coverage per fungsi tersedia" sebagai prasyarat dan kasus gagal bila alat hanya memberi per file. Usul 05-K: lint diff menolak `#[ignore]`, `.skip`, `it.only`, pragma pengecualian coverage dan pembaruan snapshot tanpa label reviewer (ADR-009).
4. **S0-04.** 04-C/04-D mengasumsikan tepat dua konsumen terdaftar; sebutkan peta konsumen kalibrasi secara eksplisit di Background. Usul 04-G opsional untuk komit ambigu ADR-006-C.
5. **S0-01 01-B.** "Restart" perlu disebut dua arah: sesi pelaksana dan sesi T1.
6. **S0-02 02-C.** Konsisten dengan ADR-002 butir 5 (siklus termasuk query). Tidak ada perubahan.
7. **S0-03.** Skema kontrak sudah `additionalProperties: false` dan `required` lengkap, jadi 03-C dan 03-D dapat dibuktikan tanpa perubahan kontrak.

Revisi AC T2 pada `95f30e8` menindaklanjuti butir 1 sampai 5: 01-B/01-D memisahkan restart pelaksana dan T1, 04-C/04-D menyebut peta kalibrasi dua konsumen, 04-G opsional, 05-K lint diff, 05-L coverage per fungsi wajib, 07-D build produksi terpisah tanpa feature `test-fixture`. Dua permintaan balik T2 sudah masuk ke S0-07 di atas: pemeriksaan feature biner produksi di CI dan cookie Secure lewat HTTPS lokal.
