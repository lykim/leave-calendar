# Hasil S0-04 · Konkurensi dan komit atomik

Pelaksana: db-004 (Sonnet), 22 Desember 2026, branch `s0/S0-04`, dasar `9ea84a4`. Kode yang diuji: `8f9bba9`. Rencana: [RENCANA-UJI.md](RENCANA-UJI.md), direvisi sesuai QA-04 (W1–W5). QA-04 menguji `c485950`: 04-A..G lulus, 15/15 stabil 10 ulangan, 6/6 mutasi tertangkap (dilaporkan T1). Perbaikan atas temuannya di `8f9bba9` **belum ditinjau QA**.

04-A sampai 04-F lulus, 04-G (opsional) lulus, di crate kalibrasi.

**Batas utama: ACV-05 pada `core/flows` produksi belum terbukti.** Jalur "lintas modul" memakai flow dan modul tiruan di `backend/calibration/`. Yang terbukti adalah mekanisme unit kerja, bukan kode produksi.

## Versi

| Alat | Versi |
|---|---|
| PostgreSQL | 16.15 (x86_64-pc-linux-musl, Alpine) |
| Image | `postgres:16-alpine@sha256:721873c34ceb9f8d8fc265984940dc982404c105f19ad51be9fdc5970a6080ea` |
| btree_gist | 1.7, `CREATE EXTENSION` berhasil. Tidak ada temuan ADR-003-A pada image lokal; hosting belum diuji |
| Docker / Compose | 29.8.0 / 5.5.1 |
| rustc / cargo | 1.100.1 |
| sqlx | 0.9.1 (`runtime-tokio`, `postgres`, `uuid`) |

## Menjalankan

Dari root repo:

```sh
docker compose -f backend/calibration-db/compose.yml up -d --wait
cd backend/calibration
cargo test --locked -- --nocapture
cargo fmt --check && cargo clippy --all-targets --locked -- -D warnings
cd .. && node scripts/arch-check.mjs
cd .. && docker compose -f backend/calibration-db/compose.yml down
```

URL bawaan `postgres://postgres@127.0.0.1:55433`, dapat diganti lewat `CALIBRATION_DB_URL`. Tiap tes membuat database sendiri dan menghapusnya bila lulus.

## Hasil per kasus

17 tes: 7 di `tests/konkurensi.rs`, 10 di `tests/atomik.rs`. Semua lulus dalam 10 kali jalan berturut-turut. Selisih di bawah dibaca dari koneksi pengamat.

| Kasus | Hasil | Bukti |
|---|---|---|
| 04-A (A lalu B) | Lulus | B tertahan di statement kunci tim, lalu membaca 5 resmi, 6/10 = 60%, memerlukan tinjauan. Jadwal A ada, B tidak |
| 04-B (B lalu A) | Lulus | Sama, urutan dibalik |
| 04-C lokal, commit | Lulus | 1 jadwal, 1 event `Uji`, 2 tugas (C1, C2) merujuk event itu, 1 command; `xmin` keempat baris sama |
| 04-D lintas modul, commit | Lulus | Sama; `planning` dan `leave` melaporkan `txid_current()` = 750 |
| 04-E benturan tertunda | Lulus | `INSERT` berhasil, `commit()` gagal pada tahap `COMMIT` dengan `23P01` `no_overlap`; 2 tugas sempat disisipkan; selisih 0 untuk jadwal, event, tugas, command |
| 04-F rollback | Lulus | Di dalam transaksi 1,1,2; sesudah `rollback` 0,0,0 dan command 0 |
| 04-G | Lulus | Isi sama → hasil lama; isi beda → `CommandMismatch`; selisih 0 setelah keduanya |
| F01 transaksi batal | Lulus | `publish` gagal `23P01`, `commit()` → `Aborted` (`25P02`), selisih 0 termasuk command; koneksi yang sama lalu komit 1,1,2 |
| Replay tidak menulis | Lulus | Lewat kunci cakupan maupun langsung: `25006`, `commit()` → `Aborted`, selisih 0 |
| Peta 1 konsumen | Lulus | Tepat 1 tugas untuk `C9` |
| Urutan kunci (ACV-04) | Lulus | Saat tertahan di tim 1, tim 2 masih bisa dikunci `NOWAIT`; urutan akhir policy, tim 1, tim 2, anggota 5, 11 |
| Cakupan berubah | Lulus | Anggota di luar tim terkunci → `ScopeChanged` |
| Ambang | Lulus | 5/10 tidak melewati 50%, 6/10 melewati |

### Bukti menunggu (04-A, 04-B)

Tiga koneksi dengan PID berbeda, `READ COMMITTED` eksplisit. Keluaran satu kali jalan:

```text
BUKTI pid holder=142 waiter=147 observer=150; Lock/transactionid locks=["transactionid:ShareLock"]; waktu tunggu=575ms; query=SELECT version FROM team WHERE team_id = $1 FOR UPDATE
BUKTI pid holder=143 waiter=146 observer=151; Lock/transactionid locks=["transactionid:ShareLock"]; waktu tunggu=572ms; query=SELECT version FROM team WHERE team_id = $1 FOR UPDATE
```

`pg_blocking_pids(waiter)` memuat holder (syarat sebelum holder boleh lanjut). Waktu tunggu selalu mencakup 500 ms yang sengaja ditahan holder, jadi angkanya bukan ukuran kinerja. Jalan lain mencatat 635 ms dan 1025 ms.

## Kontrol negatif

| ID | Hasil aktual (sesuai perkiraan) |
|---|---|
| K1 tanpa kunci tim | Tidak menunggu, membaca 4, dampak 50% |
| K2 kunci dan hitung satu statement | Menunggu, tetap membaca 4. **Kunci dan hitungan harus statement terpisah** |
| K3 tanpa `DEFERRED` | `23P01` pada `INSERT` |
| K4 tanggal tidak beririsan | Commit, 1,1,2 |

### Cacat sengaja pada implementasi

Dijalankan manual dengan mengubah `src/uow.rs` sementara, lalu dipulihkan. Tidak diotomasi.

| Cacat | Tes yang gagal |
|---|---|
| Kunci tim dihapus | 04-A, 04-B, urutan kunci |
| Tim dikunci menurut urutan pemanggil | urutan kunci |
| Konsumen ditanam `C1`/`C2` | peta 1 konsumen |
| Outbox ditulis setelah `COMMIT` | 04-C, 04-D, 04-E |

## Temuan QA-04 dan perbaikannya

- **F01 (sedang).** `commit()` mengembalikan `Ok` padahal transaksi sudah batal, karena PostgreSQL menjawab `COMMIT` dengan `ROLLBACK` tanpa error. Kini `commit()` menjalankan `SELECT 1` lebih dulu dan mengembalikan `CommitError::Aborted`. Tes regresi gagal sebelum perbaikan (`commit harus Err: ()`). **Pola ini harus ikut ke unit kerja produksi.**
- **04-G (rendah).** Setelah klaim menemukan perintah lama, transaksi dijadikan `READ ONLY`, sehingga database menolak penulisan termasuk lewat `conn()`. Berlaku juga untuk `CommandMismatch`, celah serupa yang ditemukan saat memperbaiki. `ulang_perintah` tidak lagi membuang hasil `commit`.

Keempat cacat sengaja di atas diulang pada `8f9bba9` dan tetap tertangkap.

## Lain-lain

- Database mati: 16 tes gagal dengan pesan "PostgreSQL kalibrasi tidak tersedia", `cargo test` keluar 101. Satu yang lulus adalah tes ambang, yang tidak memakai database.
- Tahap RED awal: 15 tes gagal terhadap `todo!()` sebelum implementasi. Pemeriksaan sisipan tugas pada 04-E ditambahkan sesudahnya, karena cacat "outbox setelah `COMMIT`" semula lolos dari 04-E.
- arch-check lulus. Workspace utama: `cargo fmt --check`, `clippy` dan `build` lulus; `Cargo.lock` utama tidak berubah.

## Hambatan dan batas pengukuran

- Kompilasi pertama crate kalibrasi melewati batas 10 menit alat; penyebabnya tidak diukur.
- `backend/calibration/` di luar workspace utama: arch-check, `clippy` dan `fmt` utama tidak memeriksanya. **Gate S0-05 tidak akan menjalankan tes ini** kecuali ditambahkan.
- 04-G mensimulasikan konfirmasi hilang dengan membuang hasil `commit`, bukan memutus koneksi. Dua pengiriman bersamaan dengan `command_id` sama belum diuji. Pemeriksaan hak baca saat pengulangan (ADR-006) belum ada.
- `payload_hash` berupa string uji, bukan sidik isi kanonis.
- `team.version` dinaikkan dan diperiksa selisihnya, tetapi belum dipakai untuk menolak keputusan lama.
- Belum diuji: ulang otomatis `40P01`/`40001`, penulis kebijakan yang menunggu `FOR SHARE`, kunci objek, pergantian hari saat antre, worker outbox, beban, dan X-01 sampai X-05 bisnis penuh.
