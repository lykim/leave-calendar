# MVP · Usulan urutan implementasi dan contoh penerimaan

Ringkasan ini mengelompokkan cerita awal untuk Android dan browser. Gunakan [aturan](aturan.md) dan [keputusan simulasi](simulasi.md) sebagai acuan jika ada perbedaan dengan backlog awal.

Gunakan [glosarium aktor](glosarium.md) saat merinci cerita dan contoh izin. Aktor di bawah adalah contoh situasi dan tidak membatasi role lain yang berwenang.

| Tahap | Cerita pengguna | Contoh hasil yang dapat diuji |
|---|---|---|
| 1. Tim dan akses | Sebagai Admin, saya ingin mengundang Staff ke tim saya. | Staff mengaktifkan akun dari email. Admin tim lain tidak dapat membuka detailnya melalui API. |
| 2. Pengajuan | Sebagai Staff, saya ingin mengetahui tahap pengajuan. | Satu dari dua Admin menyetujui. Tahap Admin selesai, keputusan Super Admin masih ditunggu. Nama pengambil keputusan tidak ditampilkan. |
| 3. Rotasi | Sebagai Admin, saya ingin mengusulkan penggunaan sisa libur. | Setelah 63 hari kerja dan 14 hari libur, siklus baru dimulai besoknya. Tujuh hari tersimpan sampai keputusan Super Admin. Staff tidak melihat saldo. |
| 4. Risiko | Sebagai Admin pemeriksa pengajuan Staff tim saya, saya ingin mengetahui dampak pengajuan agar dapat menilai risiko kekurangan personel. | Lima dari sepuluh anggota libur tidak memicu batas 50%. Anggota keenam yang Pending memicu peringatan. Mark as Safe tanpa catatan gagal. Super Admin tetap perlu meninjau. |
| 5. Kalender | Sebagai Staff, saya ingin melihat jadwal sendiri pada kalender. | Di Android dan browser, hanya entri sendiri yang tampil. Akses langsung ke detail anggota lain, kalender tim dan persentase tim ditolak. |
| 5. Kalender | Sebagai Admin, saya ingin melihat jadwal Staff tim saya. | Persentase mencakup Admin lain tetapi tanggal pribadi mereka tidak ditampilkan, termasuk pada draft bersama. |
| 6. Simulasi | Sebagai Admin penyusun simulasi, saya ingin mengunci libur Staff A pada Februari dan Staff B pada Maret agar generator mengalokasikan sisa peserta tim tanpa menggeser keduanya. | Hitung ulang mempertahankan A dan B. Menyimpan draft tidak mengubah jadwal resmi atau saldo. |
| 7. Tawaran | Sebagai Staff peserta tawaran, saya ingin menerima satu periode dan menolak periode lainnya. | Periode pertama langsung berlaku meski peserta lain belum menjawab. Penolakan kedua membuka jalur alternatif. |
| 8. Perubahan | Sebagai Staff pemilik jadwal, saya ingin menolak perubahan yang tidak cocok. | Jadwal resmi tetap berlaku. Perubahan terkait ditinjau kembali. Pembatalan jadwal Approved memerlukan persetujuan ulang. |

## Uji regresi keputusan akhir

- Q82–Q85. Kirim empat periode untuk satu peserta. Pastikan respons terpisah. Uji persetujuan pribadi Admin penyusun dan penerapan otomatis jadwal Super Admin penyusun pada publikasi.
- Q86–Q89. Super Admin memulai amendemen untuk Staff. Penolakan pemilik mempertahankan jadwal lama. Uji terpisah untuk amendemen dari Staff melalui dua tahap.
- Q90–Q91. Masukkan A ke draft 2027 lalu coba ke draft 2028. Tolak percobaan kedua. Ulangi setelah masing-masing pemicu pelepasan reservasi.
- Q92–Q93. Pengajuan mandiri selama draft memicu evaluasi ulang. Rekan Admin dapat melanjutkan draft, tetapi penghapusan ditolak tanpa izin khusus.
- Q94. Geser libur Februari tiga hari. Minta persetujuan ulang untuk Februari. Jika tanggal, durasi, dan pola Mei tetap, pertahankan persetujuan Mei. Uji juga perubahan pola saja.
- Q95. Admin B dapat mengedit jadwal Staff timnya. Tolak upaya B mengubah, mengunci, atau membuka kunci jadwal Admin A melalui antarmuka maupun API.
- Q96. Alokasikan kredit setelah publikasi. Pastikan sistem mengevaluasi ulang tawaran yang masih terbuka dan jadwal resmi terkait. Jika hanya hasil evaluasi kelayakan yang berubah, jangan meminta persetujuan ulang.
- Q97. Tim berisi 10 Admin dan Staff dengan 5 orang libur. Super Admin juga libur. Tanpa penugasan khusus, hasilnya 5/10 dan ambang default tidak terlampaui. Dengan penugasan khusus pada tanggal itu, hasilnya 6/11 dan peringatan muncul.
