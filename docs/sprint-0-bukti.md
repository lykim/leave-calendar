# Sprint Review 0 · Bukti demo dan batas hasil

**Usulan T2 untuk PO · Kamis, 24 Desember 2026.** PO memutuskan pada 23 Desember untuk memajukan review dari 4 Januari. Tanggal baru menunggu konfirmasi. Ketujuh kartu tetap **Siap review**. Keputusan Done per kartu dicatat saat review di [Sprint 0](sprint-0.md).

**Tujuan demo.** Tunjukkan bahwa kalender menampilkan perubahan data sintetis dari PostgreSQL, menghapus tampilan lama saat layanan gagal dan pulih tanpa login ulang. Sprint ini membuktikan fondasi teknis. Alur undangan, login nyata, persetujuan libur dan rilis produksi berada di luar lingkup.

## Bukti utama yang dibuka sebelum demo

- [Kandidat `kandidat-s0-uji5`](https://github.com/lykim/leave-calendar/tree/147dc7291e6780d361b7bf105fa89b1691a40c6b) memakai OpenAPI 0.2.1. Cocokkan `git rev-parse HEAD` di checkout demo dengan `147dc7291e6780d361b7bf105fa89b1691a40c6b`. Gunakan checkout terpisah agar dokumentasi terbaru di main tetap tersedia.
- Buka [GitHub Actions run 5 · 31/31 lulus](https://github.com/lykim/leave-calendar/actions/runs/51177396640). Unduh artefak `bukti-147dc7291e6780d361b7bf105fa89b1691a40c6b` dari bagian Artifacts. Mulai dari `ringkasan-kandidat.json`. Nama berkas di bawah relatif terhadap isi arsip. T1 melaporkan revisi cocok dan `pohonKotor: false`.
- Siapkan Docker dan dependensi dengan `npm ci` di direktori `e2e`. Saat review jalankan `npm run smoke` dari direktori itu pada kandidat. Tunjukkan hasil aktual, kode keluar dan bukti baru di `calibration/s0-07/bukti/`. Jika gagal, simpan hasil pertama dan catat kasusnya. Rekaman lama hanya membantu diagnosis. Tampilkan data sintetis dan respons yang sudah disaring.

## Panduan bukti per kartu

Laporan HASIL mencatat pengujian pada revisi masing-masing. Untuk klaim tentang kandidat gunakan bukti run 5 dan demo langsung. Bukti pemulihan sesi S0-01 berasal dari operasi Herdr di luar CI.

| Kartu | Yang ditunjukkan | Bukti yang dibuka |
|---|---|---|
| S0-01 · Pemulihan | T1 memulihkan versi kontrak historis 0.2.0 pada `7442670` dari kartu setelah restart. Tunjukkan urutan t4 → t7 dan keputusan manual PO. | [Checkpoint 01-A–D](sprint-0.md#checkpoint-gelombang-1--22-desember-2026) dan [catatan verifikasi 01-D](https://github.com/lykim/leave-calendar/commit/90c1293). |
| S0-02 · Batas modul | Bandingkan build sah dengan contoh handler HTTP yang mencoba mengakses repository dan ditolak. | [HASIL · fixture 02-E dan pemeriksaan arsitektur](../calibration/s0-02/HASIL.md), log build dan `arch-check backend` run 5. |
| S0-03 · Kontrak | Tunjukkan rentang lintas bulan, daftar kosong, penolakan tanpa `endDate` dan penolakan field `saldo`. Kaitkan 503 dengan demo 07-C. | [HASIL kontrak](../calibration/s0-03/HASIL.md), [OpenAPI kandidat](https://github.com/lykim/leave-calendar/blob/147dc72/contracts/openapi.json), log tes kontrak run 5. |
| S0-04 · Transaksi | Tunjukkan koneksi kedua menunggu, lalu membaca ulang jumlah anggota libur. Bandingkan commit berhasil dengan rollback tanpa sisa data atau pesan. | [HASIL PostgreSQL](../calibration/s0-04/HASIL.md), `db-kalibrasi.log` untuk 17 tes, termasuk regresi F01. |
| S0-05 · Pemeriksaan kualitas | Bandingkan [run 2 yang menolak kandidat](https://github.com/lykim/leave-calendar/actions/runs/51056440205), [run 4 yang gagal saat instrumentasi](https://github.com/lykim/leave-calendar/actions/runs/51170437575) dan run 5. Bedakan kegagalan kode dari kegagalan alat. | [HASIL kalibrasi](../calibration/s0-05/HASIL.md), `rust.json`, `rust-fixture.json`, `typescript.json`, laporan mutasi, `duplikasi.json` dan `profil-smoke/`. |
| S0-06 · Kalender pribadi | Tunjukkan pilihan tanggal, navigasi keyboard, fokus dan penanda libur tanpa bergantung pada warna. Bedakan tampilan kosong, akses ditolak, offline dan server gagal. | [HASIL UI](../calibration/s0-06/HASIL.md), [refactor DateGrid](../calibration/s0-06/HASIL-CRAP.md), [triase](../calibration/s0-06/HASIL-MUTAN.md), [bukti TalkBack](../calibration/s0-06/android/talkback-langkah.png). |
| S0-07 · E2E | Perlihatkan nilai pertama, ubah melalui SQL, muat ulang tanpa build ulang. Saat DB berhenti, 503 menghilangkan data lama. Pulihkan DB dan coba lagi dengan sesi yang sama. Tunjukkan penolakan fixture oleh API produksi. | [Cara menjalankan dan hasil awal](../calibration/s0-07/HASIL.md), [hasil perbaikan Rust](../calibration/s0-07/HASIL-GATE.md), `smoke/ringkasan.json`, `smoke/respons.json`, `smoke/video/07-ab-demo.webm` dan `smoke/07d.txt` pada run 5. |

## Batas yang perlu disampaikan kepada PO

| Area | Yang masih terbatas dan dampaknya |
|---|---|
| Pemulihan Herdr | Mode otomatis t4 menulis tanpa prompt. t7 memakai mode default dan PO menyetujui sendiri. Git tidak membuktikan tidak adanya pembacaan ulang. Keterangan itu berasal dari T1. Kuota per tugas tidak tersedia. Worktree lab sudah dihapus. |
| Arsitektur dan npm | Pemeriksaan teks `arch-check` tidak melihat path yang dibentuk makro. Audit awal melaporkan 5 temuan high melalui `plist` dari Capacitor CLI serta 7 high dan 2 moderate melalui Prism. Keduanya alat pengembangan. Audit `contracts` tanpa dev-dependency saat itu mencatat nol. Angka historis ini perlu diperiksa ulang sebelum rilis. |
| Kontrak dan sesi | Mock menerima cookie dan Bearer bersamaan. Uji penolakannya pada server nyata di Sprint 1. Sesi demo berasal dari fixture di DB sementara. Belum ada bukti alur login pengguna. |
| ACV-05 produksi | 17 tes memakai flow tiruan. Buktikan atomisitas di `core/flows` produksi dan bawa regresi F01 agar transaksi batal tidak dilaporkan sukses. 04-G mensimulasikan hilangnya konfirmasi, belum memutus koneksi fisik. |
| P4 dan P5 | P4 masih parsial. Tes gate belum mendeteksi pemaksaan status di `measure.mjs` atau `pipeline.mjs`. Perubahan keduanya perlu review independen. P5 disetujui PO. Empat dari 44 fungsi Rust memakai batas atas, skor aktualnya `null`. [Metode ADR-009-E/F](adr-009.md). |
| Mutasi dan duplikasi | Rust 62 dari 72 tertangkap, 10 gagal kompilasi. TypeScript 486 dari 502 tertangkap, 9 setara dan 7 timeout-loop. Nol temuan mutasi terbuka. Dua dari [18 entri triase](../ci/triase-mutasi.json) usang pada run 5 tetap disimpan tanpa kredit karena hasil bergantung urutan tes. Uji kedua urutan di Sprint 1. Duplikasi lulus. |
| Android dan aksesibilitas | Bukti WebView memakai emulator dan dev server. [APK dengan aset terbundel](../calibration/s0-06/android/apk-asli.png) belum memuat data sampai transport native Bearer tersedia. TalkBack hanya diuji sebagian. Android dan TalkBack belum diuji ulang setelah refactor. Perangkat fisik dan tablet belum diuji. |
| Operasional | Belum ada uji kapasitas VPS atau deploy produksi. Sprint 1 masih perlu batas waktu pernyataan SQL, pemeriksaan variabel fixture pada worker dan koreksi kode keluar build produksi. |

**Angka yang perlu dibedakan saat demo.** Coverage Rust produksi 213/214, Rust fixture 81/82 dan TypeScript 153/153. CRAP maksimum terukur Rust 6 dan TypeScript 9. Waktu 180,9 detik hanya untuk langkah instrumentasi smoke. [Rekap kandidat dan keputusan per kartu](sprint-0.md#definition-of-done-dan-sprint-review) menjadi tempat mencatat hasil demo serta keputusan PO.
