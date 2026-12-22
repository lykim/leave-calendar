# S0-07 · Rencana uji smoke E2E terintegrasi

Pelaksana: e2e-007 (Sonnet). Dasar `9febd1a`, branch `s0/S0-07`. Status: revisi atas tinjauan QA-07 terhadap `4870e1a` (W1–W6); **menunggu konfirmasi QA-07**. Kode fixture, sesi, dan `api-test` belum dibuat.

Acuan: `docs/sprint-0.md` S0-07 (07-A..07-D), `docs/sprint-0-plan.md`, ADR-004, ADR-005, ADR-008, ADR-009, TD-CAL-07, kontrak 0.2.0.

## 1. Arsitektur smoke

```text
host: e2e/smoke.mjs + Playwright test runner
  |  docker compose (seed, SQL, stop/start PostgreSQL)      ws 127.0.0.1:<acak>
  v                                                               |
+-- jaringan compose (proyek unik per run) ------------------+    v
| browser (image Playwright, `playwright run-server`) -------+----+
|    | https://calendar.test                                 |
|    v                                                       |
| caddy (tls internal): /me/* -> api:8080 ; lainnya -> dist  |
|    v                                                       |
| api (launcher-api-test)  -+-> postgres:16-alpine         |
| api-prod (launcher-api)  -+   (calendar-prod.test)       |
+------------------------------------------------------------+
```

Alasan semua di container:

- Caddy dan mkcert tidak terpasang di mesin ini.
- CA lokal hanya dipercaya di **container browser yang dibuang**: `root.crt` (tanpa kunci privat) disalin dari Caddy lalu diimpor ke NSS dengan `certutil`. Trust store host tidak diubah, `ignoreHTTPSErrors` dan `--ignore-certificate-errors*` tidak dipakai.
- `calendar.test` diteruskan ke API uji, `calendar-prod.test` ke biner produksi (dibangun di image dengan perintah `cargo build -p launcher-api` tersendiri).
- Satu-satunya port yang dibuka adalah websocket browser di loopback. PostgreSQL (`trust`, data sintetis) dan API uji tidak terjangkau dari luar.

**Risiko yang diuji paling dahulu:** Chromium Playwright di Linux harus membaca CA dari NSS. Kontrol negatif, **dijalankan tiap run**: sebelum impor, navigasi wajib gagal `ERR_CERT_AUTHORITY_INVALID`; sesudah impor wajib berhasil. Bila Chromium tidak membacanya, saya berhenti dan lapor T1, bukan melonggarkan TLS.

Image dipin dengan digest, `playwright` npm dipin 1.66.1 sama dengan versi image.

## 2. Kode

| Letak | Isi |
|---|---|
| `core/identity_access` | operasi autentikasi sesi web (token -> anggota atau tidak ada), port repository sesi |
| `core/leave_calendar` | operasi "jadwal resmi milik anggota pada bulan", port repository jadwal |
| `adapters/persistence` | implementasi SQLx kedua port, `migrations/`; modul `fixture` hanya di bawah `cfg(feature = "test-fixture")` |
| `adapters/http` | router `GET /me/calendar/official`, DTO manual (ADR-004-D) |
| `launchers/api` | lib perakitan + biner produksi. Lib hanya menerima **konfigurasi** (URL database, alamat dengar); auth, repository, dan clock dirakit di dalam dan tidak dapat diganti pemanggil |
| `launchers/api-test` | subperintah `seed` dan `serve`, **keduanya** menolak kecuali `CALENDAR_TEST_FIXTURE=1` dan nama database berawalan `calendar_smoke`; memakai perakitan yang sama dari `launchers/api`; satu-satunya yang mengaktifkan `test-fixture` |
| `e2e/` | paket npm baru: skrip smoke, compose, Caddyfile, Dockerfile, spesifikasi Playwright |

Application hanya memakai tipe `contracts` dan std; konstruktor di `wiring`. Core tetap tanpa dependensi luar. `arch-check` harus exit 0. Frontend tidak diubah (build produksi Vite dipakai apa adanya).

Dependensi baru: `axum` 0.8, `tokio`, `sqlx` 0.9.1, `serde`/`serde_json`, `sha2` (di adapter dan launcher saja); `@playwright/test`, `ajv` di `e2e/`.

### Perilaku handler

Urutan: kredensial, lalu `month`, lalu baca jadwal.

| Keadaan | Jawaban |
|---|---|
| Tanpa cookie, token tak dikenal, dicabut, idle >= 30 menit, umur >= 12 jam, anggota nonaktif | 401 `UNAUTHENTICATED` |
| Cookie bersama header `Authorization`, atau dua cookie `__Host-calendar` | 401 |
| `month` hilang atau tidak valid | 400 `INVALID_MONTH` |
| Sah | 200 `PersonalMonth`: hanya jadwal anggota pemilik sesi, status resmi, beririsan dengan bulan, urut tanggal mulai |
| Basis data tidak terjangkau | 503 `UNAVAILABLE` (batas tunggu pool 3 detik); sesi tidak dihapus |

Semua jawaban `Cache-Control: no-store`. Token dan cookie tidak pernah ditulis ke log. Waktu untuk kedaluwarsa sesi masuk lewat port `Clock`; tidak ada `Utc::now()` di core.

## 3. Skema minimal (skema Sprint 0, bukan final)

```sql
CREATE TABLE member (member_id uuid PRIMARY KEY, active boolean NOT NULL);
CREATE TABLE official_schedule (
    schedule_id text PRIMARY KEY,
    member_id uuid NOT NULL REFERENCES member,
    starts date NOT NULL, ends date NOT NULL,
    status text NOT NULL CHECK (status IN ('official','cancelled')),
    CHECK (ends >= starts)
);
CREATE TABLE web_session (
    session_id uuid PRIMARY KEY,                 -- ID publik, bukan rahasia
    token_digest bytea NOT NULL UNIQUE,          -- SHA-256; token asli tidak disimpan
    member_id uuid NOT NULL REFERENCES member,
    channel text NOT NULL CHECK (channel = 'web'),
    issued_at timestamptz NOT NULL, last_seen_at timestamptz NOT NULL,
    revoked_at timestamptz
);
```

Penyederhanaan yang disengaja: sesi merujuk anggota langsung (ADR-008 menyebut akun), dan `last_seen_at` tidak diperbarui oleh GET. Keduanya pekerjaan Sprint 1.

## 4. Fixture sesi tanpa bypass autentikasi

1. Runner membuat token acak 32 byte per run.
2. `docker compose exec -T api launcher-api-test seed` menerima token dan nilai lewat **stdin** (bukan argumen atau log).
3. `seed` dan `serve` menolak berjalan kecuali `CALENDAR_TEST_FIXTURE=1` **dan** nama database berawalan `calendar_smoke`. `seed` menjalankan migrasi, mengosongkan tiga tabel, lalu mengisi satu anggota sintetis, satu jadwal resmi, satu sesi web (hanya digest).
4. Playwright memasang cookie `__Host-calendar` (`Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, tanpa `Domain`) di konteks browser. Tidak ada endpoint login atau seeding lewat HTTP.
5. Server memeriksa sesi itu lewat jalur yang sama dengan produksi. Kode handler dan repository tidak punya cabang khusus uji.

Migrasi hanya berisi skema, tanpa satu baris data pun.

Database memakai volume per proyek compose (dibuang `down -v`), bukan tmpfs: tmpfs akan menghapus sesi saat `stop postgres`, padahal 07-C harus membuktikan sesi yang **sama** tetap berlaku sesudah pulih. Setiap tes tetap menunggu PostgreSQL sehat lalu menjalankan `seed` sendiri.

## 5. Mock jaringan dimatikan

- Tidak ada `page.route`, `routeFromHAR`, Prism, atau proxy Vite; yang disajikan adalah hasil `vite build`.
- `serviceWorkers: 'block'`, konteks baru per tes.
- Pengamatan baca-saja `page.on('response')`: status, `fromServiceWorker() === false`, `serverAddr()` ada, TLS diterbitkan CA Caddy.
- Tiap muat halaman harus menambah entri `GET /me/calendar/official` di access log Caddy (jumlah sebelum dan sesudah dibandingkan).
- Nilai jadwal dibuat acak per run, sehingga jawaban statis tidak dapat menebaknya.

## 6. Pemetaan AC ke tes

Nilai yang terlihat: jadwal selalu mencakup hari ini sintetis `2027-03-10`, dengan tanggal mulai (Februari) dan selesai (10–31 Maret) acak. Panel rincian menampilkan "<mulai> sampai <selesai>". Nilai B berbeda dari A pada **kedua** tanggal.

| Tes | Langkah | Lulus bila |
|---|---|---|
| `07-A/B demo` | seed A, muat; `UPDATE` lewat `psql`; muat ulang | A tampil dan sama dengan badan respons; lalu B tampil, A tidak ada lagi |
| `07-A` (mandiri) | seed A, muat | A tampil; respons 200 sesuai skema kontrak (ajv, `additionalProperties: false`) |
| `07-B` (mandiri) | seed A, muat, ubah ke B, muat ulang | B tampil |
| `07-C` muat ulang | seed, pastikan tampil, `docker compose stop postgres`, muat ulang | container `exited`; respons 503 `{"code":"UNAVAILABLE"}`; "Gagal memuat" terlihat; tidak ada grid, rincian, atau "Tidak ada libur resmi" |
| `07-C` tanpa muat ulang | seed, pastikan tampil, stop postgres, picu `visibilitychange` pada halaman yang sama (refetch bulan yang sama) | data yang **tadi tampil hilang** dari DOM; "Gagal memuat"; badan 503 `code: UNAVAILABLE` (bukan 502 dari Caddy); container api tetap berjalan dengan `StartedAt` sama |

Syarat tambahan untuk kedua kasus 07-C (review T2): badan 503 adalah JSON dengan **persis satu** field `code` = `UNAVAILABLE`, juga saat basis data gagal pada pemeriksaan sesi (dibuktikan terpisah dari gagal baca jadwal lewat uji unit handler); baris sesi tidak dihapus atau berubah; sesudah PostgreSQL menyala lagi, "Coba lagi" dengan sesi yang **sama** (tanpa `seed` ulang) berhasil.

Muat ulang saja tidak cukup: DOM baru pasti tidak memuat data lama. Kasus kedua yang membuktikan data lama dibuang. Teardown menyalakan PostgreSQL lagi.

Bukti 07-B "tanpa membangun ulang UI": sidik SHA-256 dan mtime `dist/` sama sebelum dan sesudah, nama aset yang dimuat sama, container api dan caddy tidak di-restart.

Di setiap tes, `context.cookies()` harus menunjukkan cookie host-only (`domain` tanpa titik depan), `path=/`, `secure`, `httpOnly`, `sameSite=Lax`.

### `07-S` · pemeriksaan sesi normal (tambahan di luar AC)

Dijalankan **dua kali**: terhadap API uji dan terhadap biner produksi (data di-`seed` oleh `api-test`).

| Kasus | Harapan |
|---|---|
| Token sah (kontrol) | 200 |
| Tanpa cookie; token tak dikenal | 401; UI "Akses ditolak" |
| Idle: `last_seen_at` > 30 menit lalu, `issued_at` baru | 401 |
| Absolut: `issued_at` > 12 jam lalu, `last_seen_at` baru | 401 |
| Anggota nonaktif | 401 |
| Sesi dicabut | 401 |
| Dua cookie `__Host-calendar` dalam satu permintaan | 401 |
| Token sah hanya sebagai `Authorization: Bearer` | 401 |
| Cookie sah **bersama** `Authorization` | 401 |
| `month` salah | 400 `INVALID_MONTH` |
| Jadwal `cancelled` milik sendiri; jadwal anggota lain | tidak muncul di 200 |
| `document.cookie` | tidak memuat token |

Perubahan keadaan dilakukan lewat SQL. Permintaan dibuat dengan `fetch` di halaman agar melewati TLS yang sama; dua cookie tidak bisa dibuat browser, jadi kasus itu memakai `curl --cacert` di dalam container. Uji unit Rust menutup urutan pemeriksaan handler dengan layanan palsu.

Kontrol kegagalan (sekali, dicatat di HASIL.md, tidak di-commit): handler dibuat menjawab nilai tetap -> 07-A dan 07-B wajib gagal.

## 7. Cara membuktikan 07-D

Berjalan tanpa Docker; hanya cargo dan Node.

Pemeriksa D1–D3 punya tiga hasil yang dibedakan: **bersih**, **terkontaminasi**, **error** (cargo gagal). Error tidak pernah dihitung lulus.

| # | Pemeriksaan | Lulus bila |
|---|---|---|
| D1 | `cargo build -p <launcher> --locked --message-format=json` untuk `launcher-api` **dan** `launcher-worker`; string sentinel fixture dipindai di kedua biner | build berhasil; fitur artefak tidak memuat `test-fixture`; sentinel tidak ada |
| D2 | `cargo tree -p <launcher> -e features --locked` untuk kedua launcher | tidak ada `feature "test-fixture"` |
| D3 | kontrol positif atas `launcher-api-test` | feature **terdeteksi** dan sentinel **ditemukan** di binernya; juga pindai `migrations/`: tidak ada `INSERT`/`COPY` |
| D4 | pada salinan sementara `backend/`: (0) salinan utuh; (a) `launcher-api/Cargo.toml` mengaktifkan feature; (b) `default = ["test-fixture"]` di persistence | (0) bersih; (a) dan (b): cargo **sukses** dan pemeriksa melaporkan **terkontaminasi** |
| D5 | biner **persis dari D1** dijalankan dengan `CALENDAR_TEST_FIXTURE` = `1` dan = kosong, `DATABASE_URL` menunjuk listener TCP milik skrip | exit code khusus `78` dan pesan yang menyebut variabel itu; koneksi dihitung **sesudah proses selesai** = 0 |
| D6 | kontrol D5: biner yang sama tanpa variabel itu | listener menerima koneksi |

Sentinel adalah literal yang benar-benar dipakai fungsi fixture. Ia hanya bukti pelengkap: linker dapat membuang kode yang tidak dipanggil, jadi ketiadaannya tidak menggantikan D1 dan D2.

Pemeriksaan variabel memakai `var_os` (nilai kosong atau bukan UTF-8 tetap ditolak) dan menjadi pernyataan pertama `main`, sebelum konfigurasi DB dibaca.

**Peringatan untuk S0-05:** `cargo build --workspace` menyatukan feature, sehingga `launcher-api` hasil perintah itu dapat memuat kode fixture karena `launcher-api-test` ada di workspace. Artefak produksi **harus** dibangun dengan `-p launcher-api`.

## 8. Antarmuka untuk S0-05

```sh
cd e2e && npm ci
npm run smoke        # TLS, 07-D, 07-A..C, 07-S; ini yang dipanggil CI
npm run smoke:07d    # hanya 07-D; tanpa Docker
```

`npm run smoke` menyiapkan sendiri: `npm ci && npm run build` di `frontend/`, image compose, PostgreSQL, launcher uji, Caddy, browser, Playwright, lalu membersihkan proyek compose.

Prasyarat runner: Docker dengan Compose v2, Node 26.7.0, rustup (toolchain dibaca dari `backend/rust-toolchain.toml`), akses registry image dan paket. Tidak perlu Caddy, psql, sertifikat, atau `playwright install`.

| Variabel (semua opsional) | Bawaan | Arti |
|---|---|---|
| `CALENDAR_SMOKE_OUT` | `calibration/s0-07/bukti` | folder artefak |
| `CALENDAR_SMOKE_KEEP` | kosong | `1` = container tidak dibuang (diagnosis lokal) |

CI **tidak** memasang `CALENDAR_TEST_FIXTURE`; skrip memasangnya sendiri hanya di container api uji.

Exit: `0` lulus, `1` kasus uji gagal, `2` lingkungan tidak bisa disiapkan.

**Satu smoke per mesin:** nama proyek compose tetap `calendar-s0-07`, dengan `down -v` di awal dan akhir run. Bila proyek itu sedang berjalan, atau run lain memegang kunci port `127.0.0.1:47007`, skrip langsung keluar dengan exit `2` tanpa menyentuh apa pun.

`npm run smoke` exit `0` **hanya** bila semua ID (kontrol negatif CA, D1–D6, 07-A/B demo, 07-A, 07-B, kedua 07-C, 07-S pada kedua biner) benar-benar dijalankan dan lulus. Daftar ID wajib dicocokkan dengan laporan; `skip`, `only` (`forbidOnly`), atau ID yang hilang = gagal. Artefak lama di folder keluaran (hanya berkas yang namanya ada di tabel di bawah) dihapus di awal run.

| Artefak | Isi |
|---|---|
| `ringkasan.json` | revisi git, versi alat, hasil per ID |
| `layar/*.png`, `video/07-ab-demo.webm` | tangkapan layar tiap kasus dan rekaman demo |
| `respons.json` | status, badan, dan header daftar-izin (`content-type`, `cache-control`); tanpa `cookie`/`set-cookie` |
| `07d.txt` | keluaran D1–D6 |
| `dist-manifest.txt` | sidik `dist/` sebelum dan sesudah |
| `log/{api,api-prod,caddy,postgres,browser}.log` | log, ditulis juga saat gagal; keluaran runner di stdout |

Sebelum selesai, skrip memindai semua artefak teks untuk token dan digestnya; temuan = gagal dan berkasnya dihapus. Playwright trace dimatikan karena memuat cookie. `bukti/` diabaikan git; bukti terpilih disalin ke `calibration/s0-07/` bersama HASIL.md. S0-05 cukup mengunggah folder `CALENDAR_SMOKE_OUT`.

## 9. Keputusan dan batas

1. **503 saat database mati:** diputuskan T1. Smoke mengharapkan 503 `UNAVAILABLE`; kontrak 0.2.1 disiapkan T1 di `s0/contract-0.2.1`. Kartu ini tidak mengubah `contracts/`.
2. Bearer Android tidak diimplementasikan: permintaan hanya-bearer dijawab 401.
3. Tidak ada login, undangan, CSRF (tidak ada mutasi), atau logika bisnis kalender. Lulus smoke tidak mengesahkan fitur Sprint 1.
4. Belum diuji: Android, browser selain Chromium, runner GitHub Actions (dibuktikan oleh S0-05).

## 10. Urutan kerja

1. Verifikasi TLS/NSS (kontrol negatif dan positif). Diizinkan T1.
2. Infrastruktur: compose, migrations, DTO http, launcher produksi beserta guard dan 07-D. Diizinkan T1 setelah revisi ini di-commit.
3. **Sesudah QA-07 mengonfirmasi revisi:** kode sesi, fixture, `api-test`.
4. Playwright 07-A..C dan 07-S.
5. HASIL.md.
