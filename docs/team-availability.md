# TD-07 · Team Availability

## CONFIRMED · Dasar bisnis

- [XC-03](audit-lintas-konteks.md). Tawaran aktif masuk risiko Pending dan menggantikan forecast siklus yang terpetakan. Hitung anggota sekali per hari meski juga mengajukan sendiri. Simpan jenis sumber dalam tinjauan terbatas dan hitung ulang saat tawaran gugur.
- [Q6, Q28–Q32, Q53, Q56–Q58, Q79–Q81 dan Q97](aturan.md). Libur bersamaan diperbolehkan. Peringatkan bila persentase libur melebihi ambang (default 50%). Evaluasi Approved, Pending, Forecast, libur berdekatan dan minimum Skill. Super Admin mengatur kebijakan global dan per tim serta dapat menyetujui pengecualian Skill.
- Gunakan Admin dan Staff aktif serta Super Admin dengan penugasan operasional khusus yang berlaku. [TD-IAM-11](identity-access.md) tetap menghitung anggota aktif yang belum mengaktifkan akun. Q53 mengizinkan persentase tim penuh bagi Admin. Akses detail jadwal tetap dibatasi.
- Mark as Safe wajib disertai catatan. Super Admin meninjau ulang penilaian aman oleh Admin. [TD-APR-03](approval-workflow.md) mewajibkan peninjauan risiko baru tanpa membatalkan persetujuan peserta hanya karena risiko berubah. Penilaian aman tidak mengesahkan libur.

## PROPOSED · Konsensus Codex dan Claude t1

### Model dan batas tanggung jawab

| Model | Perilaku |
|---|---|
| AvailabilityPolicy · Aggregate Root | Menetapkan versi, lingkup, masa berlaku, ambang, jarak dan minimum tiap Skill. Gunakan nilai tim bila diatur, selebihnya warisi nilai global. Hindari versi aktif yang bertentangan. |
| OperationalWarning · Aggregate Root | Menjaga identitas kasus, fakta risiko, status dan histori review. Buka, tinjau, tandai aman, buka ulang atau selesaikan. |
| RiskReview · Entity | Simpan pelaku, kewenangan, waktu, keputusan, catatan dan versi fakta yang diperiksa. |
| DailyAvailability · Value Object | Tim, tanggal, jumlah anggota, jumlah libur per lapisan, sisa personel, cakupan Skill dan kelengkapan data. |
| AvailabilityEvaluator · Domain Service | Hitung per hari, bandingkan keadaan sebelum dan sesudah, serta temukan peringatan tanpa mengubah jadwal, keanggotaan atau saldo. |

Organization memasok anggota dan Skill efektif. Leave Management memasok jadwal dan perubahan yang belum selesai. Work Rotation memasok proyeksi. Rotation Planning dapat meminta simulasi terisolasi. Approval Workflow menggunakan hasil evaluasi bertanggal dan berversi. Simpan kebijakan dan peringatan melalui kontrak repository masing-masing. Ringkasan harian dapat dihitung ulang.

### Cara menghitung satu hari

Gunakan tanggal perusahaan dan himpunan MemberId unik yang aktif di tim pada tanggal tersebut. Hari transfer menjadi tanggungan tim baru. Penugasan approval sementara tidak menambah personel. Angka tersedia menyatakan anggota yang tidak tercatat libur dalam skenario tersebut, bukan bukti kehadiran fisik.

| Lapisan | Makna |
|---|---|
| Resmi | Jadwal sah pada tanggal itu. Pengajuan pembatalan belum mengurangi jumlah. |
| Risiko Pending | Mulai dari resmi. Pertimbangkan tambahan risiko dari pengajuan dan amendemen yang dapat disetujui secara independen. |
| Proyeksi | Tambahkan forecast untuk siklus tanpa rencana konkret. Tandai data yang belum dapat dihitung. |

Tampilkan ketiganya terpisah. Jangan menjumlahkan hasil tiga lapisan. Untuk simulasi atau keputusan tertentu, hitung juga keadaan akhir tepat jika kandidat diterapkan. Ganti versi lama hanya dalam skenario itu. Jangan menghitung kandidat lagi sebagai Pending di skenario yang sama.

1. Untuk tiap perubahan yang harus diterapkan bersama, hitung selisih jumlah orang libur antara seluruh keadaan baru dan seluruh keadaan lama pada hari tersebut. Tambahkan hanya selisih positif ke risiko Pending. Lakukan terpisah untuk total dan setiap Skill. Satu pertukaran dapat mengubah cakupan Skill tanpa mengubah jumlah orang.
2. Penjumlahan selisih berlaku untuk kelompok dengan anggota terpisah. Bila usulan berbagi orang atau saling mengecualikan, gabungkan dependensinya dan ambil jumlah unik terbesar dari kombinasi yang dapat berlaku bersama pada hari itu. Jangan menghitung satu orang dua kali. Skenario terburuk untuk dua Skill bisa berbeda. Jangan menjumlahkannya sebagai satu kejadian.
3. Tetapkan forecast per siklus sebelum menghitung tanggal. Pengajuan konkret menggantikan seluruh forecast siklus terkait. Jika ditarik, kedaluwarsa atau ditolak, hitung ulang forecast. Siklus mendatang hanya urutan dalam versi proyeksi. Petakan ulang saat tanggal, pola atau alokasi berubah. Jangan membuat siklus aktual dari proyeksi. Jika acuan hilang atau pemetaan ambigu, tampilkan ketidakpastian secara terpisah.
4. Bandingkan 100 × jumlah libur dengan ambang persen × jumlah anggota tanpa pembulatan. Jika tidak ada anggota, tampilkan “Tidak ada personel” dan rasio tidak tersedia. Minimum Skill yang positif tetap dapat gagal. Untuk tim beranggota, sisa personel per Skill = pemegang Skill aktif dikurangi pemegang Skill yang libur. Peringatkan bila sisa di bawah minimum. Skill kosong tidak memenuhi minimum.
5. Untuk dua anggota berbeda dengan periode tidak bertumpuk, jarak = tanggal mulai kedua − tanggal akhir pertama − 1 hari. Beri informasi jika 0 ≤ jarak ≤ batas. Gunakan keanggotaan efektif pada kedua sisi jeda. Jangan mengubah pembilang libur bersamaan. Jarak antarperiode orang yang sama dievaluasi oleh Work Rotation.

### Peninjauan dan konsistensi

- Gunakan ID kasus stabil per tim, aturan, lingkup dan episode risiko. Kelompokkan hari berurutan untuk tampilan. Perubahan panjang rentang tidak boleh menghapus histori atau mewariskan persetujuan ke hari tambahan.
- Open → ReviewedByAdmin → ConfirmedSafe. Super Admin dapat meninjau langsung. Bila tidak setuju, kembalikan ke Open dengan catatan. Jika risiko hilang, tandai Resolved. Bila fakta berubah sementara risiko masih ada, buka ulang bagian terdampak dan pertahankan histori sebelumnya. Catatan administratif saja tidak membatalkan review.
- Fakta relevan mencakup tanggal, anggota efektif dan absen, sumber kepastian, jumlah, Skill tersedia, minimum dan ambang yang berlaku. Kirim ulang notifikasi hanya untuk risiko baru, memburuk atau tindakan baru yang dibutuhkan. Gabungkan notifikasi untuk revisi fakta yang sama.
- Tampilkan persentase tim sesuai Q53. Saring detail sesuai penonton, termasuk catatan dan notifikasi. Bila rincian Skill dapat mengungkap jadwal terlarang, tampilkan peringatan terbatas tanpa identitas, tanggal pribadi atau rincian kelompok yang sensitif. Super Admin tetap tidak boleh melihat jadwal sesamanya.
- Saat submit, hasil bersifat sementara. Saat keputusan final, periksa versi data tim, kebijakan, proyeksi dan usulan terkait dalam transaksi penerapan. Perubahan bersamaan memerlukan evaluasi ulang sebelum komit. Jangan meluluskan keputusan dengan review yang telah basi. Cache hanya untuk tampilan. Peringatan sendiri tidak otomatis menolak pengajuan.
- Kandidat event meliputi WarningOpened, RiskReviewRecorded, WarningReopened dan WarningResolved. Evaluasi ulang hari yang terdampak serta hari sekitar sesuai jendela kedekatan. Transfer memengaruhi kedua tim.

### Uji penerimaan

| Kasus | Hasil yang diharapkan |
|---|---|
| 5/10 resmi, A meminta pembatalan, B mengajukan libur pada hari itu | Resmi 50%, risiko Pending 60%, jika kedua permintaan diterapkan 50%. |
| Dua permohonan baru serentak ketika 4/10 resmi | Masing-masing sendiri 50%. Setelah kedua permohonan terdaftar risiko 60%. Keputusan final membaca kondisi terbaru. |
| Forecast 1–21 Maret dan permohonan 5–19 Maret untuk siklus yang sama | Tidak ada proyeksi ganda pada 1–4 dan 20–21. Hitung ulang jika pengajuan ditarik. |
| Amendemen resmi 5–19 menjadi 7–21 Maret | Risiko harian dapat mencakup 5–21 hingga keputusan final. Tidak ada satu jadwal resmi sepanjang 17 hari. |
| Tukar dua orang berdurasi sama, hanya satu menguasai Electrical | Jumlah libur harian tetap. Uji kekurangan Electrical pada hari pemegangnya menjadi libur. |
| Satu dari dua anggota libur dengan ambang 50% | Tidak ada warning persentase. Minimum Skill tetap diperiksa. |
| Libur A berakhir 10 April dan B mulai 11, 14 atau 15 April | Jeda masing-masing 0, 3 atau 4 hari. Dengan batas default 3 hari, hanya 11 dan 14 April tergolong berdekatan. |
| Angka turun dari 60% menjadi 55% dengan ambang 50%, atau anggota pengganti berganti pada angka tetap | Risiko masih ada dan fakta berubah. Tinjau ulang. Jika turun ke 50%, selesaikan peringatan persentase saja. |

## CONFIRMED · Keputusan pemilik

| ID | Aturan bisnis |
|---|---|
| TD-AVL-01 | Gunakan persentase sebelum pembulatan untuk semua ukuran tim tanpa pengecualian tim kecil. Tampilkan kondisi khusus jika tim kosong. |
| TD-AVL-02 | Pisahkan angka resmi, risiko Pending dan proyeksi. Gunakan hitungan konservatif harian untuk warning serta dampak tepat secara terpisah untuk kandidat. |
| TD-AVL-03 | Ganti forecast satu siklus dengan rencana konkret. Hitung ulang jika rencana gugur. Tandai proyeksi tidak lengkap bila awal kerja atau pemetaan belum diketahui. |
| TD-AVL-04 | Dua periode libur anggota berbeda tergolong berdekatan jika dipisahkan 0 sampai 3 hari kosong secara default. Super Admin dapat mengubah batas ini. Tampilkan informasi kedekatan secara terpisah dari persentase libur bersamaan. |
| TD-AVL-05 | Terapkan konfigurasi tim per parameter dengan nilai global sebagai cadangan. Hanya periksa minimum Skill yang dikonfigurasi. |
| TD-AVL-06 | Batasi detail Skill sesuai hak penonton bila mengungkap jadwal tersembunyi. Persentase total tetap terlihat bagi Admin. |
| TD-AVL-07 | Tinjau ulang setiap perubahan fakta risiko yang masih aktif. Batasi notifikasi pada kasus baru, memburuk atau membutuhkan tindakan. |
