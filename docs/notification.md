# TD-10 · Notification

## CONFIRMED · Aturan dari konteks sumber

- [XC-05](audit-lintas-konteks.md). Beri tahu peserta dan planner sesuai izin jika tawaran yang sudah diterima memerlukan revisi karena hari mulai lewat sebelum penerapan.
- [Identity & Access](identity-access.md) mengatur undangan email 72 jam dan reset 30 menit. Anggota aktif tetap masuk hitungan meski belum mengaktifkan akun.
- [Leave Management](leave-management.md) dan [Approval Workflow](approval-workflow.md) menentukan tahap dan pemutus. Pengajuan baru oleh Admin atas nama Staff langsung memberi tahu Staff dan menunggu Super Admin. Staff hanya melihat informasi pribadinya dan alasan publik.
- [Rotation Planning](rotation-planning.md) menerbitkan satu versi secara utuh. Tawaran pribadi dan pengingat mengikuti periode. Diam tidak pernah berarti setuju. [Team Availability](team-availability.md) membatasi pemberitahuan risiko sesuai TD-AVL-07.
- [Leave Calendar](leave-calendar.md) hanya menampilkan jadwal sendiri bagi Staff. Notifikasi tunduk pada batas akses yang sama untuk data jadwal.

## PROPOSED · Model dan kontrak

Notification menerima fakta yang sudah tersimpan, menentukan penerima yang masih berhak, dan menyampaikan pesan. Keputusan tetap diproses di konteks asal. Antrean kerja harus bisa dibuka meski layanan pengiriman terhenti.

| Model | Tanggung jawab |
|---|---|
| InboxItem · Aggregate Root | Satu penerima berdasarkan MemberId, tujuan pesan, referensi subjek dan revisi tindakan, waktu terbit serta waktu dibaca. Hanya penerima dapat menandai dibaca. |
| Delivery · Aggregate Root | Satu tujuan pengiriman per kanal, perangkat dan jendela pengingat. Catat percobaan, diterima penyedia, gagal sementara, gagal permanen atau dihentikan. Email IAM dapat berdiri sendiri tanpa akun. |
| ActionRef · Value Object | Rujukan ke tahap, tawaran per periode atau permintaan persetujuan. Ambil status dan tenggat terkini dari sumber. |
| RecipientPolicy · Domain Service | Pilih penerima dan rincian yang diizinkan berdasarkan kewenangan efektif, termasuk delegasi dan pembatasan privasi. |
| ReminderPolicy · Domain Service | Tentukan pengiriman berikutnya selama tindakan masih relevan. Membaca tidak menyelesaikan tugas. |

## PROPOSED · Penerima dan tindakan

| Kejadian | Penerima dan hasil |
|---|---|
| Undangan, reset, verifikasi | IAM menentukan tujuan dan validitas tautan. Setelah perubahan email berhasil, kirim pemberitahuan keamanan ke alamat lama sesuai IAM. Jangan simpan token dalam inbox atau log. |
| Staff mengajukan sendiri | Semua Admin tim yang berwenang menerima tugas. Satu keputusan sah menutup tugas bersama. Tampilkan status tahap dilewati bila Super Admin mengambil alih. |
| Tahap final atau draft Admin siap ditinjau | Super Admin yang berhak menerima tugas. Untuk tim tanpa Admin ikuti delegasi TD-APR-08. Jika tertahan, beri tahu pengelola yang berhak memperbaiki penugasan. |
| Revisi, penolakan, kedaluwarsa, jadwal terbit, berubah atau batal | Pemilik menerima status dan alasan publik yang tersedia. Bedakan persetujuan tahap dengan penerbitan jadwal. Jadwal pribadi Super Admin tetap privat. |
| Publikasi simulasi | Setiap peserta menerima tawaran miliknya per periode, termasuk Admin penyusun. Super Admin penyusun menerima hasil pribadi Q85 tanpa tugas menerima. Planner melihat perkembangan sesuai akses. |
| Pertukaran atau amendemen bersama | Setiap pihak hanya menerima syarat pribadinya yang perlu disetujui. Bila kelompok gagal, tutup tugas terkait tanpa menyebut pihak yang menolak. |
| Risiko baru, memburuk atau perlu tindakan baru | Admin tim dan Super Admin sesuai lingkup. Gabungkan revisi fakta yang sama. Saring identitas, rincian Skill dan catatan sensitif. |
| Peninjauan transaksi [Rotation Ledger](rotation-ledger.md) | Ikuti pemeriksa dan anonimisasi TD-LED-06/07. Jangan tampilkan saldo kepada Staff. |

## PROPOSED · Pengiriman dan pencabutan akses

1. Simpan event dalam outbox bersama transaksi sumber. Proses setelah commit. Kegagalan kanal tidak membatalkan hasil bisnis. Abaikan event lama yang akan menghidupkan kembali tugas tertutup.
2. Gunakan kunci unik penerima, tujuan, subjek dan revisi tindakan. Pengingat memakai item yang sama tanpa mereset waktu dibaca. Versi rencana baru tidak menduplikasi periode yang tetap berlaku.
3. Saat akses berubah, periksa izin langsung pada daftar, jumlah belum dibaca, detail, tautan, pengiriman dan tindakan. Jika izin tidak dapat dipastikan, tahan akses. Bersihkan item lama secara asinkron dan cocokkan ulang tugas terbuka untuk pemeriksa baru meski tidak ada pengajuan baru.
4. Push hanya berbunyi “Ada pemberitahuan baru”. Buka aplikasi dengan autentikasi dan cek ulang izin. Lepaskan perangkat dari penerima saat sesi berakhir. Pesan yang telanjur diterima penyedia bisa terlambat atau ganda.
5. Ulangi kegagalan sementara dengan jeda bertambah dan batas percobaan. Periksa tujuan, versi, izin dan masa berlaku sebelum setiap percobaan. Hentikan tujuan tidak valid. Catat kegagalan akhir untuk penanganan terbatas tanpa isi sensitif. Pengiriman ulang undangan mengikuti IAM.
6. Untuk anggota aktif tanpa akun, periksa hambatan sebelum publikasi dan saat transaksi. Bila ada hambatan baru, minta konfirmasi ulang untuk versi utuh. Setelah aktivasi, tampilkan hasil pribadi yang masih relevan dan tugas yang masih berlaku. Jangan menghidupkan tawaran kedaluwarsa atau mengirim ulang undangan otomatis.

## CONFIRMED · Pengingat dan batas waktu

Gunakan zona waktu perusahaan. Ikuti tenggat sumber. Pengajuan baru dan tawaran baru berlaku sepanjang hari mulai libur. Perpanjangan berakhir pada akhir hari terakhir libur resmi. Jangan membuat tenggat sendiri untuk tugas lain. Hentikan pengingat setelah keputusan, penggantian tawaran, kehilangan akses atau kedaluwarsa.

Pada hari terakhir, gabungkan pengingat biasa dan terakhir. Pilih waktu yang lebih akhir antara jam pengingat yang dikonfigurasi (default 09.00) dan satu jam setelah pemberitahuan awal kepada penerima. Jika waktu itu sudah di luar masa berlaku, cukup tandai pesan awal mendesak. Lewati pengingat yang terlewat selama gangguan jika tugas sudah tutup.

## PROPOSED · Contoh uji penerimaan

| Kondisi | Hasil |
|---|---|
| Dua Admin membuka tugas, satu menyetujui | Keduanya kehilangan tindakan tersebut. Hanya satu tahap final dibuat. |
| Admin pindah tim ketika push masih antre | Jumlah dan detail lama langsung tersaring. Pengganti memperoleh tugas yang masih sah. |
| Staff membaca sebelum push gagal | Item tetap dibaca dan tawaran tetap menunggu keputusan. |
| Publikasi gagal atau event diterima dua kali | Tidak ada pesan dari transaksi gagal. Satu item per tawaran sah dan penerima. |
| Tawaran terbit 22.00 sehari sebelum hari mulai | Pengingat terakhir pukul 09.00 hari mulai meski baru 11 jam berlalu. |
| Terbit 08.59 atau 23.30 pada hari terakhir | Kasus pertama diingatkan 09.59. Kasus kedua hanya mendapat pesan awal mendesak. |
| Aktivasi terjadi setelah masa tawaran | Tidak ada tombol menerima atau pengingat susulan. Jadwal tidak diterapkan. |
| Perpanjangan menunggu pada hari terakhir libur | Pengingat tetap sah hingga tugas ditutup atau hari berganti. |

## CONFIRMED · Keputusan pemilik

| ID | Aturan bisnis |
|---|---|
| TD-NTF-01 | Inbox wajib di web dan Android. Push Android opsional. Email hanya untuk identitas dan keamanan akun. |
| TD-NTF-02 | Beri tugas kepada semua pemeriksa berwenang pada tahap aktif. Satu keputusan sah menutup tugas bersama. Tampilkan tahap yang dilewati tanpa nama pemutus. |
| TD-NTF-03 | Izinkan publikasi untuk anggota aktif yang belum mengaktifkan akun setelah planner mengonfirmasi peringatan. Tenggat tetap berlaku. |
| TD-NTF-04 | Beri tahu planner berwenang saat publikasi dan sehari sebelum libur bila akun masih belum aktif. Gabungkan bila waktunya berimpit atau sudah lewat. |
| TD-NTF-05 | Ingatkan peserta dan pemeriksa setiap hari pukul 09.00 dengan jeda minimal 12 jam dari pemberitahuan sebelumnya. Super Admin dapat mengatur jam dan interval. |
| TD-NTF-06 | Terapkan pengecualian satu pengingat pada hari terakhir dengan jeda minimal satu jam sebagaimana di atas. |
| TD-NTF-07 | Beri sinyal sekali kepada Super Admin berwenang pada hari terakhir bila masih menunggu Admin, segera bila baru masuk hari itu. Kewenangan dan tahap tetap mengikuti TD-APR-01/08. |
