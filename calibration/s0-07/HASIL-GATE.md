# S0-07 · Perbaikan gate kualitas kode Rust

Pelaksana: fix-007 (Sonnet), branch `s0/S0-07-gate`. "Sebelum" = `reports-gha2/` (CI, tag kandidat-s0-uji2). "Sesudah" = SHA `77e0828`, pohon bersih, Windows 11, cargo 1.100.1, cargo-llvm-cov 0.9.4, cargo-mutants 27.1.0, rust-code-analysis 0.0.25. Belum dijalankan di GitHub Actions.

## Ringkasan

| Ukuran | Sebelum | Sesudah |
|---|---|---|
| Coverage baris Rust | 119/291 (40,9%) | 293/296 (99,0%) |
| CRAP | gagal, maks 90 | lulus, maks 9 |
| Mutant lolos | 18 | 0 (72 mutant: 62 tertangkap, 10 gagal kompilasi, 0 timeout) |

**Koreksi premis tugas:** tidak ada fungsi dengan CC > 10. CC maksimum 9 (`fixture::seed`); CRAP 90 = 9² + 9 (CC 9 tanpa coverage). Tidak ada refactor demi CC.

Bukti fixture dipisah: tanpa `adapters/persistence/src/fixture.rs` (44/44), sisanya 249/252 (98,8%). `launcher-api-test` adalah launcher uji. **Perlu ditangani gate:** `cargo llvm-cov --workspace` menyatukan feature, sehingga `fixture.rs` masih masuk kelompok `rust` di skrip gate saat ini.

Baris yang belum tercakup: antara lain `Ok(())` sesudah `axum::serve` dan cabang `SUCCESS` biner produksi (server tidak pernah berhenti sendiri). Tidak ada pragma atau baris executable yang dihapus untuk menaikkan angka.

## Yang berubah

- Kode produksi tidak berubah. Di launcher uji, `run` dipindah dari `main.rs` ke `lib.rs` dan parsing stdin menjadi `parse_seed`; `main` membaca konfigurasi lalu memanggil `run`. Perilaku sama.
- Tes unit: `digest`, `SystemClock`, wiring `leave_calendar`.
- Tes subproses (`tests/cli.rs`): api, api-test, worker.
- Tes PostgreSQL (`tests/db_*.rs`) di balik feature `db-tests`: persistence (`db_store`), api (`db_serve`), api-test (`db_fixture`). Tanpa feature tidak dikompilasi; dengan feature, `TEST_DATABASE_URL` kosong = gagal.
- Server pada `db_serve`/`db_fixture` berjalan di thread proses tes, sehingga profil coverage tertulis (subproses yang dibunuh tidak menulisnya).

## Per fungsi (CC, baris tercakup, CRAP; kiri sebelum, kanan sesudah)

`adapters/http` sudah 84/84 sebelum perubahan. Closure tidak ditulis; laporan gate memberi empat closure penilaian batas atas (lulus).

| Fungsi | CC | Baris | CRAP | CC | Baris | CRAP |
|---|---|---|---|---|---|---|
| adapters/persistence/src/database.rs `connect` | 2 | 0/8 | 6 | 2 | 8/8 | 2 |
| adapters/persistence/src/database.rs `digest` | 1 | 0/3 | 2 | 1 | 3/3 | 1 |
| adapters/persistence/src/database.rs `session` | 6 | 0/7 | 42 | 6 | 7/7 | 6 |
| adapters/persistence/src/database.rs `schedule` | 4 | 0/5 | 20 | 4 | 5/5 | 4 |
| adapters/persistence/src/database.rs `find_web_session` | 1 | 0/15 | 2 | 1 | 15/15 | 1 |
| adapters/persistence/src/database.rs `official_in_month` | 1 | 0/17 | 2 | 1 | 17/17 | 1 |
| adapters/persistence/src/fixture.rs `smoke_connection` | 4 | 0/10 | 20 | 4 | 10/10 | 4 |
| adapters/persistence/src/fixture.rs `ensure_smoke_database` | 3 | 0/3 | 12 | 3 | 3/3 | 3 |
| adapters/persistence/src/fixture.rs `seed` | 9 | 0/31 | 90 | 9 | 31/31 | 9 |
| core/leave_calendar/src/wiring.rs `my_official_schedules` | 1 | 0/7 | 2 | 1 | 7/7 | 1 |
| core/leave_calendar/src/wiring.rs `official_calendar` | 1 | 0/3 | 2 | 1 | 3/3 | 1 |
| launchers/api/src/lib.rs `from_env` | 2 | 3/4 | 2.06 | 2 | 4/4 | 2 |
| launchers/api/src/lib.rs `now_epoch_seconds` | 1 | 0/5 | 2 | 1 | 5/5 | 1 |
| launchers/api/src/lib.rs `serve` | 4 | 0/9 | 20 | 4 | 8/9 | 4.02 |
| launchers/api/src/main.rs `main` | 4 | 10/11 | 4.01 | 4 | 10/11 | 4.01 |
| launchers/api/src/main.rs `run` | 3 | 3/7 | 4.68 | 3 | 7/7 | 3 |
| launchers/api-test/src/main.rs `main` | 4 | 0/10 | 20 | 4 | 13/13 | 4 |
| launchers/api-test/src/main.rs `run` | 8 | 0/20 | 72 | - | - | - |
| launchers/worker/src/main.rs `main` | 1 | 3/3 | 1 | 1 | 3/3 | 1 |
| launchers/api-test/src/lib.rs `run` | - | - | - | 8 | 10/10 | 8 |
| launchers/api-test/src/lib.rs `parse_seed` | - | - | - | 1 | 11/11 | 1 |

## Triase 18 mutant lolos

Semua dibunuh tes; tidak ada yang dinyatakan setara, jadi `ci/triase-mutasi.json` tidak dibuat. Nomor baris di kolom pertama adalah nomor lama; yang dipindah ke `lib.rs` dicocokkan lewat teks mutan.

| Mutant (dari `rust-mutasi.json`) | Status |
|---|---|
| `adapters/persistence/src/database.rs:32:5: replace digest -> Vec<u8> with vec![]` | tertangkap |
| `adapters/persistence/src/database.rs:32:5: replace digest -> Vec<u8> with vec![0]` | tertangkap |
| `adapters/persistence/src/database.rs:32:5: replace digest -> Vec<u8> with vec![1]` | tertangkap |
| `adapters/persistence/src/database.rs:58:9: replace <impl SessionStore for Database>::find_web_session -> Result<Option<SessionRecord>, StoreUnavailable> with Ok(None)` | tertangkap |
| `adapters/persistence/src/database.rs:82:9: replace <impl OfficialScheduleRepository for Database>::official_in_month -> Result<Vec<PersonalSchedule>, CalendarUnavailable> with Ok(vec![])` | tertangkap |
| `adapters/persistence/src/fixture.rs:27:8: delete ! in smoke_connection` | tertangkap |
| `adapters/persistence/src/fixture.rs:34:5: replace ensure_smoke_database -> Result<(), Error> with Ok(())` | tertangkap |
| `adapters/persistence/src/fixture.rs:39:5: replace seed -> Result<(), Error> with Ok(())` | tertangkap |
| `launchers/api/src/lib.rs:26:9: replace <impl Clock for SystemClock>::now_epoch_seconds -> i64 with 0` | tertangkap |
| `launchers/api/src/lib.rs:26:9: replace <impl Clock for SystemClock>::now_epoch_seconds -> i64 with 1` | tertangkap |
| `launchers/api/src/lib.rs:26:9: replace <impl Clock for SystemClock>::now_epoch_seconds -> i64 with -1` | tertangkap |
| `launchers/api/src/lib.rs:33:5: replace serve -> Result<(), Box<dyn std::error::Error +Send +Sync>> with Ok(())` | tertangkap |
| `launchers/api-test/src/main.rs:11:5: replace main -> ExitCode with Default::default()` | tertangkap |
| `launchers/api-test/src/main.rs:11:75: replace != with == in main` | tertangkap |
| `launchers/api-test/src/main.rs:25:5: replace run -> Result<(), Error> with Ok(())` | tertangkap |
| `launchers/api-test/src/main.rs:30:9: delete match arm Some("seed") in run` | tertangkap |
| `launchers/api-test/src/main.rs:44:9: delete match arm Some("serve") in run` | tertangkap |
| `core/leave_calendar/src/wiring.rs:17:9: replace <impl OfficialCalendar for Service<R>>::my_official_schedules -> Result<Vec<PersonalSchedule>, CalendarUnavailable> with Ok(vec![])` | tertangkap |

## Perintah ukur

Dari `backend/`:

```sh
docker compose -f calibration-db/compose.yml up -d --wait
export TEST_DATABASE_URL=postgres://postgres@127.0.0.1:55433/postgres   # harus berakhir /<basis data>
cargo test --workspace --features db-tests --locked
cargo clippy --workspace --all-targets --features db-tests --locked -- -D warnings
cargo mutants --test-workspace=true --features db-tests                 # dijalankan 5 shard (--shard k/5 --sharding round-robin)
cargo fmt --all --check && node scripts/arch-check.mjs
docker compose -f calibration-db/compose.yml down
```

Coverage dan CRAP diukur dengan `ci/measure.mjs rust` dari `s0/S0-05` (`6a8a773`), disalin ke luar repo dengan dua perubahan: akar repo diarahkan ke worktree ini dan `--features db-tests` ditambahkan pada `cargo llvm-cov`.

**Untuk gate-005:** `cargo mutants` wajib `--test-workspace=true`. Tanpa itu cargo-mutants membangun per paket dengan `--features=db-tests`; paket tanpa feature itu gagal dibangun dan mutannya tercatat "unviable", sehingga gate tampak lulus tanpa menguji apa pun. Perintah gate saat ini (`cargo mutants ... -- --workspace`) juga belum mengaktifkan `db-tests`.

## Hasil lain

- `cargo fmt --check`, `clippy -D warnings` (dengan `db-tests`), `arch-check`: lulus.
- Smoke S0-07 (`cd e2e && npm ci && npm run smoke`): **39/39 lulus, exit 0**. Sesudahnya hanya `backend/testkit/http.rs` (kode tes) yang berubah.
- `cargo tree -p launcher-api -e features` tidak memuat `test-fixture`.
