# S0-04 · Rencana uji konkurensi dan komit atomik

Pelaksana: db-004 (Sonnet). Dasar `9ea84a4`, branch `s0/S0-04`. Status: revisi setelah QA-04 atas `ea88a54` (W1–W5); T1 mengizinkan implementasi. Desain dasar diterima. Syarat: HASIL.md wajib menyatakan **ACV-05 pada `core/flows` produksi belum terbukti**.

Acuan: `docs/sprint-0.md` S0-04, `docs/sprint-0-plan.md`, ADR-003, ADR-006, ADR-007, ACV-04, ACV-05.

## 1. Lingkungan dan letak kode

| Hal | Rencana |
|---|---|
| Database | Compose `backend/calibration-db/compose.yml`, `postgres:16-alpine` dipin dengan digest, data di tmpfs, port hanya `127.0.0.1:55433`, autentikasi `trust` (data sintetis, lokal) |
| Ekstensi | `CREATE EXTENSION btree_gist`. Gagal = temuan ADR-003-A, berhenti dan lapor |
| Kode | `backend/calibration/`, crate dengan `[workspace]` sendiri, `sqlx` (runtime-tokio, postgres) tanpa makro |
| Isolasi | Setiap tes membuat database baru, memasang skema, lalu membuang database |
| Waktu | Tanggal 2027-03-10 dan sekitarnya; `due_at` dari jam uji tetap. Tidak ada `Utc::now()` |

Crate berdiri sendiri supaya `Cargo.lock` dan build produksi tidak memuat `sqlx` kalibrasi. Akibatnya arch-check tidak memeriksa crate ini, dan `cargo fmt`/`clippy` harus dijalankan terpisah di sana.

```sh
docker compose -f backend/calibration-db/compose.yml up -d --wait
cd backend/calibration && cargo test --locked -- --nocapture
cd .. && node scripts/arch-check.mjs
```

## 2. Skema kalibrasi

```sql
CREATE EXTENSION btree_gist;
CREATE TABLE policy (policy_id int PRIMARY KEY, version int NOT NULL, threshold_percent int NOT NULL);
CREATE TABLE team   (team_id int PRIMARY KEY, version int NOT NULL);
CREATE TABLE member (member_id int PRIMARY KEY, team_id int NOT NULL REFERENCES team);
CREATE TABLE schedule (
    schedule_id int GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    member_id int NOT NULL REFERENCES member,
    starts date NOT NULL, ends date NOT NULL, active boolean NOT NULL,
    CHECK (ends >= starts),
    CONSTRAINT no_overlap EXCLUDE USING gist (
        member_id WITH =, daterange(starts, ends, '[]') WITH &&
    ) WHERE (active) DEFERRABLE INITIALLY IMMEDIATE
);
CREATE TABLE command (
    actor int NOT NULL, command_id uuid NOT NULL,
    payload_hash text NOT NULL, result text,
    PRIMARY KEY (actor, command_id)
);
CREATE TABLE outbox_event (event_id uuid PRIMARY KEY, kind text NOT NULL, command_id uuid NOT NULL);
CREATE TABLE outbox_task (
    consumer text NOT NULL, event_id uuid NOT NULL REFERENCES outbox_event,
    due_at timestamptz NOT NULL, PRIMARY KEY (consumer, event_id)
);
```

Tambahan di luar daftar tugas: tabel `policy`, karena `lock_scope` menerima lingkup kebijakan dan ambang 50% perlu dibaca ulang dari database.

Data awal: tim Alpha (1), anggota 1–10, anggota 1–4 libur resmi 2027-03-10..2027-03-12. Kandidat A = anggota 5, kandidat B = anggota 6, tanggal 2027-03-10. Tim Beta (2) dengan anggota 11 hanya dipakai tes urutan kunci. `team.version` dinaikkan oleh setiap penulisan jadwal; tes memeriksa +1 saat commit dan tetap saat batal.

## 3. Port unit kerja

`UnitOfWork` memegang satu koneksi dan satu transaksi READ COMMITTED.

1. `begin` → klaim `(actor, command_id)`.
2. `lock_scope(policy, teams, members)`: policy `FOR SHARE`, lalu team `FOR UPDATE` menaik, lalu member `FOR UPDATE` menaik, satu statement per baris. ID diurutkan dan dideduplikasi di dalam port, jadi urutan dari pemanggil tidak berpengaruh. Mengembalikan daftar kunci yang diambil.
3. Objek dikunci setelah member (kalibrasi ini belum punya objek terpisah yang perlu dikunci).
4. Fakta dibaca ulang dengan statement baru. Bila member sudah pindah dari tim yang dikunci, batalkan (`ScopeChanged`).
5. Modul mencatat event ke unit kerja. `commit()` memetakan event lewat peta konsumen, menulis `outbox_event` dan `outbox_task`, lalu `COMMIT`. Pemanggil tidak menulis outbox sendiri.

## 4. Peta konsumen (ACV-05)

```text
peta aplikasi:  "Uji" -> [C1, C2]

jalur lokal:        app_local ──────────────► leave (tulis schedule, catat Uji) ─┐
jalur lintas modul: flow ──► planning (baca) ─► leave (tulis schedule, catat Uji) ┴─► UnitOfWork::commit
                                                                                     ├ outbox_event(Uji)
                                                                                     ├ outbox_task(C1)
                                                                                     ├ outbox_task(C2)
                                                                                     └ COMMIT
```

`planning`, `leave`, `app_local` dan `flow` adalah modul tiruan di dalam crate kalibrasi. **Batas:** tes ini membuktikan mekanisme koordinator lintas modul, bukan `core/flows` produksi. Core tidak boleh bergantung pada `sqlx`, dan tugas melarang logika bisnis di core.

Peta konsumen diberikan ke unit kerja sebagai data (`ConsumerMap`), bukan konstanta di dalam `commit()`.

## 5. Sinkronisasi dua koneksi dan bukti menunggu (04-A, 04-B)

Tiga koneksi dengan PID yang harus berbeda (diassert): T1, T2, pengamat. Transaksi dibuka dengan `BEGIN ISOLATION LEVEL READ COMMITTED` eksplisit dan diassert.

1. T1: `begin`, `lock_scope`, kirim sinyal `oneshot`.
2. T2: `begin`, baca awal → **4**, catat PID, panggil `lock_scope`.
3. Pengamat polling (batas 10 detik) sampai semuanya benar: `pg_blocking_pids(T2)` memuat T1, `wait_event_type = 'Lock'`, dan `pg_stat_activity.query` T2 **sama dengan statement kunci tim** (bukan klaim command atau kunci member). Baris `pg_locks` `granted = false` direkam.
4. T1 menahan 500 ms lagi, memastikan task T2 belum selesai, menyisipkan jadwal, `commit`.
5. T2 memperoleh kunci, baca ulang dalam statement terpisah → **5**. Dampak (5+1)/10 = **60%** > 50% → `MemerlukanTinjauan`; ukuran tim, jumlah resmi dan ambang dibaca dari database. T2 tidak menulis.
6. Pengamat: baris kandidat pertama ada, kandidat kedua tidak ada; durasi `lock_scope` T2 ≥ 500 ms.

`sleep` tidak dipakai untuk menentukan urutan. `lock_timeout` 10 detik. Dampak kandidat pertama (4+1)/10 = 50% tidak melewati ambang, sehingga boleh terbit. Database tidak tersedia = tes **gagal**, bukan dilewati.

## 6. Kontrol negatif (tes otomatis yang mengassert hasil salah)

| ID | Perubahan | Yang diassert |
|---|---|---|
| K1 | T2 tanpa kunci tim. Sinkronisasi sendiri: T1 mengunci, menyisipkan, **belum commit**, memberi sinyal; T2 membaca saat itu, baru T1 commit | T2 selesai membaca tanpa menunggu, hitungan 4, dampak 50% |
| K2 | T2 mengunci tim dan menghitung dalam **satu** statement; mulai tertahan sebelum T1 commit (dipastikan lewat `pg_blocking_pids`) | Menunggu, tetapi hitungan 4 (snapshot lama) |
| K3 | Benturan 04-E tanpa `SET CONSTRAINTS ... DEFERRED` | `23P01` pada `INSERT`, bukan pada `COMMIT` |
| K4 | 04-E dengan tanggal tidak beririsan | Commit berhasil, selisih 1,1,2 |

## 7. Pemetaan AC ke tes

Selisih dihitung dari koneksi pengamat untuk `schedule`, `outbox_event`, `outbox_task` dan `command`.

| AC | Tes | Pemeriksaan |
|---|---|---|
| 04-A | `a_lalu_b_membaca_ulang` | §5 dengan T1 = A, T2 = B |
| 04-B | `b_lalu_a_membaca_ulang` | §5 dengan T1 = B, T2 = A |
| 04-C | `lokal_commit_1_1_2` | Selisih 1,1,2 (command 1); `kind = 'Uji'`; `command_id` cocok; kedua task (C1, C2) merujuk `event_id` itu; `xmin` baris sama |
| 04-D | `lintas_modul_commit_1_1_2` | Sama; `planning` dan `leave` melaporkan `txid_current()` yang sama |
| 04-C/D | `peta_satu_konsumen_satu_tugas` | Peta berisi satu konsumen menghasilkan tepat 1 task; implementasi yang menanam C1/C2 akan gagal |
| 04-E | `benturan_tertunda_0_0_0` | Sisip anggota **1** `03-12..03-14` (beririsan dengan jadwal awalnya) dengan constraint ditunda. `INSERT` berhasil; `commit()` yang sama yang menulis outbox gagal pada tahap `COMMIT`, SQLSTATE `23P01`, constraint `no_overlap`; selisih 0,0,0 dan command 0 |
| 04-F | `lokal_rollback_0_0_0` | Di dalam transaksi outbox sudah tertulis (1,1,2), lalu `rollback`; selisih 0,0,0 dan command 0 |
| 04-G (opsional) | `ulang_perintah` | Konfirmasi commit dibuang, kirim ulang: isi sama → hasil lama; isi beda → ditolak. Selisih 0 setelah **kedua** pengiriman ulang |
| ACV-04 | `urutan_kunci_stabil` | Koneksi penahan memegang tim 1. Unit kerja meminta tim `[2, 1]` dan tertahan; koneksi ketiga berhasil `FOR UPDATE NOWAIT` pada tim 2, artinya tim 2 belum diambil |

`commit()` = tulis outbox lalu `COMMIT`; error membedakan tahapnya. Tes 04-F memanggil bagian tulis outbox secara terpisah sebelum `rollback`.

## 8. Di luar cakupan

X-01 sampai X-05 bisnis penuh, worker outbox (klaim, retry), ulang otomatis `40P01`/`40001`, perubahan izin selama antre, pergantian hari saat antre, dan beban.

## 9. Keputusan T1 setelah QA-04

Crate kalibrasi terpisah dengan flow tiruan, Compose dan tabel `policy` diterima. Bukti ini tidak membuktikan ACV-05 pada `core/flows` produksi.
