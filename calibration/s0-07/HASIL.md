# S0-07 · Hasil smoke E2E terintegrasi

Pelaksana: e2e-007 (Sonnet). Branch `s0/S0-07`, kontrak 0.2.1 (`main` `74fbbfa` sudah di-merge). Revisi yang diuji: `0cd5594`, pohon kerja bersih. Rencana: [RENCANA-UJI.md](RENCANA-UJI.md), dinyatakan LAYAK oleh QA-07 pada `f6e833b`.

Lingkungan: Windows 11, Node 26.7.0, cargo 1.100.1, Docker 29.8.0, Playwright 1.66.1 (Chromium di container Linux), PostgreSQL 16, Caddy 2.11.9.

## Cara mengulang

```sh
cd e2e && npm ci
npm run smoke        # semua; artefak di calibration/s0-07/bukti/ (diabaikan git)
npm run smoke:07d    # hanya 07-D, tanpa Docker
```

Exit `0` semua ID lulus, `1` kasus gagal, `2` lingkungan tidak bisa disiapkan.

## Hasil

| ID | Hasil | Yang dibuktikan |
|---|---|---|
| 07-A | Lulus | Nilai acak per run tampil dan sama dengan badan respons server |
| 07-B | Lulus (dalam demo 07-A/B dan mandiri) | Nilai diganti lewat SQL tampil setelah muat ulang; `dist/` identik, api dan caddy tidak di-restart |
| 07-C muat ulang | Lulus | PostgreSQL `exited`, 503 `{"code":"UNAVAILABLE"}`, "Gagal memuat" |
| 07-C tanpa muat ulang | Lulus | Data yang sedang tampil hilang; api tetap berjalan; sesudah DB pulih, "Coba lagi" dengan sesi yang sama menjawab 200 tanpa seed ulang |
| 07-D D1–D6, image | Lulus | Lihat [07d.txt](hasil/07d.txt): tanpa feature dan sentinel di `launcher-api` dan `launcher-worker`; kontrol positif pada `api-test`; uji negatif terdeteksi; exit 78 dengan nol koneksi DB |
| 07-S (12 kasus × 2 biner) | Lulus | Sesi normal pada launcher uji **dan** biner produksi |
| TLS | Lulus | Sebelum CA diimpor `ERR_CERT_AUTHORITY_INVALID`, sesudahnya 200; trust store host tidak diubah, tanpa `ignoreHTTPSErrors` |

39 hasil, semuanya lulus. Bukti: [ringkasan.json](hasil/ringkasan.json), [respons.json](hasil/respons.json) (tanpa cookie), [layar/](hasil/layar/), [rekaman demo](hasil/video/07-ab-demo.webm), [dist-manifest.txt](hasil/dist-manifest.txt).

Pemeriksaan lain pada revisi yang sama: `cargo fmt --check`, `clippy -D warnings`, `cargo test --workspace`, `arch-check` lulus; Vitest frontend 37/37 (frontend tidak diubah).

## Kontrol kegagalan

Tes harus bisa gagal. Dua cacat sementara (tidak di-commit): handler menjawab nilai tetap, dan batas idle dibuat tak terhingga. Hasil: exit 1; `07-A`, `07-B`, demo, kedua `07-C`, `07-S sesi sah`, `jadwal dibatalkan dan milik orang lain`, dan `idle lewat 30 menit` gagal pada kedua biner; `absolut lewat 12 jam` tetap lulus. [kontrol-gagal.json](hasil/kontrol-gagal.json).

Penolakan run ganda juga diuji: proyek compose sedang berjalan atau port kunci terpakai -> exit 2, container milik run lain tidak disentuh.

## Penyimpangan dari rencana

- **Volume per proyek, bukan tmpfs** (disetujui T1): `stop postgres` pada tmpfs menghapus sesi, sehingga 07-C tidak bisa membuktikan sesi yang sama tetap berlaku. `down -v` dijalankan di awal dan akhir run.
- **Satu smoke per mesin** (diterima T1): nama proyek compose tetap `calendar-s0-07`.
- `log/runner.log` tidak dibuat; keluaran runner ada di stdout. Log yang dikumpulkan: api, api-prod, caddy, postgres, browser.

## Untuk S0-05

- Panggil `cd e2e && npm ci && npm run smoke`; unggah folder `CALENDAR_SMOKE_OUT`. Jangan memasang `CALENDAR_TEST_FIXTURE` di CI.
- Artefak produksi **wajib** dibangun dengan `cargo build -p launcher-api`. `--workspace` menyatukan feature dan dapat memasukkan kode fixture.
- Di D4, sentinel tidak muncul pada build terkontaminasi (dibuang linker). Pemindaian sentinel hanya pelengkap; bukti utamanya fitur artefak dan `cargo tree`.

## Belum diuji dan keterbatasan

- Belum dijalankan di GitHub Actions atau host Linux; baru di Windows dengan Docker Desktop.
- D5/D6 memakai biner host dari D1. Biner produksi di image dibangun terpisah dari sumber yang sama; yang diperiksa padanya hanya sentinel dan perilaku 07-S.
- Android dan browser selain Chromium belum diuji. Bearer tidak diimplementasikan.
- 07-C menguji database yang **berhenti**. Database yang menggantung dengan koneksi terbuka (`pause`, jaringan putus) tidak diuji; hanya pengambilan koneksi yang punya batas waktu 3 detik, kueri belum.
- `last_seen_at` tidak diperbarui oleh GET, jadi sesi habis 30 menit sesudah terbit. Sesi merujuk anggota langsung, belum akun. Keduanya untuk Sprint 1, bersama skema final.
- Smoke ini tidak mengesahkan fitur kalender atau login Sprint 1.
