# TD-05 · Leave Management

## CONFIRMED · Keputusan sebelumnya

- [XC-02](audit-lintas-konteks.md). Saat Admin mengubah syarat, pertahankan slot Pending, pengusul awal dan hak tariknya. Catat Admin sebagai pengubah. Penolakan Staff atas perubahan menutup revisi sebagai NeedsRevision dan melepas slot.
- [Aturan perusahaan](aturan.md) Q1–Q4, Q8–Q9, Q21, Q24–Q27, Q49–Q54 dan Q60. Pengajuan mandiri satu per satu, boleh hari ini atau mendatang, alasan opsional. Staff melalui satu Admin tim lalu satu Super Admin. Super Admin dapat melewati tahap Admin. Admin mengajukan libur sendiri ke Super Admin. Pengajuan pribadi Super Admin otomatis disetujui tanpa peringatan rotasi.
- Q37 dan Q50–Q51. Untuk pengajuan baru oleh Admin atas nama Staff, tahap Admin selesai otomatis. Staff mendapat pemberitahuan dan keputusan final tetap pada Super Admin.
- Q7 dan Q33–Q36. Pembatalan resmi memerlukan persetujuan ulang. Pembatalan atau pemendekan saat libur berjalan memerlukan persetujuan khusus. Pertukaran terbatas pada satu tim dan durasi sama.
- [Simulasi](simulasi.md) Q68–Q70, Q82–Q89 dan Q92–Q94. Tawaran independen berlaku per peserta per periode setelah diterima. Penolakan tidak menghambat peserta lain. Perubahan tanggal, durasi atau pola memerlukan persetujuan ulang pemilik. Super Admin dapat memulai amendemen. Amendemen individual Staff melalui Admin lalu Super Admin. Perubahan kolektif yang melibatkan Admin mengikuti pengecualian [TD-APR-05](approval-workflow.md).
- [Work Rotation](work-rotation.md) menentukan kelayakan dan realisasi. [Rotation Ledger](rotation-ledger.md) TD-LED-03 menangani pelepasan cadangan terkait bila pembatalan berlaku sebelum mulai, kecuali kredit yang ditahan.

## PROPOSED · Konsensus desain Codex dan Claude t1

### Model dan batas tanggung jawab

| Aggregate Root | Data dan perilaku utama |
|---|---|
| LeaveRequest | RequestId, pemilik, pengusul, asal, tanggal, pola, alasan opsional, versi dan referensi approval. Ajukan, tarik, minta revisi, tolak, kedaluwarsakan atau sahkan. |
| LeaveSchedule | ScheduleId, pemilik, tanggal, pola, referensi sumber dan versi. Terbitkan, revisi atau batalkan dengan mempertahankan histori. Kalender resmi membaca model ini. |
| ScheduleChangeSet | ChangeSetId, tujuan perubahan, versi, daftar jadwal asal beserta versi, usulan per peserta, bukti persetujuan dan referensi approval. Negosiasikan, revisi dan terapkan perubahan terkait bersama. |

LeavePeriod memakai tanggal lokal perusahaan, inklusif pada kedua ujung. Satu hari valid. Tanggal akhir sebelum awal tidak valid. Identitas pengusul dan pemilik dipisahkan untuk audit. Approval Workflow menyimpan tahap dan keputusan manajemen. Rotation Planning memiliki draft, tawaran dan respons simulasi. Leave Management mengendalikan penerbitan jadwal resmi untuk seluruh jalur.

### Jalur masuk

| Asal | Sebelum terbit | Ketika berhasil |
|---|---|---|
| Mandiri | Periksa tanggal, kewenangan, pengajuan tertunda, benturan dan risiko. Jalankan tahapan sesuai role. | Terbitkan satu jadwal dan tutup pengajuan dalam satu transaksi. |
| Admin atas nama Staff | Periksa tim, catat pengusul, beri tahu Staff dan tunggu keputusan Super Admin. | Gunakan pemeriksaan penerbitan yang sama. Jalur ini tidak boleh menimpa jadwal resmi. |
| Tawaran simulasi | Gunakan versi tawaran dan persetujuan yang berlaku sesuai Q82–Q85. Jangan mengulangi approval rencana yang telah sah. | Terbitkan periode independen segera setelah penerimaan. Bila menyentuh jadwal resmi gunakan perubahan berversi. |

### Siklus permohonan dan perubahan

- Pengajuan baru berstatus Pending selama persetujuan belum final. Hasil akhirnya Approved, Rejected, Withdrawn atau Expired. NeedsRevision menyimpan riwayat dan melepas slot. Pengiriman ulang memeriksa slot dan syarat terbaru.
- Penarikan Pending tidak membatalkan jadwal resmi. Penolakan atau penarikan perubahan mempertahankan jadwal asal. Pembatalan resmi menandai jadwal Cancelled tanpa menghapus riwayat.
- L adalah tanggal pertama libur dan E tanggal terakhir. Untuk pengajuan baru, periksa tanggal saat keputusan final, termasuk ketika proses kedaluwarsa terjadwal terlambat berjalan. Untuk jadwal yang sudah resmi, mulai L gunakan jalur libur berjalan.
- Sebelum L, pemohon dapat mengusulkan pembatalan atau amendemen. Jika masih tertunda saat L tiba, jangan hapus hari yang sudah berjalan. Tinjau melalui jalur khusus dengan permohonan baru. Setelah E, selisih tanggal kembali aktual dicatat sebagai koreksi di Work Rotation.
- Untuk pertukaran, tawarkan masing-masing pemilik hanya periode penggantinya. Jangan kirim jadwal lengkap atau identitas rekan melalui detail, pencarian maupun notifikasi. Satu penolakan menghentikan penerapan kelompok terkait. Jadwal lain yang independen tetap berjalan.
- Kaitkan persetujuan dengan versi dan syarat peserta. Saat revisi, simpan referensi bukti lama bagi peserta yang syaratnya tetap, beri tahu mereka, minta ulang untuk pihak yang berubah dan tinjau ulang persetujuan manajemen.

### Konsistensi dan integrasi

1. Urutkan MemberId pihak terkait dan serialkan penerbitan untuk setiap anggota dalam urutan itu. Tidak perlu menyimpan koleksi jadwal kedua. Periksa ulang versi jadwal asal, kewenangan, tanggal, tim, persetujuan, risiko dan konflik saat penerapan.
2. Evaluasi keadaan akhir yang diusulkan. Keluarkan hanya versi lama yang sedang diganti dari pemeriksaan benturan. Dua periode beririsan jika awal masing-masing tidak melewati akhir periode lainnya. Jangan menghitung periode lama dan penggantinya sebagai dua orang.
3. Simpan semua revisi dalam kelompok yang bergantung satu sama lain atau jangan simpan satu pun. Jika versi berubah, hentikan penerapan dan minta peninjauan ulang. Gunakan ID sumber dan versi untuk mencegah jadwal ganda saat perangkat mengulang permintaan.
4. Setelah berhasil, publikasikan LeaveScheduleIssued, LeaveScheduleRevised atau LeaveScheduleCancelled. Perbarui kalender, kapasitas dan proyeksi serta kirim notifikasi sesuai lingkup. Pada pembatalan sebelum L, lepaskan cadangan terkait sekali saja tanpa settlement. Jangan gunakan satu alokasi untuk dua siklus.
5. Kontrak yang diusulkan mencakup LeaveRequestRepository, LeaveScheduleRepository dan ChangeSetRepository. Gunakan kontrak Organization untuk akses efektif, Approval untuk bukti keputusan, Availability untuk dampak, Rotation untuk proyeksi dan Ledger untuk cadangan.

### Contoh uji penerimaan

| Kasus | Hasil yang diharapkan |
|---|---|
| Pengajuan satu hari pada 5 Maret | Dapat disahkan pada 5 Maret. Mulai 6 Maret pengajuan yang belum diputus kedaluwarsa. |
| Tawaran 5–19 Maret dan permohonan 19–25 Maret milik orang yang sama diterapkan serentak | Tanggal 19 beririsan. Hanya satu jadwal resmi. Jalur lain meminta revisi dan memberi tahu pemilik. |
| Libur resmi 5–19 Maret, pengajuan baru 1–7 April | Mulai kerja 20 Maret, proyeksi 12 hari kerja. Evaluasi kelayakan tanpa menolak karena benturan. Belum ada defisit aktual sebelum settlement. |
| Pembatalan dan pertukaran menyasar versi jadwal yang sama | Hanya satu perubahan aktif. Perintah kedaluwarsa tidak boleh menimpa revisi terbaru. |
| Dua Staff berbeda tim efektif sebelum pertukaran | Kedua jadwal tetap berlaku dan usulan dikembalikan untuk revisi. |
| Revisi grup hanya mengubah tanggal A | A perlu menyetujui ulang. Bukti B dipertahankan jika tanggal, durasi dan pola B tetap. |
| Approval final dan penarikan terjadi serentak | Jika penarikan lebih dahulu, approval tidak membuat jadwal. Jika terbit lebih dahulu, gunakan pembatalan resmi. |
| Pemilik mengajukan sendiri amendemen 1–7 April | Pengajuan tersebut sudah menyatakan persetujuan untuk syarat yang sama. Jika Admin mengganti tanggal menjadi 2–8 April, minta persetujuan ulang pemilik. |
| Libur resmi berakhir 21 Maret dan perpanjangan diajukan hari itu | Super Admin masih dapat menyetujui pada 21 Maret. Mulai 22 Maret, perpanjangan tidak dapat disahkan melalui jalur tersebut. |

## CONFIRMED · Keputusan pemilik

| ID | Aturan bisnis |
|---|---|
| TD-LVE-01 | Maksimal satu pengajuan baru Pending per pemilik lintas siklus, termasuk buatan Admin. Draft dan tawaran simulasi tidak memakai slot. Maksimal satu perubahan aktif per jadwal resmi. |
| TD-LVE-02 | Larang irisan jadwal resmi milik orang yang sama, termasuk Super Admin. Jika dua jalur bersaing, yang terbit dahulu berlaku. Jalur lain perlu revisi dan pemberitahuan. |
| TD-LVE-03 | Pengajuan baru masih dapat disahkan sepanjang tanggal mulai. Kedaluwarsa mulai hari berikutnya menurut zona waktu perusahaan. |
| TD-LVE-04 | Pengusul dapat menarik Pending sampai keputusan final termasuk sesudah tahap Admin. Untuk pengajuan atas nama Staff, Admin pengusul yang masih berwenang dapat menariknya. Staff dapat meminta peninjauan. |
| TD-LVE-05 | Periksa kesamaan tim saat penerapan pertukaran dan sepanjang kedua periode yang ditukar. Jika gagal, kembalikan untuk revisi tanpa mengubah jadwal resmi. |
| TD-LVE-06 | Permintaan eksplisit pemilik atas syarat yang persis sama berlaku sebagai persetujuannya. Perubahan oleh pihak lain tetap memerlukan konfirmasi pemilik. |
| TD-LVE-07 | Mulai hari pertama libur resmi, perubahan pra-libur yang belum selesai perlu pengajuan khusus baru. Pemendekan, penghentian dan perpanjangan memerlukan persetujuan khusus Super Admin. Perpanjangan harus diajukan dan diputuskan paling lambat pada hari terakhir libur. |
