# TD-03 · Work Rotation

## CONFIRMED · Dasar bisnis

- [XC-01](audit-lintas-konteks.md). Pembatalan sebelum libur mempertahankan siklus kerja dan kredit kerja yang dialokasikan untuk siklus itu.
Rujukan utama adalah [aturan rotasi](aturan.md), [persetujuan per periode](simulasi.md) dan [TD-IAM-11](identity-access.md).

- Q5, Q12–Q15, Q19, Q46. Default 9-3 berarti 63 hari kerja dan 21 hari libur. Super Admin dapat memilih 6-2 (42 dan 14 hari) serta mengganti pola siklus berjalan dengan catatan. Hitung hari kalender perusahaan termasuk akhir pekan, hari libur nasional, sakit dan izin.
- Q17–Q21, Q45, Q47–Q49. Pengajuan mandiri satu per satu, boleh untuk masa depan. Satu masa libur mengakhiri siklus meski hanya sebagian hak terpakai. Sisa dicatat. Tanggal kembali otomatis sehari setelah akhir libur dan dapat dikoreksi. Histori awal opsional.
- Q16, Q38–Q44. Pisahkan kredit dan defisit kerja dari kredit dan defisit libur. Super Admin menentukan penggunaan kredit. Staff tidak dapat melihat saldo. Q54 membebaskan Super Admin dari peringatan rotasi pada pengajuan pribadi.
- TD-IAM-11. Anggota aktif tetap dihitung walau akun belum diaktifkan. Q94 dan Q96 membedakan evaluasi ulang dari persetujuan ulang.

## PROPOSED · Konsensus desain Codex dan Claude t1

### Model dan batas tanggung jawab

| Komponen | Tanggung jawab |
|---|---|
| WorkCycle · Aggregate Root | Satu anggota, satu siklus aktual. Simpan CycleId, MemberId, tanggal mulai, referensi libur, tanggal kembali, riwayat pola dan versi settlement. |
| RotationPattern · Value Object | Pasangan target kerja dan hak libur dalam hari. Simpan versi pola yang dipakai, pelaku, waktu dan catatan setiap perubahan. |
| RotationForecast · Proyeksi | Perkiraan tanggal berdasarkan pola, alokasi sah dan tanggal acuan. Pisahkan hasil simulasi dari kejadian aktual. |
| EligibilityPolicy | Evaluasi kesiapan pada tanggal mulai libur yang diminta. Berikan selisih hari dan kebutuhan peninjauan. |
| CycleSettlement · Hasil perhitungan | Rekam fakta dan versi input, penggunaan alokasi, pengembalian, kredit baru dan defisit per jenis. |
| WorkCycleRepository | Muat siklus berdasarkan ID atau anggota dan tanggal, temukan siklus berikutnya, simpan dengan pemeriksaan versi. |

Leave Management memiliki jadwal resmi. Work Rotation menghitung kelayakan dan hasil siklus. Rotation Ledger mencatat transaksi dan menyediakan alokasi yang sudah diputuskan dalam satuan hari tujuan. Perhitungan ini tidak menentukan rasio konversi.

### Tanggal dan siklus

Gunakan tanggal lokal perusahaan. S adalah hari kerja pertama, L hari libur pertama, E hari libur terakhir, R hari kembali bekerja. Antarmuka menampilkan L sampai E secara inklusif. Secara default R = E + 1 hari.

- Hari kerja aktual W = L − S. Hari libur aktual D = R − L. S ≤ L < R. R sekaligus menjadi S siklus berikutnya. Maksimal satu siklus aktual berjalan per anggota.
- Target kerja dasar B dan hak libur dasar H berasal dari versi pola. A adalah alokasi pengurangan hari kerja yang disetujui untuk siklus ini (0 ≤ A ≤ B). K adalah alokasi tambahan libur (K ≥ 0). Saldo bebas tidak masuk rumus.
- Tanggal ideal mulai libur = S + (B − A) hari. Durasi rencana standar = H + K. Bila L telah diusulkan, evaluasi terhadap L, termasuk bila L masih jauh di masa depan. Tanggal ideal yang sudah lewat tetap menjadi acuan keterlambatan, tanpa membuat pengajuan mundur.
- Untuk beberapa siklus, gunakan tanggal kembali terproyeksi sebagai acuan berikutnya. Tandai asumsi. Jangan membuat siklus aktual, entri kredit atau perubahan jadwal resmi dari forecast.

### Perilaku dan kejadian

| Peristiwa bisnis | Tindakan |
|---|---|
| Awal kerja diketahui | Mulai Working. Jika awal belum diketahui, tampilkan “belum dapat dihitung”. Jangan gunakan tanggal aktivasi akun sebagai pengganti. |
| Pola berubah | Simpan revisi dan catatan Super Admin. Hitung kembali target dari S. Periksa Q94 sebelum mengubah pola tawaran atau jadwal yang telah disetujui. |
| Libur resmi dibatalkan sebelum mulai | Setelah persetujuan pembatalan, lanjutkan Working dari S yang sama. Evaluasi ulang forecast. Tidak ada settlement. |
| Libur mulai | Catat L dan masuk OnLeave. Persetujuan libur mendatang saja tidak mengakhiri Working. |
| Libur diperpendek | Gunakan R baru setelah persetujuan khusus. Jangan menyamakan permintaan perubahan dengan koreksi fakta historis. |
| Kembali bekerja | Selesaikan siklus di R, catat settlement dan mulai siklus berikutnya sekali. Jika S hilang, simpan fakta libur, tahan settlement pertama dan gunakan R untuk siklus baru. |
| Tanggal kembali dikoreksi | Simpan tanggal lama, tanggal baru, pelaku dan alasan. Periksa urutan tanggal sebelum melakukan koreksi berantai. |

Kandidat event meliputi WorkCycleStarted, RotationPatternChanged, LeaveStarted, CycleSettled dan ReturnToWorkCorrected. Gunakan CycleId dan nomor revisi sebagai kunci pemrosesan settlement agar pengiriman ulang tidak menggandakan transaksi. Pergantian siklus dan pencatatan hasil harus konsisten meski ada dua proses bersamaan.

### Rekonsiliasi tanpa menghitung kredit dua kali

Pakai hak libur dasar lebih dahulu. Alokasi kerja hanya menutup kekurangan terhadap target dasar. Pisahkan pemulihan alokasi lama dari kredit baru. Semua nilai dalam hari.

| Hasil | Kerja | Libur |
|---|---|---|
| Alokasi terpakai U | min(A, max(B − W, 0)) | min(K, max(D − H, 0)) |
| Alokasi dipulihkan | A − U kerja | K − U libur |
| Kredit baru | max(W − B, 0) | max(H − D, 0) |
| Defisit | max(B − W − A, 0) | max(D − H − K, 0) |

Catat kredit baru saat settlement. Jangan mengurangi kredit lain untuk menutup defisit secara otomatis. Pengajuan Super Admin tetap menjalani perhitungan siklus walaupun tanpa warning rotasi.

### Koreksi lintas siklus

Jika R berubah, sesuaikan S siklus berikutnya. Hitung kembali hasil aktual yang inputnya berubah dan proyeksi turunannya. Pertahankan fakta aktual lain. Bila urutan tanggal menjadi mustahil, hentikan penerapan dan minta pemeriksaan. Catat pembalikan hasil terdahulu dan hasil revisi satu kali. Pertahankan histori keputusan. Bila kredit sumber sudah dialokasikan melebihi hasil koreksi, tandai alokasi terkait untuk tinjauan Super Admin dan cegah penggunaan ulang selama peninjauan.

Contoh, karyawan mulai 1 Januari 2027 dan libur mulai 5 Maret. R dikoreksi dari 26 menjadi 27 Maret. Durasi libur berubah dari 21 menjadi 22 hari. Jika libur kedua tetap dimulai 28 Mei, kerja siklus kedua berubah dari 63 menjadi 62 hari. Tanpa alokasi, hasilnya defisit libur satu hari pada siklus pertama dan defisit kerja satu hari pada siklus kedua. Jangan geser tanggal 28 Mei secara otomatis.

Perbarui proyeksi dan risiko bila kelayakan berubah. Persetujuan yang sudah diberikan tetap berlaku selama tanggal, durasi dan pola yang ditawarkan tetap sama. Bila salah satunya akan diubah, minta persetujuan ulang hanya untuk periode terkait.

### Skenario penerimaan

Semua baris dimulai 1 Januari 2027 tanpa alokasi. Tanggal kembali adalah hari kerja pertama siklus berikutnya.

| Pola | Mulai libur | Kembali | W / D | Hasil |
|---|---|---|---|---|
| 9-3 | 5 Mar | 26 Mar | 63 / 21 | Seimbang |
| 6-2 | 12 Feb | 26 Feb | 42 / 14 | Seimbang |
| 9-3 menjadi 6-2 sebelum libur | 19 Feb | 5 Mar | 49 / 14 | Kredit kerja 7 saat kembali |
| 9-3, libur lebih awal disetujui | 26 Feb | 19 Mar | 56 / 21 | Defisit kerja 7 |
| 9-3, libur sebagian | 5 Mar | 19 Mar | 63 / 14 | Kredit libur 7 |
| 9-3, kembali terlambat | 5 Mar | 27 Mar | 63 / 22 | Defisit libur 1 |

Uji tambahan untuk pola 9-3 dengan alokasi tujuh hari pada sisi yang diuji.

| Fakta | Alokasi terpakai | Dipulihkan | Hasil tambahan |
|---|---|---|---|
| Libur 25 hari | 4 | 3 | Tidak ada |
| Libur 14 hari | 0 | 7 | Kredit libur baru 7 |
| Kerja 60 hari | 3 | 4 | Tidak ada |
| Kerja 55 hari | 7 | 0 | Defisit kerja 1 |

## CONFIRMED · Keputusan pemilik tentang rotasi

| ID | Aturan bisnis |
|---|---|
| TD-ROT-01 | Pola baru berlaku penuh sejak hari pertama siklus yang dipilih, tanpa prorata. Siklus lain tetap menggunakan pola 9-3 kecuali ditentukan tersendiri. |
| TD-ROT-02 | Libur dini yang disetujui tetap memakai hak penuh pola. Catat defisit kerja secara terpisah. |
| TD-ROT-03 | Gunakan hak dasar terlebih dahulu. Kembalikan sisa alokasi ke saldo kredit asal dan catat terpisah dari kredit baru. |
| TD-ROT-04 | Jika tanggal mulai kerja tidak diketahui, tunda perhitungan saldo siklus pertama sampai histori dilengkapi. Mulai siklus berikutnya pada tanggal kembali bekerja. |
| TD-ROT-05 | Koreksi hasil secara berversi. Bila saldo tidak lagi cukup untuk alokasi yang sudah diputuskan, tahan alokasi terdampak untuk ditinjau Super Admin. |

## CONFIRMED · Kewenangan atas kredit pribadi

Aturan peninjauan transaksi pribadi Super Admin dan pengecualian untuk Super Admin tunggal mengikuti [TD-LED-06 dan TD-LED-07](rotation-ledger.md).
