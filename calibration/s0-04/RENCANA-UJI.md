# S0-04 · Rencana uji konkurensi dan komit atomik

Pelaksana: db-004 (Sonnet). Dasar `9ea84a4`, branch `s0/S0-04`. Status: **menunggu tinjauan QA-04 dan izin T1**. Belum ada kode dan belum ada hasil uji.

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

Data awal: tim Alpha (1), anggota 1–10, anggota 1–4 libur resmi 2027-03-10. Kandidat A = anggota 5, kandidat B = anggota 6, tanggal sama.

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

## 5. Sinkronisasi dua koneksi dan bukti menunggu (04-A, 04-B)

Tiga koneksi: T1, T2 (masing-masing satu transaksi, task Tokio sendiri) dan pengamat.

1. T1: `begin`, `lock_scope`, lalu kirim sinyal lewat `oneshot`.
2. T2: `begin`, baca awal → **4**, catat `pg_backend_pid()`, panggil `lock_scope` → tertahan pada baris tim.
3. Pengamat: polling sampai `pg_blocking_pids(pid_T2)` memuat `pid_T1`. Rekam `wait_event_type`, `wait_event` dari `pg_stat_activity` dan baris `pg_locks` dengan `granted = false`. Batas 10 detik; lewat batas = tes gagal.
4. Baru setelah itu pengamat memberi izin. T1 menahan 500 ms lagi, memastikan task T2 belum selesai, menyisipkan jadwal, `commit`.
5. T2 memperoleh kunci, baca ulang dalam statement terpisah → **5**, dampak (5 + 1)/10 = **60%** > 50% → `MemerlukanTinjauan`. T2 tidak menulis jadwal. Hitungan akhir dari pengamat = 5.

Bukti "benar-benar menunggu": `pg_blocking_pids` yang menunjuk T1, ditambah durasi `lock_scope` T2 (diukur dengan `Instant`) ≥ 500 ms. `pg_sleep`/`sleep` tidak dipakai untuk menentukan urutan. Menunggu kunci baris tampil di `pg_locks` sebagai `transactionid` atau `tuple`, bukan `relation`, sehingga `pg_blocking_pids` menjadi bukti utama. `lock_timeout` 10 detik mencegah tes menggantung.

T1 juga memeriksa batas: dampak kandidat pertama (4 + 1)/10 = 50% tidak melewati ambang, sehingga boleh terbit.

## 6. Kontrol negatif

Kontrol ini memastikan tes utama bisa gagal. Hasil yang tertulis adalah perkiraan; yang dilaporkan adalah hasil aktual.

| ID | Perubahan | Perkiraan |
|---|---|---|
| K1 | T2 tanpa kunci tim | T2 tidak menunggu, membaca 4, menghitung 50% |
| K2 | T2 mengunci dan menghitung dalam **satu** statement | Menunggu, tetapi hitungan memakai snapshot lama → 4 |
| K3 | 04-E tanpa `SET CONSTRAINTS ... DEFERRED` | `23P01` muncul pada statement `INSERT`, bukan pada `COMMIT` |
| K4 | 04-E dengan tanggal tidak beririsan | Commit berhasil, selisih 1,1,2 |

## 7. Pemetaan AC ke tes

Semua selisih dihitung dari koneksi pengamat, sebelum dan sesudah, untuk `schedule`, `outbox_event`, `outbox_task`.

| AC | Tes | Pemeriksaan |
|---|---|---|
| 04-A | `a_lalu_b_membaca_ulang` | §5 dengan T1 = A, T2 = B |
| 04-B | `b_lalu_a_membaca_ulang` | §5 dengan T1 = B, T2 = A |
| 04-C | `lokal_commit_1_1_2` | Selisih 1,1,2; tugas tepat C1 dan C2; `xmin` keempat baris sama |
| 04-D | `lintas_modul_commit_1_1_2` | Sama; kedua modul melaporkan `pg_backend_pid()` yang sama |
| 04-E | `benturan_tertunda_0_0_0` | Jadwal anggota 5 `03-10..03-12` sudah ada; sisip `03-12..03-14` dengan constraint ditunda. `INSERT` berhasil, di dalam transaksi outbox juga sudah tertulis (1,1,2), `COMMIT` gagal SQLSTATE `23P01` constraint `no_overlap`; pengamat melihat 0,0,0 |
| 04-F | `lokal_rollback_0_0_0` | Di dalam transaksi 1,1,2, lalu `rollback`; pengamat melihat 0,0,0 |
| 04-G (opsional) | `ulang_perintah` | Konfirmasi commit dibuang, kirim ulang: isi sama → hasil lama, selisih 0,0,0; isi beda → ditolak |
| ACV-04 (tambahan) | `urutan_kunci_stabil` | ID diberikan terbalik dan ganda; urutan kunci yang dikembalikan tetap policy → team → member |

Untuk 04-E dan 04-F, outbox ditulis sebelum `COMMIT` pada titik yang dapat diperiksa tes (`commit` dipecah internal menjadi `tulis_outbox` lalu `COMMIT`), sehingga 0,0,0 membuktikan pembatalan, bukan outbox yang tidak pernah ditulis.

## 8. Di luar cakupan

X-01 sampai X-05 bisnis penuh, worker outbox (klaim, retry), ulang otomatis `40P01`/`40001`, perubahan izin selama antre, pergantian hari saat antre, dan beban.

## 9. Pertanyaan untuk QA-04 dan T1

1. Apakah crate kalibrasi berdiri sendiri dengan modul tiruan cukup untuk "jalur lintas modul lewat flows"? Alternatifnya menambah port di `core/flows`, yang mengubah kode produksi.
2. Apakah Compose diterima sebagai pengganti testcontainers-rs? Saya memilih Compose karena lebih sedikit dependensi dan container bisa diperiksa manual.
