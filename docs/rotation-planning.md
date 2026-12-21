# TD-08 · Rotation Planning

## CONFIRMED · Batas bisnis

- [XC-05](audit-lintas-konteks.md). Jika tawaran sudah diterima tetapi benturan atau tinjauan usang menghalangi penerapan hingga hari mulai lewat, simpan bukti penerimaan dan minta revisi. Jangan terbitkan jadwal berlaku surut. Tanggal baru perlu persetujuan baru. Pertahankan periode lain. Peringatan saja tidak menahan penerapan.
- [Q61–Q81 dan Q90–Q95](simulasi.md). Admin merencanakan Staff satu tim dan diri sendiri. Admin tim dapat melanjutkan draft bersama tanpa melihat atau mengubah jadwal sesama Admin. Super Admin dapat merencanakan lintas tim. Satu anggota hanya boleh ada dalam satu draft aktif, termasuk lintas tahun. Publikasi, pembatalan draft atau pengeluaran anggota melepaskan reservasinya. Pengajuan mandiri tetap diizinkan.
- Rencana mendukung satu tahun dan beberapa siklus. Pertahankan kunci manual saat hitung ulang. Kombinasi 9-3 dan 6-2 hanya dicoba jika planner mengaktifkan pilihan itu. Super Admin memutuskan pola khusus. Pergeseran tanggal ideal memiliki batas konfigurasi dan peringatan.
- [Q68–Q70, Q82–Q89](simulasi.md). Keputusan peserta per periode. Persetujuan independen langsung menerapkan jadwal. Diam tidak berarti setuju. Admin penyusun tetap harus menerima tawaran pribadinya. Jadwal pribadi Super Admin penyusun berlaku saat publikasi. Perubahan jadwal resmi memerlukan amendemen.
- [TD-LVE](leave-management.md) mengatur benturan dan jadwal resmi. [TD-APR](approval-workflow.md) mengatur pengesahan manajemen. [TD-AVL](team-availability.md) membedakan risiko konservatif dan dampak tepat kandidat. [TD-ROT](work-rotation.md) menghitung rotasi. [TD-LED](rotation-ledger.md) memasok alokasi yang sah.

## PROPOSED · Konsensus desain Codex dan Claude t1

### Model

| Model | Tanggung jawab |
|---|---|
| PlanningDraft · Aggregate Root | Pemilik, tim, horizon, versi, konfigurasi, peserta dan entri manual atau hasil generator. Tambah, kunci, buka kunci, hitung ulang, ajukan, batalkan dan keluarkan peserta. |
| ScheduleProposal · Aggregate Root | Versi rencana yang diterbitkan, sumber draft, bukti pengesahan dan referensi tawaran. Isi versi terbit tetap. Kemajuan dihitung dari tawaran. |
| ScheduleOffer · Aggregate Root | Satu peserta dan satu periode. Simpan tanggal, durasi, pola, versi syarat, respons serta referensi jadwal hasil penerapan. |
| GeneratorRun · Rekaman proses | Versi input dan algoritma, urutan pemecah seri, batas pencarian, hasil, skor, alasan kegagalan dan perbedaan terhadap hasil sebelumnya. |
| ScheduleAllocator · Domain Service | Membangun kandidat dan membandingkan risiko melalui kontrak Rotation dan Availability. Tidak mengubah jadwal resmi, pola aktual atau saldo. |

### Alur dan akses

1. Reservasi anggota secara atomik saat masuk draft. Jika dua draft bersaing, hanya satu berhasil. Simpan alternatif sebagai hasil percobaan dalam draft yang sama. Persetujuan manajemen belum melepas reservasi. Periksa izin khusus untuk menghapus draft rekan (Q93).
2. Ambil versi draft, kebijakan, keanggotaan efektif, Skill, penugasan Q97, jadwal, pengajuan, proyeksi dan alokasi. Penghitungan oleh Admin B memperlakukan entri pribadi Admin A sebagai terkunci untuk proses itu. Jangan mengubah status kunci tersimpan atau membocorkan data melalui alasan, perbandingan hasil maupun ekspor.
3. Hasil lama tidak boleh menimpa perubahan baru. Simpan sebagai hasil usang jika versi relevan berubah selama pencarian. Saat publikasi dan penerimaan, periksa lagi fakta terkait. Jika hanya risiko berubah, tinjau risiko tanpa menghapus persetujuan peserta. Perubahan material mengikuti Q94 dan TD-APR-03.
4. Draft Admin memerlukan persetujuan Super Admin sebelum publikasi. Super Admin dapat menerbitkan rencananya sendiri. Catat keputusan pola 6-2 per siklus. Pengesahan rencana belum mengubah rotasi aktual. Kaitkan pola dengan periode ketika jadwal resmi diterapkan.
5. Publikasikan satu versi yang lengkap dalam satu transaksi, termasuk penciptaan tawaran, penerapan khusus Q85 dan pelepasan reservasi draft. Bila jadwal pribadi Q85 berbenturan, jangan terbitkan sebagian. Kirim notifikasi setelah transaksi berhasil. Pengiriman ulang tidak menggandakan tawaran.
6. Terima tawaran per periode. Jika valid dan independen, terapkan segera tanpa menunggu peserta lain. Jika saling bergantung, gunakan ScheduleChangeSet dan persetujuan pihak terkait. Bila pengajuan mandiri sudah lebih dulu resmi dan berbenturan, minta revisi. Jangan menimpa jadwal resmi. Pengingat tidak memberi persetujuan otomatis.
7. Penolakan dapat diikuti pengajuan alternatif. Hitung ulang kelayakan periode berikutnya tanpa menggeser jadwal resmi. Revisi setelah publikasi harus memperoleh kembali reservasi peserta yang direvisi. Bila gagal, tawaran lama tetap berlaku. Ganti tawaran terdampak secara eksplisit ketika revisi terbit. Jangan membatalkan tawaran lain yang tidak berubah.

Status draft yang diusulkan adalah Draft → PendingApproval → Approved → Published, dengan jalur revisi atau pembatalan. Tawaran menerapkan transisi Pending → Accepted → Applied, atau Declined, Expired, Withdrawn, Superseded. ReviewRequired menahan penerapan bila ditemukan konflik baru. Pertahankan bukti consent bila syarat tetap. Gunakan OfferId dan versi untuk mencegah penerapan ganda.

### Generator MVP

1. Tetapkan daftar target acuan sebelum mencari solusi. Gunakan tanggal ideal dari awal siklus dan alokasi sah. Sertakan target jatuh tempo dalam horizon, termasuk yang menjadi lewat batas akibat pergeseran. Catat tunggakan terpisah. Jangan menghilangkan target untuk memperbaiki skor. Jika tanggal awal tidak diketahui, tandai belum dapat dihitung. Planner dapat mengusulkan tanggal manual untuk ditinjau.
2. Bentuk alternatif mulai dari pola yang ditetapkan. Pola alternatif hanya bila diaktifkan. Untuk setiap pilihan, hitung ulang tanggal kembali, ideal siklus berikutnya dan keterkaitan alokasi. Jangan gunakan kredit yang sama dua kali. Bandingkan pergeseran terhadap ideal pola terpilih. Laporkan perubahan jumlah periode dan jumlah hari libur terhadap rencana acuan.
3. Tolak tanggal lampau, rentang tidak valid, perubahan tanpa kewenangan, irisan pribadi dan perubahan langsung atas jadwal resmi. Untuk amendemen, nilai keadaan akhir yang diusulkan secara terpisah. Pertahankan kunci meski memicu peringatan. Kunci yang melanggar aturan mutlak memerlukan revisi manual. Kekurangan Skill, persentase berlebih dan jarak berdekatan tetap dapat dievaluasi sebagai risiko.
4. Pilih target siap hitung dengan pilihan valid paling sedikit. Gunakan urutan stabil saat seri. Coba kandidat terbaik, lalu perbaiki pilihan satu orang atau pasangan dalam batas pencarian yang tercatat. Periksa kembali rantai siklus dan dampak seluruh tim sesudah setiap perubahan. Jika anggaran pencarian habis, laporkan kandidat terbaik yang ditemukan dan target tersisa. Jangan menyatakan solusi optimal atau mustahil tanpa bukti.
5. Bandingkan urutan skor di bawah dari atas. Nilai terkecil pada komponen pertama yang berbeda menang. Hitung seluruh komponen, termasuk dampak jadwal terkunci. Tampilkan hanya rincian yang diizinkan Q95 dan TD-AVL-06, termasuk saat membandingkan hasil. Skor tidak menggantikan keputusan risiko Super Admin.

| Prioritas | Ukuran |
|---|---|
| 1 | Jumlah target wajib yang belum dialokasikan, termasuk target acuan yang hilang. Jangan hitung dua kali. |
| 2 | Kekurangan Skill dalam orang-hari, dijumlahkan per hari, tim dan Skill. |
| 3 | Kelebihan jumlah orang libur di atas ambang dalam orang-hari. Batas harian = pembulatan ke bawah dari jumlah anggota efektif × persentase ambang / 100. |
| 4 | Jumlah penggunaan opsional 6-2 di luar pola yang sudah ditetapkan. |
| 5 | Pergeseran absolut terbesar satu periode, lalu total pergeseran absolut dalam hari. |
| 6 | Jumlah pasangan periode antaranggota yang berdekatan menurut TD-AVL-04. |

Gunakan dampak tepat kandidat untuk skor. Tampilkan juga risiko Pending dan proyeksi konservatif secara terpisah. Kelompok atomik dinilai bersama. Hitung anggota efektif per hari, termasuk transfer dan penugasan khusus. Bedakan data yang tidak tersedia dari ketiadaan penugasan yang diketahui. Jangan menganggap proyeksi tidak lengkap aman.

### Horizon dan batas pencarian

Horizon perencanaan bergulir maksimal 12 bulan. Tentukan jendela evaluasi bersama sebelum membandingkan kandidat. Cakup sekurangnya 84 hari setelah akhir horizon dan perpanjang untuk mencakup akhir semua alternatif target serta jeda kedekatan. Jika ditemukan alternatif yang lebih panjang, nilai kembali semua kandidat pembanding pada jendela yang sama. Periksa juga periode sebelum awal horizon yang masih beririsan atau berdekatan.

Target dengan tanggal ideal 29 Desember 2027 dan durasi 21 hari tetap dinilai sampai 18 Januari 2028 meski horizon berakhir 31 Desember. Periode tambahan yang idealnya baru muncul setelah horizon hanya menjadi proyeksi. Perubahan pola dapat menambah siklus di dalam horizon. Tampilkan dampaknya dan jangan terbitkan tawaran di luar cakupan yang disetujui.

### Contoh penerimaan

| Kasus | Hasil yang diharapkan |
|---|---|
| Dua pemegang Electrical, minimum satu, libur 21 hari, ideal 8 dan 15 Maret 2027, jendela ±7 hari | Jika A tetap 8 Maret, tumpang tindih minimum 7 hari. Pilihan A 1–21 Maret dan B 22 Maret–11 April menghapus irisan. Tetap tampilkan peringatan rotasi dan kedekatan. |
| Tim 10 orang, ambang 50%. Pilihan A menyisakan nol Electrical, B memenuhi minimum tetapi enam orang libur | Jika kelengkapan sama, prioritaskan B dan tampilkan risiko 60%. |
| Admin B menghitung ulang draft berisi jadwal pribadi Admin A | Jadwal A dipertahankan dan tidak muncul di perbandingan B. |
| Permohonan baru diajukan ketika generator berjalan | Hasil lama tidak menimpa draft. Evaluasi ulang sumber yang berubah. |
| Dua draft beda tahun berebut peserta | Satu reservasi berhasil. Setelah publikasi, draft baru boleh memesan peserta tetapi tidak boleh menerbitkan tawaran beririsan tanpa proses penggantian. |
| Peserta menerima Mei lalu menolak Februari | Pertahankan Mei, hitung ulang kelayakan dan risiko tanpa meminta consent baru jika syarat Mei tetap. |
| Generator tidak menemukan tanggal untuk satu peserta | Tampilkan peserta, kendala dan status pencarian. Revisi atau keluarkan secara eksplisit dengan evaluasi ulang sebelum publikasi. |

## CONFIRMED · Keputusan pemilik

| ID | Aturan bisnis |
|---|---|
| TD-PLN-01 | Horizon bergulir maksimal 12 bulan, evaluasi lintas batas minimal 84 hari. |
| TD-PLN-02 | Batas geser otomatis default ±7 hari kalender, dapat dikonfigurasi. Setiap penempatan manual di luar batas memerlukan peninjauan Super Admin. |
| TD-PLN-03 | Urutkan skor berdasarkan kelengkapan, Skill, ambang kapasitas, penggunaan 6-2 opsional, pergeseran maksimum dan total, lalu kedekatan. |
| TD-PLN-04 | Tanpa acuan kerja yang andal, jangan menebak tanggal. Jika tanggal awal kerja tidak diketahui, jadwalkan secara manual dengan peninjauan. Target yang belum selesai harus diperbaiki atau dikeluarkan secara eksplisit sebelum publikasi. |
| TD-PLN-05 | Super Admin mengesahkan setiap usulan 6-2 dengan catatan sebelum publikasi. Terapkan saat periode menjadi resmi. |
| TD-PLN-06 | Terbitkan satu versi rencana secara atomik. Bila gagal, pertahankan draft dan reservasinya. Penerapan tawaran independen tetap per periode. |
| TD-PLN-07 | Draft baru boleh memuat peserta dengan tawaran lama yang belum dijawab. Larang penerbitan tawaran tumpang tindih kecuali melalui revisi eksplisit dengan reservasi ulang. |
| TD-PLN-08 | Tawaran baru yang belum dijawab berlaku sepanjang hari mulai libur, lalu kedaluwarsa tanpa persetujuan otomatis. |
