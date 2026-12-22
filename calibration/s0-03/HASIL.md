# S0-03 · Kontrak sebelum server · Hasil

Pelaksana: sesi `mock-003`. Tanggal: 22 Desember 2026. Branch `s0/S0-03`.
Revisi dasar kontrak: `7442670` (OpenAPI 0.2.0). Kode yang diuji: `afa2c08`
(sesudah perbaikan temuan QA-03 atas `7baac47`).
`contracts/openapi.json` **tidak diubah**. API Rust tidak berjalan dan tidak ditulis.

## Versi alat

| Alat | Versi |
|---|---|
| Node / npm | 26.7.0 / 11.19.0 (Windows 11) |
| @redocly/cli | 2.98.0 |
| @oasdiff/oasdiff (paket resmi; paket npm `oasdiff` hanya placeholder) | 1.46.0 |
| openapi-typescript / openapi-fetch | 7.13.0 / 0.17.0 |
| typescript | 5.9.3 |
| @stoplight/prism-cli | 5.16.0 |
| vitest | 5.1.2 |

Semua dipin di `contracts/package.json` dan `package-lock.json`.

## Perintah

Dari `contracts/`. `contract:diff` memerlukan riwayat git yang memuat `7442670` (di CI: `fetch-depth: 0`).

```sh
npm ci
npm run contract:lint
npm run contract:diff
npm run contract:generate          # tulis ulang frontend/src/api/schema.d.ts
npm run contract:generate:check    # gagal bila tipe tertinggal dari kontrak
npm run contract:typecheck
npm run contract:privacy
npm test
npm run mock                       # Prism di http://127.0.0.1:4010
```

Diulang dari clone bersih pada `afa2c08`: `npm ci`, lima perintah pemeriksaan di atas
(lint, diff, generate:check, typecheck, privacy) exit 0, `npm test` 25/25 lulus.

## AC

| Kasus | Hasil | Penolak / bukti |
|---|---|---|
| 03-A contoh asli | Lulus: satu rentang 2027-02-22..2027-03-14 tanpa pemotongan | Prism mock + client bertipe |
| 03-B items kosong | Lulus: 200, `items: []` | Prism proxy `--errors` |
| 03-C `endDate` dihapus | Lulus (ditolak): `required property 'endDate'` | Skema kontrak lewat Prism proxy |
| 03-D `saldo` ditambahkan | Lulus (ditolak): `additional properties` | Skema kontrak lewat Prism proxy |

Kontrol untuk 03-C/D: dengan `required` dan `additionalProperties` dihapus dari salinan skema,
variasi yang sama lolos. Jadi penolakan berasal dari skema, bukan dari kode uji.

Untuk 03-B..D, respons variasi datang dari server upstream kecil di dalam uji, lalu Prism
memvalidasinya terhadap kontrak. `npm run mock` sendiri hanya melayani `examples` kontrak.

## Lint dan diff

- Lint: valid. Aturan `info-license` dimatikan karena kontrak ini internal satu perusahaan,
  bukan API publik. Aturan `recommended` lain tetap aktif.
- Diff terhadap `7442670`: `No changes detected`.
- Uji negatif diff: `endDate` dikeluarkan dari `required` pada salinan kontrak → exit 1,
  `response-property-became-optional`.

## Validasi bentuk dan validasi hak akses

**Yang diuji (bentuk):**

- Contoh 400 `INVALID_MONTH` dan 401 `UNAUTHENTICATED` diterima client bertipe.
- Bulan `2027-13` → 400; tanpa kredensial → 401 (keduanya dari mock).
- Web: URL dan query benar, `credentials: 'same-origin'`, tanpa `Authorization`.
- Android: JavaScript tidak mengirim atau memegang token (`credentials: 'omit'`); transport
  native tiruan menyisipkan `Authorization: Bearer`, tanpa cookie (ADR-008).

**Yang tidak diuji (hak akses):** keabsahan, kedaluwarsa dan pencabutan sesi, CSRF/Origin,
kepemilikan jadwal (pengguna hanya melihat miliknya), dan penolakan kredensial ganda.
Mock menerima cookie atau token apa pun, dan **menjawab 200 bila cookie dan Bearer dikirim
bersamaan** (diperiksa dengan curl), padahal kontrak mewajibkan penolakan. Ini harus diuji
pada server di Sprint 1.

## Lint privasi examples

`tooling/privacy.mjs` memeriksa `example`, `examples`, `default` dan `enum` dengan daftar izin:
nama field, satu jadwal sintetis terdaftar (`sch-123 2027-02-22..2027-03-14`), `code`
`INVALID_MONTH` dan `UNAUTHENTICATED`, serta `month` tahun 2027. Setiap objek yang punya
`startDate`, `endDate` atau `scheduleId` harus cocok utuh dengan jadwal terdaftar.
Berkas tanpa satu pun nilai untuk diperiksa juga ditolak.

| Contoh cacat (`calibration/s0-03/`) | Ditolak karena |
|---|---|
| `cacat-nama-orang.json` | field `memberName` |
| `cacat-nama-di-nilai.json` | nama sebagai `scheduleId` |
| `cacat-tanggal-peer.json` | jadwal kedua `sch-456` tidak terdaftar |
| `cacat-saldo.json` | field `saldo` |
| `cacat-tanpa-schedule-id.json` | tanggal tak terdaftar pada item tanpa `scheduleId` |
| `cacat-code-nama.json` | `"code": "BUDI"` |
| `cacat-default-enum.json` | `BUDI` di `enum`, tanggal tak terdaftar di `default` |

### Temuan QA-03 atas `7baac47`

| Temuan | Perbaikan (`afa2c08`) | Verifikasi ulang oleh pelaksana |
|---|---|---|
| Item bertanggal tanpa `scheduleId` lolos | Rentang diperiksa untuk setiap objek bertanggal | Tes gagal sebelum perbaikan, lulus sesudahnya |
| `default`, `enum` dan `code` belum ketat | Ikut diperiksa; `code` memakai daftar izin | Idem |

Batas: skrip tidak mengenali nama orang atau pemilik tanggal dari maknanya. Semua yang di luar
daftar izin ditolak, sehingga menambah contoh, `enum`, `default` atau kode error pada kontrak
berarti memperbarui daftar itu dan meninjaunya. `description`, `summary` dan ekstensi `x-`
berupa teks bebas tidak diperiksa.

## File di `frontend/` (untuk merge dengan S0-02)

Hanya tiga file baru di `frontend/src/api/`:

- `.gitattributes` (menjaga `schema.d.ts` tetap LF agar `generate:check` stabil)
- `client.ts` (`createWebClient`, `createAndroidClient`)
- `schema.d.ts` (dibangkitkan; jangan diedit)

`frontend/package.json` perlu `openapi-fetch` 0.17.0 (sudah diminta T1 ke `skeleton-002`).
Selain itu S0-03 hanya menambah `contracts/` (package, tooling) dan `calibration/s0-03/`.

## Hambatan dan catatan

- **Audit npm:** 9 temuan (7 high, 2 moderate) pada dependensi transitif Prism
  (antara lain `lodash`, `semver`, `uuid`). Semuanya dependensi dev;
  `npm audit --omit=dev` di `contracts/` melaporkan 0. `npm audit fix --force` tidak
  dijalankan karena menurunkan Prism ke 5.6.0. Keputusan untuk gate CI ada pada S0-05.
- `@scarf/scarf` (telemetri, lewat dependensi) punya skrip postinstall yang tidak diizinkan
  npm, sehingga tidak dijalankan.
- **S0-06:** `npm run mock` mewajibkan salah satu kredensial; tanpa cookie jawabannya 401.
  Karena client web memakai `same-origin`, frontend sebaiknya memanggil mock lewat proxy
  dev server dengan cookie sintetis. Jalur ini belum diuji di browser.
- Client belum diuji di browser atau WebView Android; adapter native belum ada.
