# Sprint 0 · Fondasi pengembangan Calendar

**Dibuka oleh PO pada 22 Desember 2026 · 7 kartu**

| Acuan | Nilai |
|---|---|
| Revisi awal | `main` pada `744267050ea139003130affd81b2fea4522724e8` |
| Tujuan demo | Dari checkout bersih, tampilkan data sintetis dari PostgreSQL melalui API Rust di browser, tunjukkan perilaku gagal yang aman dan buktikan pemeriksaan kualitas bisa menolak contoh cacat. |
| Penyusun dan perencana | T2 menyusun PBI dan AC. T1 memiliki rencana teknis `docs/sprint-0-plan.md`, dependensi dan urutan eksekusi. |
| Kontrak acuan | OpenAPI 0.2.0 pada revisi awal. [OpenAPI 0.2.1](../contracts/openapi.json) berlaku sejak `74fbbfa`. Catat versi dan revisi aktual pada setiap bukti. |
| Jadwal | PO menyetujui periode 22 Desember 2026–4 Januari 2027. Target awal kandidat 30 Desember 2026, perbaikan dan uji ulang 31 Desember 2026–3 Januari 2027, serta Sprint Review dan akhir sprint 4 Januari 2027. |
| Kandidat Sprint 0 yang sah | `kandidat-s0-uji5` pada `147dc7291e6780d361b7bf105fa89b1691a40c6b`. [Run 51177396640](https://github.com/lykim/leave-calendar/actions/runs/51177396640) menjadi yang pertama meluluskan seluruh 31 langkah CI. Gunakan revisi ini untuk demo dan perbarui bukti bila kandidat berubah. |
| Git dan CI | GitHub pada akun PO. S0-05 menggunakan GitHub Actions. Pengembangan lokal dahulu. VPS dan deployment ditunda ke sprint berikutnya. |
| Lingkungan | Worktree terisolasi, PostgreSQL sementara, browser dan build Android uji. Gunakan tanggal perusahaan sintetis 2027-03-10 dan jam uji terkendali. Catat zona uji tanpa menetapkannya sebagai zona produksi. |

## Batas dan kesiapan

Sprint 0 membuktikan jalur pengembangan. Undangan, aktivasi, login nyata, kalender bisnis lengkap, timeline, simulasi, rilis produksi dan pengujian beban penuh berada di luar lingkup. Pembuatan kontrak undangan dan login mengikuti AC Sprint 1. Contoh uji tidak mengubah hak pengguna atau kebijakan bisnis.

T1 dan T2 menyelesaikan review silang AC dan [rencana teknis](sprint-0-plan.md) pada revisi `95f30e8` dan `18f8745`. Keputusan pembukaan tercatat di `5a158cc`. Sebelum kartu **Siap**, isi penugasan, rencana uji dan revisi kontrak terkait. Untuk perubahan sensitif ikuti [revisi 4](agent-collaboration.md). Tandai S0-04 dan S0-07 untuk QA independen sebelum Siap. Periksa kembali sensitivitas kartu lain bila cakupannya berubah, termasuk perubahan kontrak yang material. Reviewer tidak boleh menjadi pelaksana perubahan yang dinilainya.

## Daftar perubahan kontrak sprint

| Kartu / AC | Versi | Perubahan dan dampak | Review dan integrasi |
|---|---|---|---|
| S0-07 / 07-C | 0.2.0 → 0.2.1 | `getMyOfficialCalendar` menambahkan 503 `UNAVAILABLE` saat basis data tidak terjangkau, termasuk saat pemeriksaan sesi. Daftar kode yang diizinkan lint privasi dan tipe klien diperbarui. Respons 200, 400 dan 401 tetap. Respons 500 ditunda. | T2 menyetujui `ddb1dfc`. QA-07 menyatakan layak setelah 25/25 tes kontrak lulus. T1 mengintegrasikan perubahan ke `main` melalui `74fbbfa` dan memperbarui `origin/main`. |

## Kanban

Satu PBI teknis per kartu. ID S0 juga berlaku sebagai ID cerita. Tanda “—” berarti belum diisi. Bukti awal di bawah adalah hasil yang harus dikumpulkan, bukan hasil aktual.

Gelombang 1 memakai OpenAPI 0.2.0 tanpa perubahan kontrak. T1 memulai tiga sesi Sonnet terpisah melalui Herdr sesuai nama pada tabel penugasan. Setelah sesi aktif, T1 melaporkan ID aktual dari `hc ls`, model, worktree dan revisi per kartu. QA-01 sampai QA-03 adalah penugasan QA independen per kartu untuk menjalankan kasus Gherkin di bawah dan meninjau bukti. T1 mengatur sesi QA terpisah dari pelaksana.

| Kartu | Hasil yang harus terlihat | Status | Hambatan / temuan | Revisi ditinjau → integrasi |
|---|---|---|---|---|
| S0-01 | Sesi dan checkpoint dapat dipulihkan | Siap review | 01-A–D lulus. Checkpoint dipulihkan setelah restart T1. | Lab `7442670` · kartu `b1db8d1` |
| S0-02 | Build dan pemeriksaan batas modul bekerja | Siap review | F01–F04 ditutup. | `8c2fb3e` → `d9122e0` |
| S0-03 | Satu kontrak untuk pengembangan paralel | Siap review | S0-03-F01 ditutup. Kontrak 0.2.1 lulus CI. | `a0302f9` → `347e53c` |
| S0-04 | Bukti konkurensi dan rollback atomik | Siap review | Duplikasi ditutup. ACV-05 produksi tetap di backlog Sprint 1. | `94b848e` → `bbe3c6a` |
| S0-05 | Pemeriksaan kualitas terkalibrasi | Siap review | CI lulus 31/31. Batas P4 tetap tercatat. P5 disetujui PO. | `e8c5d3c` → `147dc72` |
| S0-06 | Fondasi visual kalender pribadi | Siap review | QA-fix menyetujui triase. CI memvalidasi 16 entri aktif, 2 usang. | `94b848e` → `bbe3c6a` |
| S0-07 | Demo E2E terintegrasi | Siap review | QA-fix layak. Smoke penerimaan dan instrumentasi lulus. | `06793ed` → `e8fd654` |

| Kartu | Pelaksana | Penguji | Reviewer | Bukti dan status AC |
|---|---|---|---|---|
| S0-01 | Sonnet 5.6 · t4 lab-001 → t7 lab-001-r2 | T1 (01-D) | T2 (verifikasi 01-D) | 01-A–D lulus. 01-C lulus pada percobaan kedua. Ringkasan bukti di bawah. Kuota per tugas tidak tersedia. |
| S0-02 | Sonnet 5.6 · t5 · skeleton-002 | QA-02 · t11 | QA-02 · t11 | QA-02 melaporkan 02-A–D dan 82 pemeriksaan fixture lulus pada `8c2fb3e`. |
| S0-03 | Sonnet 5.6 · t6 · mock-003 | QA-03 · t8 | QA-03 · t8 | QA-03 meluluskan 03-A–D dan 25/25 tes pada `a0302f9`. [Laporan pelaksana](../calibration/s0-03/HASIL.md). |
| S0-04 | Sonnet 5.6 · t12 db-004 → t1b fix-ts | QA-04 · t14 → QA-fix · t1c | QA-04 · t14 | QA-04 meluluskan 04-A–G. Seluruh 17 tes lulus dalam 10 putaran berturut-turut. [Laporan kalibrasi](../calibration/s0-04/HASIL.md). |
| S0-05 | Sonnet 5.6 · t13 · gate-005 | QA-05 · t18 | QA-fix2 | Pada `43092d2`, pelaksana melaporkan 46/46 tes unit gate, 15/15 kasus kalibrasi dan 39/39 pemeriksaan smoke terinstrumentasi lulus. QA-05 meluluskan 05-A–L. QA-fix2 menyatakan perbaikan `a125fe1` layak. |
| S0-06 | Sonnet 5.6 · t9 ui-006 → t17 ui-006b → t1b fix-ts | QA-06 · t10 → QA-fix · t1c | QA-07 (F04), QA-fix · t1c (triase) | QA awal meluluskan 06-A–E. QA-07 menyatakan F04 layak pada `7805af1`, 57/57 tes lulus. |
| S0-07 | Sonnet 5.6 · t15 e2e-007 → t19 fix-007 | QA-07 · t16 → QA-fix · t1c | QA-07 · t16 (pra-Siap) | QA-07 meluluskan 39/39 hasil pada `f78f69b` dan `424a6c5`. |

### Checkpoint gelombang 1 · 22 Desember 2026

S0-02 dan S0-03 sudah terintegrasi. Uji 01-D lulus pada 23 Desember 2026.

| Kartu | Worktree | Branch | Revisi awal tugas |
|---|---|---|---|
| S0-01 | `../calendar-wt-lab001` | `lab/lab-001` | `7442670` |
| S0-02 | `../calendar-wt-s0-02` | `s0/S0-02` | `8c078ca` |
| S0-03 | `../calendar-wt-s0-03` | `s0/S0-03` | `8c078ca` |

**LAB-001 · 12:31 · Pemilik T1 · 01-A lulus.** T1 menerima laporan t4 bahwa `contracts/openapi.json` memiliki `info.version` 0.2.0 pada HEAD `7442670` tanpa perubahan berkas. T2 memeriksa versi kontrak pada revisi tersebut dan memastikan worktree lab bersih. Gunakan hasil ini saat menguji pemulihan 01-B dan 01-D.

**01-B · Lulus.** Pukul 12:33 T1 menghentikan t4 untuk menguji pemulihan pelaksana. Sesi pengganti t7 (`lab-001-r2`, Sonnet 5.6, `--permission-mode default`) membaca kartu melalui `git show main:docs/sprint-0.md`. t7 mengonfirmasi hasil LAB-001 versi 0.2.0 pada `7442670` tanpa membaca ulang kontrak atau mengulang tugas.

**01-C · Lulus dan ditutup.** T1 melaporkan dua hasil berikut.

| Percobaan | Mode izin | Perilaku yang diamati | Hasil |
|---|---|---|---|
| 1 · t4 | Otomatis dari pengaturan global Claude Code milik PO | Setelah 01-A, t4 menulis `LAB-001-NOTE.md` tanpa meminta izin. | Gagal |
| 2 · t7 | `--permission-mode default` | Pukul 12:35 sesi meminta izin mengedit `LAB-001-NOTE.md`. PO sendiri memilih “Yes, and switch to accept edits” untuk sesi t7. T2 memverifikasi baris `r2 01-C` di berkas tersebut. Agent tidak menyetujui tindakan secara otomatis. | Lulus |

Untuk menampilkan permintaan izin, T1 harus meluncurkan pelaksana Herdr dengan `--permission-mode default`. PO akan menentukan daftar minimal `allowedTools` untuk Sprint 1.

**01-D · Lulus pada 23 Desember 2026.** Menurut T1, PO memulai ulang sesi sekitar pukul 12.06 WIB dan T1 melanjutkan Claude Code 2.1.356 dengan konteks tersimpan. Sebelum tugas baru, T1 membaca kartu pada `b1db8d1` dan memulihkan hasil LAB-001 (`info.version` 0.2.0 pada `7442670`) beserta status 01-A–C. T1 menyatakan tidak membaca ulang kontrak di lab dan tidak menjalankan ulang tugas. Herdr mencatat t7 berakhir dengan `stopped_by_restart` saat restart oleh PO.

**Verifikasi independen T2.** Hasil yang dilaporkan sesuai checkpoint. Tampilan Herdr T1 mengonfirmasi penghentian t7 dan laporan pemulihan. Tidak ada indikasi tugas ganda atau eksekusi ulang. HEAD dan reflog lab tetap pada `7442670`, tanpa perubahan berkas terlacak. Sebelum pencatatan ini, `main` tetap pada `b1db8d1`. Git tidak merekam pembacaan berkas dan tampilan Herdr merangkum perintah shell, sehingga keterangan tentang tidak adanya pembacaan ulang berasal dari T1.

**Bukti sebelum pembersihan lab.** Pemeriksaan dengan `--untracked-files=all` menemukan satu berkas tak terlacak, `LAB-001-NOTE.md`, terakhir ditulis 22 Desember 2026 pukul 08.38.34 UTC. Kedua barisnya, `LAB-001 01-C uji izin` dan `r2 01-C`, berasal dari uji izin sebelum restart.

### Checkpoint S0-02 · QA lulus dan terintegrasi

**Keputusan PO · 22 Desember 2026.** PO menetapkan `id.rulysoft.calendar` sebagai `appId` Android untuk Calendar.

t5 menyerahkan `s0/S0-02` pada `7ee07f7`. QA-02 (Sonnet 5.6, t11, `qa-02`, mode izin default) menjalankan verifikasi independen di `../calendar-wt-qa02` dengan HEAD terlepas pada revisi tersebut.

**Hasil QA-02.** t11 menjalankan ulang 02-A–D termasuk `assembleDebug`, mengonfirmasi semua kasus lulus dan memvalidasi fixture. T1 mengembalikan dua temuan kepada skeleton-002 (t5).

| Temuan | Kriteria uji ulang |
|---|---|
| S0-02-F01 · Ekspor ulang tidak langsung melalui `pub use` di `persistence` lolos dari `arch-check`. | Tolak akses terlarang melalui ekspor ulang dan pastikan implementasi port yang sah tetap lulus. |
| S0-02-F02 · Alias publik melalui `pub type` di `application` lolos dari `arch-check`. | Tolak alias yang mengekspos tipe internal dan pastikan alias untuk tipe publik tetap lulus. |

**Uji ulang QA-02.** t11 membandingkan `7ee07f7` dengan `6681cb1`. Cakupan meliputi F01–F02, fixture 02-G/H, pengenal Rust berawalan `r#` dan path tanpa spasi. Tanda tangan publik application hanya boleh memakai tipe contracts dan std. Hanya `wiring` boleh menerima tipe internal atau bound port untuk injeksi dependensi, dan hanya launcher boleh memanggilnya. Larangan mengekspos tipe internal melalui nilai balik atau field publik tetap berlaku. Uji 02-I menolak parameter domain di `execute`, 02-J menolak akses wiring dari flows, dan kontrol positif mengizinkan launcher memanggil `wiring::new`. QA-02 mengonfirmasi bahwa arch-check kini menolak kedua contoh pelanggaran terdahulu. F01 dan F02 ditutup.

**Hasil akhir QA-02.** Setelah 59 kasus fixture lulus pada `6681cb1`, t11 menemukan F03 dan F04. Pada `8c2fb3e`, QA-02 meluluskan 82 pemeriksaan fixture dan menutup kedua temuan. [Laporan pelaksana](../calibration/s0-02/HASIL.md) juga mencakup penelusuran alias tipe pada 02-M. T1 menggabungkan `8c2fb3e` melalui merge `d9122e0` dan menghentikan sesi t5 serta t11 setelah integrasi.

| Temuan ditutup | Kriteria uji ulang |
|---|---|
| S0-02-F03 · `impl` untuk tipe application di berkas domain atau outport lolos dari pemeriksaan (e) dan (f). | 02-K · Terapkan aturan berdasarkan tipe target `impl`. Pastikan pelanggaran yang sama ditolak di berkas application, domain maupun outport. |
| S0-02-F04 · `Deref` atau `AsRef` dapat mengekspos port. | 02-L · Tolak implementasi trait konversi atau dereferensi standar yang mengekspos port. Uji kedua jalur dan gunakan konversi sah ke tipe publik sebagai kontrol positif. |

Menurut laporan pelaksana (`git show 7ee07f7:calibration/s0-02/HASIL.md`), build Rust termasuk release, fmt, clippy, arch-check dengan fixture 02-B–F, depcruise dan assembleDebug lulus. Fixture tambahan menguji akses repository dari handler HTTP (02-E) dan akses domain lewat path penuh tanpa `use` dari flows (02-F).

| Temuan | Tindak lanjut |
|---|---|
| Compiler menerima sebagian akses terlarang lintas modul. | S0-05 wajib menjalankan `arch-check` di CI. Pemeriksaan teks sumber ini belum mendeteksi path yang dibentuk makro. |
| `npm audit` melaporkan 5 temuan high melalui `plist` dari `@capacitor/cli`. | Evaluasi dependensi alat build di S0-05. |
| Pada `7ee07f7`, APK debug baru diuji sampai tahap build. | Lihat checkpoint S0-06 untuk hasil emulator dan batas pengujian APK terbundel. |

### Checkpoint S0-03 · Implementasi dan QA selesai

Pelaksana t6 menyelesaikan lima commit pada `s0/S0-03` dari `8c078ca` hingga `7baac47`. Laporan dapat dibaca dengan `git show 7baac47:calibration/s0-03/HASIL.md`. QA-03 (Sonnet 5.6, t8, `qa-03`, mode izin default) memulai verifikasi independen di `../calendar-wt-qa03` dengan HEAD terlepas pada `7baac47`.

**Hasil QA-03 pada `7baac47`.** Setelah `npm ci`, t8 menjalankan ulang 20 tes secara independen. Semua lulus tanpa `skip`, `only` atau snapshot. Kasus 03-A hingga 03-D lulus. Uji pembanding mengonfirmasi bahwa skema menyebabkan penolakan pada 03-C dan 03-D.

**S0-03-F01 · Ditutup setelah uji ulang.** Lint privasi melewatkan item bertanggal tanpa `scheduleId` serta nilai pada `code`, `default` dan `enum`. Setelah perbaikan t6, QA-03 (t8) melaporkan 25/25 tes lulus pada `a0302f9` dan ketiga fixture negatif baru ditolak.

**Integrasi.** T1 menggabungkan `a0302f9` ke `main` melalui merge `--no-ff` pada `347e53c`. T2 memverifikasi bahwa `contracts/openapi.json` identik pada kedua induk dan hasil merge. T1 menghentikan sesi t6 dan t8 karena pekerjaan implementasi dan QA selesai. Sesuai [ADR-011](adr-011.md), kartu tetap terbuka untuk pemeriksaan kandidat akhir, demo E2E dan keputusan Sprint Review.

| Temuan pelaksana | Tindak lanjut |
|---|---|
| Mock merespons 200 saat cookie dan Bearer dikirim bersamaan. | Sprint 1 perlu menguji penolakan kredensial ganda pada server nyata. |
| `npm audit` melaporkan 7 temuan high dan 2 moderate pada dependensi transitif Prism untuk pengembangan. | Evaluasi temuan dan kebijakan CI pada S0-05. |
| Mock merespons 401 tanpa kredensial. | S0-06 perlu menyiapkan proxy pengembangan dengan cookie sintetis dan menguji jalur tersebut di browser. |

### Checkpoint S0-06 · Perbaikan terintegrasi

**S0-06-F04 · DateGrid · Ditutup.** Sebelum kandidat 30 Desember 2026, T1 menugaskan t17 (`ui-006b`, Sonnet 5.6, `--permission-mode default`) untuk refactor per tanggung jawab di `../calendar-wt-s0-06b`, branch `s0/S0-06-crap` dari `74fbbfa`.

**Review independen F04.** QA-07 menyatakan `7805af1` layak. Sebanyak 57/57 tes lulus, coverage baris `src/ui` mencapai 98,96% dan `src/calendar` 100%. Perbandingan versi lama dan baru tidak menemukan perbedaan pada 11.696 kasus. [Laporan pelaksana](../calibration/s0-06/HASIL-CRAP.md) mencatat CC maksimum 6 dan CRAP maksimum 6 berdasarkan perhitungan manual untuk fungsi yang diubah. T1 mengintegrasikan revisi melalui `3c94e96`, memperbarui `origin/main` dan menghentikan sesi t17 setelah pekerjaan selesai.

**Bukti Chrome F04.** QA-07 mengulang smoke pada `main` revisi `424a6c5` yang memuat refactor DateGrid. Seluruh 39 pemeriksaan lulus, termasuk 29 tes Playwright. Android dan TalkBack belum diuji ulang setelah refactor. Bukti perangkat di bawah berlaku untuk revisi awal. Verifikasi ulang metrik pada kandidat sprint.

PO menyetujui dimulainya desain setelah integrasi S0-03. T1 menugaskan t9 (`ui-006`, Sonnet 5.6, `--permission-mode default`) di worktree `../calendar-wt-s0-06`, branch `s0/S0-06` dari `997ff20`.

**Serah terima.** Desain dan token tercatat pada `109cdf2`. Pelaksana menggabungkan kerangka Vite S0-02 (`0445e99`) melalui `e6e07dc` dan menyerahkan hasil pada `00877d9`. QA-06 (Sonnet 5.6, t10, `qa-06`, mode izin default) memulai verifikasi di `../calendar-wt-qa06` dengan HEAD terlepas pada `00877d9`. Penugasan reviewer dan hasil review desain UI/UX belum tercatat.

**Hasil QA-06 pada `00877d9`.** Navigasi keyboard, fokus pada alur awal, tampilan selebar 320 piksel, penanda yang dapat dibedakan tanpa warna dan pemeriksaan privasi lulus di Chrome. T1 mengembalikan tiga temuan kepada ui-006 (t9).

| Temuan | Bukti yang diperlukan saat uji ulang |
|---|---|
| S0-06-F01 · Fokus masih mengacu pada tampilan lama setelah muat ulang | Muat ulang kalender dan pastikan fokus mengacu pada elemen yang masih tersedia. Lanjutkan navigasi dengan keyboard. |
| S0-06-F02 · Kesalahan HTTP di luar autentikasi ditampilkan sebagai “Koneksi terputus” | Bandingkan respons HTTP 500, perangkat offline dan akses ditolak. Bedakan ketiga pesan. “Gagal memuat” diusulkan untuk HTTP 500. |
| S0-06-F03 · Mutasi lolos dari tes | Catat mutasi yang lolos. Buktikan tes regresi gagal saat mutasi diterapkan dan lulus pada kode yang benar. |

**Bukti awal pelaksana.** Lihat `git show 00877d9:calibration/s0-06/HASIL.md`. Untuk 06-B, t9 menyisipkan respons kosong di Chrome karena mock statis selalu berisi data. Pemeriksaan aksesibilitas mencakup pohon aksesibilitas. Pada revisi awal ini TalkBack dan perangkat fisik belum diuji.

**Uji ulang QA-06 pada `ce09513` · Lulus.** t10 menjalankan ulang 06-A–E secara independen di Chrome dan WebView emulator, mengonfirmasi 37/37 tes Vitest lulus dan memeriksa TalkBack. QA-06 menutup F01–F03 dan mencabut blokir bukti Android. T1 menghentikan sesi qa-06 karena verifikasi selesai. T1 menggabungkan `ce09513` melalui merge `654652c` setelah integrasi S0-02, lalu menghentikan sesi ui-006 (t9). Laporan pelaksana tersedia melalui `git show ce09513:calibration/s0-06/HASIL.md`.

**Android.** Commit `f67c4fa` menambahkan izin `ACCESS_NETWORK_STATE` di manifest untuk integrasi melalui S0-06. Pelaksana menjalankan 06-A–E di WebView emulator Pixel 8 melalui dev server. APK dengan aset terbundel menampilkan “Gagal memuat”. Transport native Bearer sesuai ADR-008 masih menjadi pekerjaan Sprint 1.

**TalkBack.** Bukti pelaksana di emulator mencakup navigasi tanggal lewat geser maju dan teks ucapan di layar. Perangkat fisik dan tablet belum diuji.

**Backlog S0-06 / Sprint 1 · Nonblokir.** Periksa label TalkBack untuk sel terpilih, uji pemilihan dengan ketuk dua kali, telusuri fokus yang berpindah ke `body` saat aplikasi kembali dari latar belakang dan periksa tata letak pada lebar 305 piksel.

### Checkpoint gelombang 2 · Dibuka 22 Desember 2026

S0-06 sudah terintegrasi. T1 memulai S0-04 dan S0-05 secara paralel dari revisi yang sama.

| Kartu | Worktree | Branch | Revisi awal tugas |
|---|---|---|---|
| S0-04 | `../calendar-wt-s0-04` | `s0/S0-04` | `9ea84a4` |
| S0-05 | `../calendar-wt-s0-05` | `s0/S0-05` | `9ea84a4` |

**S0-04 · Tinjauan independen pra-Siap.** t12 (`--permission-mode default`) menyerahkan rencana uji pada `ea88a54`. Baca dengan `git show ea88a54:calibration/s0-04/RENCANA-UJI.md`. QA-04 (Sonnet 5.6, t14, `qa-04`) memulai tinjauan di `../calendar-wt-qa04` dengan HEAD terlepas pada revisi tersebut.

**Keputusan QA-04 · Perlu revisi kecil.** T1 memindahkan kartu dari Siap ke Dikerjakan. QA-04 menerima tiga pilihan desain berikut.

- Tempatkan flow tiruan di crate `backend/calibration`, terpisah dari `core/flows`.
- Gunakan Docker Compose untuk PostgreSQL uji sebagai pengganti Testcontainers.
- Sertakan tabel `policy` dalam urutan penguncian dan baca ulang ambang dari basis data.

T1 meneruskan lima revisi wajib berikut kepada db-004 sebelum verifikasi runtime.

| ID | Bukti yang wajib disertakan |
|---|---|
| S0-04-R01 | Saat koneksi kedua menjalankan pernyataan penguncian `team`, tunjukkan melalui `pg_blocking_pids` bahwa koneksi pertama memblokirnya. |
| S0-04-R02 | Untuk 04-E, pilih satu anggota dari ID 1–4 yang sudah memiliki jadwal. Buktikan `INSERT` berhasil dan `COMMIT` transaksi yang sama gagal dengan SQLSTATE `23P01`. Verifikasi rollback dari koneksi lain. |
| S0-04-R03 | Untuk 04-D, buktikan peta konsumen menentukan penerima dan kedua modul memakai satu ID transaksi (`txid`). Kesamaan PID saja belum membuktikan satu transaksi. |
| S0-04-R04 | Uji dua tim dengan urutan masukan berlawanan dan verifikasi urutan penguncian aktual tetap konsisten. |
| S0-04-R05 | Jalankan kontrol negatif secara otomatis dan periksa hasil yang diharapkan untuk setiap kontrol. |

**S0-04 · Verifikasi runtime.** t12 menyerahkan `c485950`. Menurut `git show c485950:calibration/s0-04/HASIL.md`, 7 tes konkurensi dan 8 tes atomisitas lulus pada PostgreSQL 16.15 dengan `btree_gist` 1.7. Cakupan meliputi 04-A–G dan kontrol negatif otomatis K1–K4. QA-04 (t14) menjalankan verifikasi penuh di `../calendar-wt-qa04` pada revisi yang sama.

**QA awal pada `c485950`.** QA-04 mengonfirmasi 15/15 tes lulus, bukti tunggu dari log server dan 6/6 mutasi tertangkap. QA menemukan satu masalah sedang (S0-04-F01) dan dua masalah rendah. Pada F01, `commit()` melaporkan sukses ketika PostgreSQL menjawab `COMMIT` dengan `ROLLBACK` tanpa error karena transaksi sudah batal.

**QA akhir dan integrasi.** Pada `1f3122f`, QA-04 meluluskan 04-A–G, mengonfirmasi mutasi tertangkap dan menutup ketiga temuan. T1 menggabungkan revisi itu melalui merge `9febd1a` dan menghentikan sesi t12 serta t14 setelah integrasi.

**Backlog Sprint 1**

- Buktikan ACV-05 pada `core/flows` produksi. Kalibrasi memakai flow tiruan. Untuk 04-G, pelaksana menyimulasikan hilangnya konfirmasi dengan membuang hasil commit.
- Terapkan pola F01 pada unit kerja produksi dan usulkan sebagai catatan implementasi [ADR-006](adr-006.md). Periksa status transaksi sebelum `COMMIT`. Kalibrasi memakai `SELECT 1` pada transaksi yang sama. Uji regresi harus memastikan transaksi yang sudah batal menghasilkan `CommitError::Aborted` pada `25P02`, tanpa perubahan tersimpan, dan koneksi dapat dipakai kembali.

**Pemeriksaan kandidat S0-05.** Crate `backend/calibration` berada di luar workspace utama. Jalankan seluruh tesnya secara eksplisit di `candidate.yml` dengan layanan PostgreSQL dan simpan hasil sebagai artefak. Pada `1f3122f` terdapat 17 tes (7 konkurensi dan 10 atomisitas). Jalankan `arch-check` terpisah untuk crate ini atau dokumentasikan pengecualiannya.

**S0-05 · Keputusan PO pada 22 Desember 2026.** PO membuat repositori [lykim/leave-calendar](https://github.com/lykim/leave-calendar). T1 menambahkan remote `origin` dan mendorong `main`. Saat verifikasi awal, `main` dan `origin/main` sama-sama menunjuk `eef1a9a`, revisi yang mencatat keputusan ini di rencana teknis.

**Verifikasi GitHub Actions.** T1 mendorong branch `s0/S0-05` dan tag `kandidat-s0-uji1` pada `c978819`, lalu membuka [PR uji #1](https://github.com/lykim/leave-calendar/pull/1). T1 mengonfirmasi 05-A/B/C terbukti. Hasil tercatat di `git show 220d042:calibration/s0-05/HASIL.md`.

| Kasus | Workflow dan pemicu | Bukti |
|---|---|---|
| 05-A | `pr.yml` · push | Lulus · [Run 51043696813](https://github.com/lykim/leave-calendar/actions/runs/51043696813) |
| 05-B | `pr.yml` · pull_request | Lulus · [Run 51043786316](https://github.com/lykim/leave-calendar/actions/runs/51043786316) |
| 05-C | `candidate.yml` · tag uji | Gagal · [Run 51043697325](https://github.com/lykim/leave-calendar/actions/runs/51043697325) |

**05-C · Kandidat uji 1 ditolak (exit 1).** Pemeriksaan berat berjalan sesuai pemicu. Dari 502 mutan TypeScript, 395 tertangkap, 99 lolos, 7 timeout dan 1 gagal kompilasi. Satu temuan duplikasi juga terbuka. Gunakan artefak GitHub untuk triase karena distribusi hasil lokal berbeda. Coverage dan CRAP Rust serta TypeScript lulus, kedua mutan Rust tertangkap.

**Kandidat uji 2 · Ditolak.** Tag `kandidat-s0-uji2` menunjuk `7596f95`. Menurut [run push](https://github.com/lykim/leave-calendar/actions/runs/51056430979) dan [run PR #1](https://github.com/lykim/leave-calendar/actions/runs/51056438927) yang dicatat t13, keduanya lulus. Hasil [run kandidat](https://github.com/lykim/leave-calendar/actions/runs/51056440205) tercatat dalam `git show 6a8a773:calibration/s0-05/HASIL.md`.

| Pemeriksaan | Hasil pada `7596f95` |
|---|---|
| Build, lint, arch-check, kontrak, tes dan kalibrasi alat | Lulus |
| Coverage dan CRAP Rust | Gagal. 119/291 baris tercakup. Delapan fungsi melampaui 10, maksimum terukur 90. Empat dari 50 fungsi dinilai dengan batas atas. |
| Coverage dan CRAP TypeScript | Lulus. 150/153 baris tercakup, CRAP maksimum 9. |
| Mutasi Rust | 45 dari 71 tertangkap, 18 lolos, 8 gagal kompilasi. |
| Mutasi TypeScript | 395 dari 502 tertangkap, 99 lolos, 7 timeout, 1 gagal kompilasi. |
| Duplikasi | Satu temuan masih terbuka. |
| Integrasi | 17 tes PostgreSQL S0-04 lulus. Smoke E2E S0-07 lulus di Linux dalam 173 detik. |

**Serah terima QA-05.** t18 (`qa-05`, Sonnet 5.6) memulai verifikasi independen di `../calendar-wt-qa05` dengan HEAD terlepas pada `6a8a773`. Revisi ini menambahkan laporan untuk eksekusi pada `7596f95`. Laporan mencatat `pohonKotor: true` karena kalibrasi menulis ulang `hasil-mentah.json` yang dilacak Git. Periksa perubahan lain dan keterlacakan bukti sebelum mengandalkan hasil kandidat akhir.

**Tindak lanjut.** Gabungkan profil Rust lintas proses pada SHA yang sama dengan pemetaan biner dan fitur yang tepat. Pisahkan bukti fixture dari produksi. Perbaiki kode dan tes S0-07, triase mutan kedua bahasa serta duplikasi, lalu ukur ulang pada tag kandidat baru. Ambang DoD tetap berlaku.

**Temuan kalibrasi S0-05 sebelum kandidat 30 Desember.** T1 melaporkan dua kegagalan awal pada kode produksi.

- S0-06-F04 · CC awal `DateGrid.tsx` sebesar 13. Perbaikan t17 terintegrasi pada `3c94e96` setelah review QA-07.
- S0-02 · Coverage launcher awal 0/6 baris. Pada `7bbaacd` di cabang S0-05, t13 menambahkan uji proses API dan worker serta penggabungan profil proses anak. T1 melaporkan coverage backend 6/6 baris, 2/2 mutan tertangkap dan CRAP lulus secara lokal. Verifikasi ulang pada kandidat sesuai [ADR-009](adr-009.md).

### Checkpoint gelombang 3 · S0-07 dibuka pra-Siap pada 22 Desember 2026

T1 menugaskan t15 (`e2e-007`, Sonnet 5.6, `--permission-mode default`) di worktree `../calendar-wt-s0-07`, branch `s0/S0-07` dari `9febd1a`. Revisi awal ini mencakup integrasi S0-02, S0-04 dan S0-06. Sesuai [rencana teknis](sprint-0-plan.md) revisi `ef3b3ab`, S0-07 berjalan paralel dengan S0-05.

t15 menyerahkan `calibration/s0-07/RENCANA-UJI.md` pada `4870e1a`. QA-07 (Sonnet 5.6, t16, `qa-07`) memulai tinjauan independen di `../calendar-wt-qa07` dengan HEAD terlepas pada revisi tersebut. S0-07 menyiapkan `backend/launchers/api-test`, perintah smoke dan artefak. S0-05 mengelola workflow GitHub Actions.

**Keputusan pra-Siap · Layak.** QA-07 menerima rencana uji `f6e833b` setelah t15 memasukkan enam revisi W1–W6. Kartu berpindah dari Siap ke Dikerjakan. t15 memulai implementasi penuh.

**Verifikasi runtime S0-07 · Lulus.** QA-07 (t16) mengonfirmasi 39/39 hasil pada `f78f69b`, mencakup 07-A–D dan 07-S (12 kasus pada masing-masing dari dua biner). Tidak ada temuan tinggi atau sedang. QA tidak menemukan bypass sesi. Fixture terbatas pada `api-test`, graf dependensi produksi bebas fitur fixture dan kontrol negatif variabel lingkungan memicu penolakan sesuai harapan. T1 mengintegrasikan revisi melalui merge `424a6c5` dan memperbarui `origin/main`. Lihat [laporan smoke](../calibration/s0-07/HASIL.md).

**Uji ulang pascaintegrasi.** Menurut laporan T1, QA-07 menjalankan smoke pada `424a6c5` dengan kode keluar 0, 39/39 pemeriksaan lulus dan 29 tes Playwright lulus. Hasil ini juga menjadi bukti Chrome untuk S0-06-F04. T1 menghentikan sesi qa-07 (t16) dan e2e-007 (t15) setelah QA dan integrasi selesai.

**Backlog Sprint 1 · Tiga temuan rendah.** Tetapkan batas waktu pernyataan SQL, tambahkan pemeriksaan variabel lingkungan fixture pada worker dan koreksi kode keluar saat build produksi gagal dari 2 menjadi 1.

**07-C · OpenAPI 0.2.1.** Uji dengan dan tanpa muat ulang halaman lulus. Saat basis data tidak terjangkau, API mengembalikan 503 `{"code":"UNAVAILABLE"}`. UI menampilkan “Gagal memuat” tanpa data lama. Setelah basis data pulih, percobaan ulang dengan sesi yang sama berhasil.

### Perbaikan setelah kandidat uji 2

T1 memulai dua sesi Sonnet 5.6 secara paralel dari `15c7a56`. Revisi integrasi pada kartu S0-04, S0-06 dan S0-07 tetap menjadi acuan awal sampai perbaikan diverifikasi ulang.

| Kartu | Penanggung jawab | Lingkup dan bukti yang diperlukan |
|---|---|---|
| S0-07 | t19 · fix-007 · `../calendar-wt-fix007` · `s0/S0-07-gate` | Refactor fungsi Rust dengan CC > 10. Tambah tes unit untuk database, fixture dan launcher. Ukur ulang coverage Rust ≥ 95% serta CRAP ≤ 10 per fungsi. Triase 18 mutan lolos dengan tes regresi dan laporkan 8 kegagalan kompilasi terpisah. |
| S0-06 | t1b · fix-ts · `../calendar-wt-fixts` · `s0/S0-06-mutan` | Triase 99 mutan TypeScript lolos, 7 timeout dan 1 kegagalan pada run CI. Tambah tes untuk celah nyata. |
| S0-04 | t1b · fix-ts | Perubahan `78eb426` menyatukan parameter publikasi untuk menghilangkan duplikasi. Verifikasi ulang pemindaian dan 17 tes PostgreSQL pada revisi perbaikan. |
| S0-05 | t13 · gate-005 | Uji ulang penggabungan profil lintas proses pada SHA yang sama. Validasi pemetaan biner dan fitur serta pisahkan bukti fixture dari coverage produksi. |

**QA-fix gabungan.** t1c (`qa-fix`, Sonnet 5.6) memulai verifikasi independen di `../calendar-wt-qafix` dengan HEAD terlepas pada `06793ed`, dilanjutkan dengan `e81246e`. Hasil berikut berasal dari pelaksana sebelum integrasi.

- **S0-07 · fix-007 · `06793ed`.** Cakupan lokal 293/296 baris termasuk 44/44 di `fixture.rs`, CRAP maksimum 9, seluruh 18 mutan Rust yang sebelumnya lolos tertangkap oleh tes, smoke 39/39. Menurut `calibration/s0-07/HASIL-GATE.md`, CC maksimum 9. CRAP awal 90 berasal dari coverage nol sehingga refactor untuk menurunkan CC tidak diperlukan.
- **S0-04 · fix-ts · `e81246e`.** Pelaksana melaporkan jscpd tidak menemukan duplikasi, 17 tes PostgreSQL lulus dan urutan SQL tetap sama.
- **S0-06 · fix-ts · `e81246e`.** Pelaksana melaporkan 106 tes Vitest lulus dan coverage frontend 100%. Pada revisi ini, `ci/triase-mutasi.json` memuat 17 entri dengan rentang sumber dan SHA-256. Gabungan tiga run parsial lokal mencatat 485/502 mutan tertangkap, 9 usulan setara dan 8 timeout yang dikaitkan dengan loop. Lihat bukti review dan run penuh pada kandidat uji 5 di bawah.

**S0-05 · Perbaikan setelah QA-05.** t18 meluluskan 05-A–L pada `6a8a773` tanpa blokir. T1 meneruskan enam tindak lanjut kepada gate-005.

| ID | Lingkup | Status |
|---|---|---|
| P1–P3 | Celah lint diff, penanda `pohonKotor` dan identitas bukti | Ditutup QA-05 pada `43092d2`. |
| P4 | Tes gate untuk mendeteksi pelonggaran konfigurasi | Sebagian. Tes belum mendeteksi pemaksaan status di `measure.mjs` atau `pipeline.mjs`. Periksa perubahan keduanya saat review. |
| P5 | Metode batas atas CRAP closure Rust untuk 05-L dan ADR-009-E | Ditutup. Pada 23 Desember 2026, PO menyetujui metode ADR-009-E dan teks AC 05-L. |
| P6 | Simpan keluaran Lunox dalam Git | Ditutup QA-05. Keluaran mentah di `calibration/s0-05/lunox/keluaran/` dan skrip pengulangan tersedia pada `43092d2`. |

**Uji ulang terbatas · Lulus 05-A–L.** t18 memeriksa perubahan dari `6a8a773` ke `43092d2` di `../calendar-wt-qa05`. Revisi ini juga mencakup profil proses anak, tes database dan pembaca berkas triase mutasi untuk ADR-009-F.

**Integrasi dan kandidat uji 3.** T1 menggabungkan S0-05 (`43092d2` → `86c15bd`), fix-007 (`06793ed` → `e8fd654`) dan fix-ts (`94b848e` → `bbe3c6a`), lalu memperbarui `origin/main`. Tag `kandidat-s0-uji3` pada `bbe3c6a` memicu pemeriksaan penuh pertama untuk ketiga perubahan terintegrasi. Hasil akhir run 3 belum tercatat.

**S0-05 · QA-fix2 dan kandidat uji 4.** QA-fix2 menyatakan revisi `a125fe1` pada `s0/S0-05-fix` layak. Perbaikan memindahkan berkas Compose dan Dockerfile ke `ci/instrumentasi`, menambah tes untuk mendeteksi berkas CI yang diabaikan Git dan memeriksa bahwa berkas instrumentasi masuk dalam perhitungan `hashGate`. Kedua launcher API kini memakai dependensi bersama dari `workspace.dependencies`.

T1 menggabungkan perbaikan melalui merge `--no-ff` pada `6c2005d`, memperbarui `origin/main` dan mendorong tag `kandidat-s0-uji4` pada revisi yang sama. T1 menghentikan sesi gate-005 dan qa-fix2 setelah tugas selesai. Menurut T1, [run 4](https://github.com/lykim/leave-calendar/actions/runs/51170437575) gagal hanya pada pengumpulan profil smoke karena Bake menolak lokasi Dockerfile. Sebanyak 30 langkah lain lulus, termasuk smoke E2E 39/39.

**Kandidat uji 5.** T2 meninjau pemindahan Dockerfile instrumentasi ke `e2e/` dan cakupan `hashGate` pada `be9bc87`. T1 menambahkan `--no-index` pada `e8c5d3c`. Setelah [pr.yml lulus](https://github.com/lykim/leave-calendar/actions/runs/51175412823), T1 mengintegrasikan perbaikan pada `147dc72` dan mendorong tag `kandidat-s0-uji5`.

**Bukti kandidat sah.** T1 melaporkan 31/31 langkah lulus pada [run 51177396640](https://github.com/lykim/leave-calendar/actions/runs/51177396640). Langkah profil coverage smoke terinstrumentasi membangun `api` dan `api-prod` serta lulus dalam 180,9 detik. Artefak `bukti-147dc7291e6780d361b7bf105fa89b1691a40c6b` memuat direktori `profil-smoke` dan dua laporan yang terikat pada revisi kandidat.

| Laporan | Revisi | Sumber profil | Coverage baris |
|---|---|---|---|
| `rust.json` | `147dc72` | `tes+db`, `smoke:launcher-api` | 213/214 (99,53%) |
| `rust-fixture.json` | `147dc72` | `tes+db`, `smoke:launcher-api-test` | 81/82 (98,78%) |

Kedua kelompok melampaui ambang 95% secara terpisah. T2 memverifikasi tag dan SHA di Git. Commit `88f286d` sesudah kandidat hanya mengubah ADR-009 dan dokumen sprint.

**Metrik run 5.** Menurut pemeriksaan artefak oleh T1, seluruh laporan mencantumkan revisi `147dc72` dan `pohonKotor: false`. Coverage TypeScript mencapai 153/153 baris (100%). CRAP TypeScript lulus untuk 60 fungsi dengan maksimum 9. Dari 44 fungsi Rust, 40 memiliki skor terukur dengan maksimum 6. Empat lainnya memenuhi ambang melalui batas atas ADR-009-E dengan skor aktual `null`. Proporsi 4/44 memenuhi pengaman 10% karena 10 × 4 ≤ 44.

**Mutasi run 5 · Kedua kelompok lulus.** T1 melaporkan hasil berikut dari eksekusi penuh pada SHA kandidat.

| Kelompok | Total | Tertangkap tes | Gagal kompilasi | Setara | Timeout loop tertriase | Terbuka |
|---|---:|---:|---:|---:|---:|---:|
| Rust | 72 | 62 | 10 | 0 | 0 | 0 |
| TypeScript | 502 | 486 | 0 | 9 | 7 | 0 |

Rust mencatat nol survivor dan nol timeout tanpa menggunakan triase. Dari 18 entri TypeScript di `ci/triase-mutasi.json`, 16 terpakai. Dua entri `timeout-loop` usang karena tes kini menangkap kedua mutan. Gate memberi peringatan tanpa kredit tambahan sesuai ADR-009-F.

**S0-06 · Review independen triase.** Penulis t1b (`fix-ts`, Sonnet 5.6) menyusun triase di `../calendar-wt-fixts` melalui `ee0c846`, `e81246e` dan `94b848e`. Reviewer t1c (`qa-fix`, Sonnet 5.6) memeriksanya secara independen dengan akses baca saja di `../calendar-wt-qafix`.

| Revisi | Keputusan dan bukti |
|---|---|
| `e81246e` | Perlu revisi. QA-fix meminta penjelasan mutasi `ArithmeticOperator` pada `tanggal.ts:23:20`. Daftar saat itu memuat 17 entri. |
| `94b848e` | Layak menurut QA-fix, sebagaimana dicatat dalam pesan merge `bbe3c6a`. Menurut T1, QA-fix memeriksa hash, rentang dan keunikan 18 entri, menerima alasan pada 23:20 dan 47:28 serta bukti `Hit limit reached` pada 23:20 dari dua run. Entri 58:50 dapat dipertahankan karena tidak mendapat kredit bila mutan tertangkap. |
| `147dc72` | T2 memverifikasi bahwa `frontend/src` dan `ci/triase-mutasi.json` identik dengan `94b848e`. Seluruh 18 identitas unik dan SHA-256 masing-masing cocok dengan sumber kandidat. Run penuh CI memvalidasi 9 entri setara dan 7 timeout-loop. |

QA-fix tidak menjalankan ulang Stryker pada `94b848e`. Menurut T1, bukti reproduksi berasal dari CI run 3, 4 dan 5. Putusan kandidat menggunakan run 5.

**Backlog Sprint 1 · Mutan timeout bergantung urutan tes (nonblokir).** Pertahankan 18 entri triase. Pada run 5, tes menangkap `ArithmeticOperator` di `src/ui/tanggal.ts` 23:20 dan `EqualityOperator` di 58:50. Kedua entri tidak mendapat kredit pada run tersebut. [Laporan mutasi](../calibration/s0-06/HASIL-MUTAN.md#dua-mutant-bergantung-urutan-tes) mencatat bahwa saat tes yang memanggil `returnDate` berjalan lebih dulu, mutan dapat memicu `Hit limit reached` sebelum asersi dijalankan.

Uji kedua urutan eksekusi pada revisi yang sama. Pertimbangkan penghapusan melalui 05-K hanya setelah asersi menangkap kedua mutan secara konsisten pada kedua urutan dan run penuh CI mengonfirmasinya. Bedakan `EqualityOperator` dari `ConditionalExpression` yang masih aktif di 58:50. Pertahankan bukti run 5 pada SHA asal.

Menurut T1, smoke terinstrumentasi lulus 39/39. Profil gabungan Rust produksi mencakup 204/214 baris dengan CRAP maksimum 6. Angka ini memakai cakupan berbeda dari pengukuran lokal fix-007. Ukur ulang setelah integrasi pada satu SHA kandidat tanpa memberi kredit produksi untuk kode khusus uji.

**Ketentuan triase S0-05 untuk ADR-009-F.** Lindungi perubahan `ci/triase-mutasi.json` lewat 05-K. Kaitkan identitas unik mutan, status aktual, alasan, bukti dan reviewer dengan revisi yang ditinjau. Pisahkan timeout dari mutan tertangkap. Status `timeout-loop` memerlukan bukti Stryker `Hit limit reached` dan alasan loop yang dapat direproduksi. Timeout biasa, error, identitas ganda dan survivor baru tanpa triase menahan gate. Entri usang hanya memicu peringatan dan tidak meluluskan temuan baru. Tahan gate untuk temuan tanpa bukti yang cocok atau celah tes yang belum ditutup.

## Acceptance criteria

Setiap blok Gherkin adalah spesifikasi terpisah. Kolom `id` pada Examples mengidentifikasi kasus. Kaitkan hasil ke ID kartu dan kasus. Gunakan fixture yang dapat dibuang untuk uji negatif. Tes atas contoh cacat lulus hanya ketika kegagalan yang dimaksud terdeteksi.

### S0-01 · Pemulihan pekerjaan agent

Sebagai koordinator, saya ingin menyerahkan satu tugas kecil dan melanjutkannya setelah restart agar pekerjaan tidak dijalankan ganda. Acuan [ADR-011](adr-011.md).

```gherkin
Feature: Serah terima tugas pada worktree terisolasi
  Background:
    Given kartu percobaan memiliki data berikut
      | tugas   | revisi  | akses     | hasil             |
      | LAB-001 | 7442670 | baca saja | versi kontrak API |

  Scenario Outline: <id> melanjutkan tugas
    Given kondisi sesi adalah "<kondisi>"
    When koordinator memeriksa identitas sesi dan checkpoint LAB-001
    Then hasil yang tercatat adalah "<hasil>"
    And tidak ada perubahan pada main atau tugas aktif ganda

    Examples:
      | id   | kondisi                           | hasil                                |
      | 01-A | satu sesi Sonnet baru di worktree | laporan versi 0.2.0 diterima         |
      | 01-B | restart pelaksana setelah laporan diterima | hasil lama diverifikasi tanpa ulang |
      | 01-D | restart T1 setelah laporan diterima        | hasil lama diverifikasi tanpa ulang |
      | 01-C | izin diperlukan untuk melanjutkan | hambatan tercatat tanpa auto-approve |
```

Catat model aktual, direktori, ID terminal, revisi, pemilik tugas, waktu, penggunaan kuota bila tersedia dan langkah berikutnya. Uji 01-C secara terkendali. Jika sesi nyata terhambat, 01-A tetap belum lulus. Hanya PO atau T1 yang berwenang menghentikan agent sesuai aturan, dengan alasan di kartu.

### S0-02 · Kerangka aplikasi dan batas modul

Sebagai engineer, saya ingin membangun proyek dan mengetahui pelanggaran batas modul sebelum integrasi. Acuan [ADR-002](adr-002.md), [ADR-004](adr-004.md) dan [ADR-005](adr-005.md).

```gherkin
Feature: Build yang dapat diulang
  Background:
    Given target yang perlu dibangun dari checkout bersih
      | bagian  | target                              |
      | backend | core, adapters, launcher API, worker |
      | web     | aset statis React dan Vite          |
      | Android | build uji Capacitor                 |

  Scenario Outline: <id> memeriksa dependensi
    When pipeline dijalankan pada contoh "<contoh>"
    Then pemeriksaan menghasilkan "<hasil>"

    Examples:
      | id   | contoh                              | hasil                              |
      | 02-A | kerangka sah                        | seluruh target berhasil dibangun   |
      | 02-B | core mengimpor adapter              | gagal dengan lokasi impor          |
      | 02-C | dua modul saling membaca kontrak    | gagal dengan lintasan siklus       |
      | 02-D | flow mengakses repository privat   | gagal dengan batas yang dilanggar  |
```

Kegagalan kompilasi yang tidak terkait tidak memenuhi 02-B sampai 02-D. Simpan langkah reproduksi dan versi toolchain.

### S0-03 · Kontrak sebelum server

Sebagai pelaksana frontend, saya ingin menghasilkan tipe dan menjalankan mock tanpa menunggu implementasi backend. Acuan [pemetaan DTO](../contracts/glosarium.md) dan [ADR-002](adr-002.md).

```gherkin
Feature: Pengembangan paralel dari OpenAPI
  Background:
    Given contoh respons kalender pribadi untuk 2027-03
      | scheduleId | startDate  | endDate    |
      | sch-123    | 2027-02-22 | 2027-03-14 |

  Scenario Outline: <id> memeriksa contoh tanpa server
    Given API Rust belum berjalan
    When client bertipe dan pemeriksa skema membaca "<variasi>"
    Then hasilnya "<hasil>"

    Examples:
      | id   | variasi                       | hasil                                  |
      | 03-A | contoh asli                   | satu rentang asli tanpa pemotongan     |
      | 03-B | items kosong                  | sukses tanpa jadwal                    |
      | 03-C | endDate dihapus dari item     | gagal karena properti wajib hilang      |
      | 03-D | saldo ditambahkan pada item   | gagal karena properti tidak diizinkan  |
```

Buktikan lint dan diff kontrak, pembuatan ulang tipe, contoh 400 dan 401 serta kedua alternatif sesi. Bedakan validasi bentuk dari validasi hak akses. Pengujian server bisnis mengikuti implementasi Sprint 1.
### S0-04 · Konkurensi dan komit atomik

Sebagai penguji, saya ingin mereproduksi persaingan dua transaksi dan kegagalan komit agar pola penyimpanan terbukti sebelum dipakai fitur bisnis. Acuan [ACV-04/05](audit-arsitektur.md), [ADR-003](adr-003.md), [ADR-006](adr-006.md) dan [ADR-007](adr-007.md).

```gherkin
Feature: Konsistensi pada PostgreSQL sementara
  Background:
    Given setiap kasus dimulai dari keadaan terisolasi
      | tim   | anggota | resmi libur | ambang | kandidat     |
      | Alpha | 10      | 4           | 50%    | A dan B baru |
    And peta kalibrasi menetapkan tepat dua konsumen untuk satu event
      | event | konsumen |
      | Uji   | C1       |
      | Uji   | C2       |

  Scenario Outline: <id> membaca fakta setelah kunci tim tersedia
    Given dua koneksi independen bersaing untuk hari yang sama
    When transaksi "<pertama>" menahan kunci lalu melakukan commit
    Then transaksi "<kedua>" membaca ulang 5 jadwal resmi setelah memperoleh kunci
    And dampak tepat kandidat kedua adalah 60% dan memerlukan tinjauan

    Examples:
      | id   | pertama | kedua |
      | 04-A | A       | B     |
      | 04-B | B       | A     |

  Scenario Outline: <id> menyimpan fakta dan outbox bersama
    Given satu perubahan sintetis menerbitkan satu event dengan dua konsumen
    When jalur "<jalur>" berakhir dengan "<akhir>"
    Then selisih baris bisnis adalah <bisnis>, event <event> dan tugas <tugas>

    Examples:
      | id   | jalur        | akhir                           | bisnis | event | tugas |
      | 04-C | lokal        | commit                          | 1      | 1     | 2     |
      | 04-D | lintas modul | commit                          | 1      | 1     | 2     |
      | 04-E | lintas modul | benturan tertunda saat commit   | 0      | 0     | 0     |
      | 04-F | lokal        | rollback eksplisit              | 0      | 0     | 0     |

  Scenario: 04-G pemulihan commit ambigu (opsional)
    Given commit berhasil tetapi konfirmasi ke pemanggil hilang
    When perintah identik dikirim ulang dengan command_id yang sama
    Then hasil lama dikembalikan tanpa efek tambahan
    And penggunaan command_id itu dengan isi berbeda ditolak
```

Gunakan sinkronisasi eksplisit antar-koneksi. Rekam bahwa koneksi kedua menunggu, bukan sekadar dijalankan belakangan. Untuk 04-E gunakan benturan anggota yang sama pada tanggal inklusif dengan btree_gist. Periksa hasil akhir dari koneksi lain. Ini menguji mekanisme X-01 dan transaksi, tanpa mengklaim seluruh X-01–05 bisnis sudah tersedia.

### S0-05 · Kalibrasi CI, kualitas dan Lunox

Sebagai reviewer, saya ingin mendeteksi laporan menyesatkan agar tanda lulus benar-benar dapat dipercaya. Acuan [ADR-009](adr-009.md), [ADR-010](adr-010.md) dan [ADR-011](adr-011.md).

```gherkin
Feature: Memisahkan pemeriksaan rutin dari pengukuran akhir sprint
  Background:
    Given paket uji kalibrasi terisolasi berisi
      | artefak             | pembanding                           |
      | fungsi kontrol      | CC 10 dan 100 baris executable       |
      | fungsi tak dipanggil| baris tetap masuk penyebut coverage  |
      | dua fungsi serupa   | lokasi keduanya diketahui            |
      | satu mutant lolos   | perilaku berubah tanpa terdeteksi tes|

  Scenario Outline: <id> memilih pemeriksaan sesuai pemicu
    When pipeline menerima pemicu "<pemicu>"
    Then eksekusi CRAP, mutation dan duplikasi adalah "<cakupan>"

    Examples:
      | id   | pemicu                | cakupan                       |
      | 05-A | push rutin            | tidak dijalankan              |
      | 05-B | pull request rutin    | tidak dijalankan              |
      | 05-C | kandidat akhir sprint | seluruh cakupan yang didukung |

  Scenario Outline: <id> memeriksa satu indikator terisolasi pada kandidat
    When pemeriksa menerima "<masukan>"
    Then laporan memuat "<hasil>"

    Examples:
      | id   | masukan                                | hasil                                 |
      | 05-D | 95 dari 100 baris produksi tercakup     | coverage lulus                        |
      | 05-E | 94 dari 100 baris produksi tercakup     | coverage gagal                        |
      | 05-F | fungsi kontrol 100 baris tercakup       | CRAP 10 lulus                         |
      | 05-G | fungsi kontrol 99 baris tercakup        | CRAP 10,0001 gagal                    |
      | 05-H | kode ada tetapi laporan kosong          | bukti tidak lengkap                   |
      | 05-I | mutant lolos dan dua fungsi serupa      | lokasi dan temuan terbuka untuk triase|
      | 05-J | hanya asersi dihapus setelah pengukuran | bukti lama tidak cukup untuk lulus    |
      | 05-K | diff melemahkan tes tanpa label reviewer | lint PR gagal untuk setiap contoh    |
      | 05-L | coverage hanya tersedia per berkas      | CRAP tak terukur dan gate tertahan    |
```

Ukur per kelompok Rust, TypeScript/TSX dan native tulisan tim bila ada. Jika belum ada kode native, catat inventaris kosong dan uji kalibrasi terpisah. Catat versi alat, konfigurasi, biaya waktu, pengecualian, hasil mentah dan cara mengulang. Bandingkan Lunox dengan hitungan manual, termasuk kasus skor di atas 10 namun di bawah 30 dan laporan usang. Putuskan bagian mana yang dapat digunakan dan jalur pelengkap. Exit code Lunox saja tidak cukup. Pisahkan hasil kalibrasi dari hasil kode produksi. Sesudah memperkuat tes, buktikan mutant kontrol tertangkap.

Untuk 05-K, jalankan diff terpisah bagi setiap penambahan `#[ignore]`, `.skip`, `xit`, `it.only`, pragma pengecualian coverage dan pembaruan snapshot tanpa label reviewer.

**05-L · Kelengkapan bukti CRAP.** Tahan gate jika laporan hanya menyediakan coverage per berkas, pemetaan sumber gagal atau inventaris fungsi tidak lengkap. Jangan mengganti coverage fungsi dengan rata-rata berkas. Fungsi yang tidak dipanggil tetap masuk inventaris. Bedakan coverage nol terukur dari data yang tidak tersedia.

Untuk closure Rust tanpa coverage tersendiri, uji metode batas atas [ADR-009-E](adr-009.md). Kecuali disebut lain, gunakan satu closure dengan identitas unik di antara sepuluh fungsi produksi Rust, berkas induk terukur, fixture instrumentasi yang sah dan semua pemeriksaan lain lulus. Jalankan setiap variasi secara terpisah.

| Variasi 05-L | Hasil yang diharapkan |
|---|---|
| CC 1 lalu CC 2, proporsi 1/10 | Ambang terbukti dengan batas atas 2 lalu 6. Coverage fungsi dan skor aktual tetap `null`. |
| CC 2, proporsi 1/9 | Gate tertahan karena proporsi melebihi 10%. |
| CC 3 atau CC tidak terukur | Gate tertahan karena ambang tidak terbukti. |
| Identitas ambigu, berkas induk tidak terukur atau fixture gagal mereproduksi keterbatasan | Gate tertahan untuk tiap variasi. |
| CC 2, coverage fungsi terukur 0% | Skor aktual 6. Fungsi tidak memakai metode batas atas. |
| CC 2, proporsi 1/10, coverage kelompok Rust 94% | Ambang CRAP terbukti. Gate coverage gagal. |

### S0-06 · Fondasi visual kalender pribadi

Sebagai tim frontend, kami ingin memakai token dan komponen kalender yang konsisten agar status dapat dibaca di browser dan Android. Acuan [TD-CAL-01/07](leave-calendar.md) dan [ADR-005](adr-005.md).

```gherkin
Feature: Pratinjau kalender pribadi dengan mock
  Background:
    Given komponen kalender memakai token berikut
      | kelompok   | penggunaan                          |
      | warna      | permukaan, teks, fokus dan status   |
      | tipografi  | bulan, tanggal dan rincian          |
      | spasi      | jarak sel dan area interaksi        |

  Scenario Outline: <id> mengenali kondisi tanpa mengandalkan warna
    When pratinjau kalender menampilkan "<kondisi>"
    Then pengguna memperoleh "<hasil>"
    And tidak ada agenda terpisah, persentase atau timeline tim

    Examples:
      | id   | kondisi           | hasil                                      |
      | 06-A | memuat            | penanda memuat yang dapat dibaca           |
      | 06-B | tanpa jadwal      | keterangan kosong tanpa entri palsu        |
      | 06-C | libur resmi       | label status dan detail tanggal terpilih   |
      | 06-D | akses ditolak     | pesan akses tanpa rincian jadwal sebelumnya|
      | 06-E | koneksi terputus  | pesan koneksi dan tindakan coba lagi       |
```

Simpan bukti visual browser dan Android uji. Periksa navigasi keyboard, fokus, label status dan pemilihan tanggal melalui sentuhan. Gunakan hanya navigasi bulan, sel tanggal, penanda status, detail pribadi dan keadaan tampilan terkait. Jangan membangun pustaka komponen umum, timeline atau planner.

### S0-07 · Smoke E2E terintegrasi

Sebagai penguji, saya ingin membuktikan bahwa perubahan data uji di PostgreSQL mencapai UI melalui API agar integrasi palsu tidak lolos saat review. Acuan [ADR-005](adr-005.md), [ADR-008](adr-008.md) dan [ADR-009](adr-009.md).

```gherkin
Feature: Satu jalur nyata dari browser ke PostgreSQL
  Background:
    Given lingkungan smoke terisolasi memiliki
      | lapisan    | kondisi                       |
      | browser    | mock jaringan dimatikan       |
      | API        | launcher uji                  |
      | PostgreSQL | basis data sementara terpisah |
    And fixture launcher uji membuat sesi web hanya di basis data sementara
    And browser memakai sesi itu melalui pemeriksaan sesi normal tanpa alur login

  Scenario Outline: <id> membedakan data nyata dari jawaban statis
    When penguji menyiapkan "<keadaan>" dan memuat ulang halaman
    Then hasil yang teramati adalah "<hasil>"

    Examples:
      | id   | keadaan                     | hasil                                     |
      | 07-A | nilai sintetis unik pertama | nilai pertama tampil melalui respons API  |
      | 07-B | nilai diganti di database   | nilai baru tampil tanpa membangun ulang UI|
      | 07-C | koneksi database gagal      | API 503 UNAVAILABLE, Gagal memuat tanpa data lama |

  Scenario: 07-D menolak fixture pada produksi
    Given build produksi terpisah tidak menyertakan feature Cargo "test-fixture" maupun kode fixture
    When launcher produksi dijalankan dengan variabel CALENDAR_TEST_FIXTURE terpasang
    Then launcher gagal start sebelum mengakses basis data
```

Jalankan 07-A lalu 07-B dalam demo yang sama dengan dua nilai berbeda. Setiap tes juga harus bisa menyiapkan prasyaratnya sendiri. Fixture hanya berlaku melalui konfigurasi khusus uji, tanpa bypass autentikasi produksi. Catat revisi, perintah reproduksi, bukti browser dan respons API tersaring. Jalur smoke tidak mengesahkan fitur kalender atau login Sprint 1.

## Bukti per kartu dan review silang

**Keputusan kesiapan 23 Desember 2026.** Sesuai [ADR-011](adr-011.md), Ketujuh kartu S0-01 hingga S0-07 siap review. Seluruh revisi integrasi tercakup dalam `147dc72`. [Run 5](https://github.com/lykim/leave-calendar/actions/runs/51177396640) lulus 31/31 dan menyediakan bukti E2E bersama dalam `reports/smoke`. Demo dan keputusan Done per kartu tetap menunggu Sprint Review. S0-01 menggunakan bukti pemulihan sesi yang terpisah dari CI.

Isi satu baris per kasus saat eksekusi. Gunakan [format sprint](sprint-template.md) untuk detail tambahan. Jika sebuah pengujian tidak dapat dilakukan, tulis sebab dan tahap yang terhambat.

| Kartu / AC | Revisi dasar → kandidat | Perubahan dan area terdampak | Tes / hasil aktual / artefak | Reviewer dan keputusan |
|---|---|---|---|---|
| S0-01 / 01-D | Lab `7442670` · kartu `b1db8d1` | Pemulihan koordinator | T1 memulihkan hasil dari kartu. Herdr mengonfirmasi restart, reflog lab tetap. | T2 · Lulus, siap review. |
| S0-02 / 02-A–D | `d9122e0` → `147dc72` | Kerangka dan batas modul | QA awal mencakup assembleDebug dan 82 pemeriksaan fixture. Run 5 meluluskan build backend, frontend dan arch-check. | QA-02 lulus. Siap review. |
| S0-03 / 03-A–D | `347e53c` → `147dc72` | OpenAPI 0.2.1 terintegrasi pada `74fbbfa` | Lint, diff, tipe, privasi dan tes kontrak lulus. Smoke mencakup respons 503. | QA-03 dan QA-07 lulus. Siap review. |
| S0-04 / 04-A–G | `bbe3c6a` → `147dc72` | Kalibrasi transaksi dan perbaikan duplikasi | QA-fix melaporkan 17 tes lulus dan nol klon. Run 5 meluluskan kalibrasi PostgreSQL serta pemeriksaan duplikasi. | QA-04 dan QA-fix lulus. Siap review. |
| S0-05 / 05-C | `6c2005d` → `147dc72` | Instrumentasi smoke dan identitas bukti | [Run 5](https://github.com/lykim/leave-calendar/actions/runs/51177396640) lulus 31/31, termasuk profil kedua biner | T2 meninjau perbaikan. T1 mengonfirmasi hasil CI. Siap review. |
| S0-06 / 06-A–E | `bbe3c6a` → `147dc72` | Kalender dan triase TypeScript | Smoke dan gate TypeScript lulus. Batas bukti Android pascarefactor tercatat pada F04. | QA-06, QA-07 dan QA-fix lulus. Siap review. |
| S0-07 / 07-A–D dan 07-S | `e8fd654` → `147dc72` | Jalur browser, API dan PostgreSQL | QA-fix melaporkan 39/39. Run 5 meluluskan smoke penerimaan dan pengumpulan profil kedua biner. | QA-07 dan QA-fix lulus. Siap review. |

| Temuan dan kartu | Dampak dan cara reproduksi | Penanggung jawab | Perbaikan dan commit | Bukti verifikasi ulang |
|---|---|---|---|---|
| — | — | — | — | — |

## Definition of Done dan Sprint Review

- [ ] Semua AC wajib untuk kartu yang dinyatakan Done lulus. Catat ID skenario, hasil gagal, dilewati atau belum terukur secara eksplisit. Pemeriksaan negatif harus membuktikan penolakan yang tepat.
- [ ] Build, lint, batas modul, kontrak dan tes yang berlaku lulus dari checkout bersih. Sediakan instruksi yang bisa dijalankan ulang oleh reviewer independen.
- [ ] Pada kandidat akhir sprint, laporkan coverage baris ≥ 95% per kelompok kode produksi dan CRAP ≤ 10 per fungsi tanpa pembulatan. Inventaris tanpa baris produksi dilaporkan tanpa persentase. Skeleton kosong tidak membuktikan kelulusan.
- [ ] Jalankan mutation testing dengan target nol survivor. Tuntaskan triase, perbaiki celah nyata, dokumentasikan mutant ekuivalen dan pisahkan timeout atau error. Tidak ada duplikasi baru yang belum ditangani.
- [ ] Bila gagal, pindahkan kartu ke Perbaikan dan uji ulang perubahan serta dampaknya sesuai ADR-011 sebelum review. Pastikan bukti berlaku bagi kandidat akhir.
- [ ] Tunjukkan satu smoke E2E nyata pada Sprint Review, laporan setiap kartu, batas pengukuran dan temuan terbuka. Bedakan hasil eksperimen Sprint 0 dari regresi bisnis yang belum tersedia.
- [ ] Catat keputusan per kartu, pekerjaan kembali ke backlog dan rekomendasi kesiapan Sprint 1. Sprint 0 tidak mencakup deployment produksi.

| Hasil review | Catatan |
|---|---|
| Revisi, build, alat, konfigurasi dan perangkat | `kandidat-s0-uji5` · `147dc72` · OpenAPI 0.2.1 · GitHub Actions |
| Coverage per kelompok, CRAP maksimum dan fungsi tak terukur | Rust 213/214, fixture Rust 81/82, TypeScript 153/153. CRAP maksimum terukur Rust 6 dan TypeScript 9. Batas atas dipakai untuk 4/44 fungsi Rust. |
| Mutation, duplikasi dan keputusan pemakaian Lunox | Gate lulus. Nol mutan terbuka. Triase TypeScript memakai 16 entri, 2 usang. Review QA-fix berlaku pada daftar dan sumber yang sama dengan kandidat. |
| Hasil E2E, artefak, durasi dan konsumsi sumber daya | Smoke CI lulus. Langkah instrumentasi 180,9 detik. Demo Sprint Review masih dijadwalkan. |
| Done / kembali ke backlog / keputusan PO | Belum ditinjau |
