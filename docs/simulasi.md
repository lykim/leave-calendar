# Perencanaan tim dan perubahan jadwal

Lihat juga [rancangan teknis dan keputusan bisnis TD-08](rotation-planning.md).

## CONFIRMED · Q61–Q81

1. Admin dapat mengatur Staff tim sendiri dan dirinya. Rekan Admin satu tim dapat melanjutkan draft bersama tanpa akses ke jadwal pribadi sesama Admin. Super Admin dapat merencanakan beberapa tim. Aturan privasi tetap berlaku.
2. Pilih periode hingga mencakup satu tahun dan beberapa siklus. Tetapkan sebagian jadwal secara manual, kunci pilihan, lalu minta sistem mengalokasikan sisanya. Draft dapat disimpan dan dihitung ulang. Jadwal terkunci tetap dipertahankan meski memicu peringatan.
3. Bila planner mengaktifkannya, generator dapat mencoba kombinasi 9-3 dan 6-2. Admin boleh mencoba 6-2. Keputusan akhir ada pada Super Admin. Pergeseran tanggal ideal mengikuti batas konfigurasi dan menghasilkan warning.
4. Simulasi buatan Admin perlu persetujuan Super Admin sebelum dikirim. Super Admin dapat menerbitkan simulasinya langsung. Kirim notifikasi tawaran pribadi. Jadwal yang sudah resmi hanya dapat diubah melalui amendemen.
5. Persetujuan peserta otomatis menerapkan jadwal terkait. Peserta lain tidak perlu ditunggu. Jika menolak, peserta dapat mengajukan alternatif. Persetujuan yang tidak terdampak tetap berlaku. Ingatkan peserta yang belum menjawab tanpa menganggap diam sebagai persetujuan. Planner dapat mengeluarkan peserta setelah evaluasi ulang.
6. Atasan menilai benturan, rotasi dan ketersediaan atas alternatif. Bila perubahan menyentuh jadwal resmi pihak lain, minta kesepakatan mereka. Jangan menampilkan jadwal pribadi pihak lain kepada pemohon.

## CONFIRMED · Keputusan Q82–Q95

| ID | Keputusan |
|---|---|
| Q82 | Peserta menyetujui setiap periode secara terpisah, termasuk dalam rencana setahun. |
| Q83 | Menolak periode kedua tidak membatalkan periode pertama yang telah diterapkan. |
| Q84 | Admin penyusun tetap harus menerima tawaran untuk dirinya setelah Super Admin menyetujui rencana. |
| Q85 | Jadwal pribadi Super Admin penyusun otomatis diterapkan saat publikasi. |
| Q86 | Jika pemilik menolak usulan perubahan, jadwal resmi sebelumnya tetap berlaku. |
| Q87 | Secara default Super Admin tidak boleh memaksakan perubahan jadwal resmi tanpa persetujuan pemilik. |
| Q88 | Super Admin dapat memulai amendemen atas nama Staff atau Admin. |
| Q89 | Amendemen Staff melalui Admin lalu Super Admin, kecuali perubahan kolektif yang melibatkan Admin. Setelah semua pihak terdampak setuju, kelompok tersebut langsung ke Super Admin sesuai [TD-APR-05](approval-workflow.md). |
| Q90 | Anggota hanya boleh ada dalam satu draft simulasi aktif, termasuk jika tahun rencana berbeda. |
| Q91 | Lepaskan reservasi draft saat publikasi, pembatalan draft atau pengeluaran anggota terkait. |
| Q92 | Anggota dalam draft tetap dapat mengajukan libur mandiri. Evaluasi ulang draft tersebut. |
| Q93 | Admin lain dalam tim hanya dapat menghapus draft rekannya dengan izin khusus. |
| Q94 | Perubahan tanggal, durasi, atau pola rotasi merupakan perubahan material. Minta persetujuan ulang pemilik untuk setiap periode yang berubah. Persetujuan periode lain tetap berlaku jika ketiga unsur itu tetap sama. |
| Q95 | Dalam draft bersama, Admin tidak boleh mengubah, mengunci, atau membuka kunci jadwal pribadi Admin lain. Generator tetap memperhitungkan jadwal tersebut tanpa menampilkan detailnya. |

## SUPERSEDED · Koreksi rancangan sebelumnya

- US-101 dan US-102 versi awal yang menunggu semua peserta diganti oleh Q68–Q70 dan Q82–Q83. Hanya perubahan saling bergantung yang perlu kesepakatan bersama.
- Satu respons untuk banyak periode diganti oleh satu respons per peserta per periode.
- Simulasi kedua dengan peserta yang sama tetap dilarang walaupun rentang waktunya berbeda. Reservasi draft terpisah dari status tawaran yang telah terbit.

## PROPOSED · Batas transaksi

Satu ScheduleOffer mengacu pada satu peserta, satu periode dan satu versi syarat tawaran. Penerimaan ulang karena pengiriman ulang dari perangkat menghasilkan satu jadwal resmi. Saat kondisi berubah, evaluasi ulang risiko tanpa menimpa jadwal orang lain. Terapkan perubahan yang saling bergantung dalam satu transaksi setelah semua persetujuan terkait lengkap. Perubahan lain berjalan sendiri.

Contoh, A menerima Februari dan menolak Mei. Februari langsung resmi. B belum menjawab dan tetap mendapat pengingat. Jika alternatif Mei dari A membutuhkan pemindahan jadwal resmi C, pertahankan jadwal C hingga ada kesepakatan. Penolakan C tidak memengaruhi Februari milik A.
