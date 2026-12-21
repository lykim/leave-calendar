# Audit lintas bounded context · TD-01 sampai TD-10

21 Desember 2026 · Tinjauan desain MVP oleh Codex dan Claude Code (t1)

Audit ini menguji konsistensi dokumen dengan skenario tertulis. Belum ada pengujian aplikasi. Keputusan CONFIRMED tetap berlaku. PROPOSED adalah usulan desain dan OPEN membutuhkan keputusan pemilik.

## PROPOSED · Sumber data dan batas transaksi

Untuk MVP, gunakan monolit modular dengan satu basis data transaksional. Setiap modul menulis datanya sendiri. Layanan aplikasi mengoordinasikan perintah melalui kontrak modul dalam transaksi lokal. Hindari sepuluh layanan jaringan, transaksi terdistribusi dan antrean terpisah untuk setiap modul.

| Pemilik | Fakta yang dimiliki | Pemeriksaan lintas konteks |
|---|---|---|
| [01 Organization](organization.md) | Anggota, tim, role, izin khusus, Skill dan penugasan bertanggal | Cek lingkup efektif untuk semua pembaca dan pelaku. Delegasi dari Approval tidak menambah kapasitas. |
| [02 Identity & Access](identity-access.md) | Akun, sesi, undangan dan email | Cocokkan MemberId dengan Organization. Aktivasi akun tidak memulai siklus kerja baru. |
| [03 Work Rotation](work-rotation.md) | Siklus aktual, proyeksi, realisasi dan hasil perhitungan | Gunakan jadwal dari Leave dan alokasi dari Ledger. Jangan membentuk siklus aktual dari nomor urut simulasi. |
| [04 Rotation Ledger](rotation-ledger.md) | Kredit, defisit, cadangan dan jurnal | Catat hasil Rotation sekali per CycleId dan revisi. Pisahkan keputusan manual dari pembukuan hasil otomatis. |
| [05 Leave Management](leave-management.md) | Pengajuan, jadwal resmi dan kelompok perubahan | Satu jalur penerbitan untuk semua sumber, termasuk Q85 dan amendemen. |
| [06 Approval Workflow](approval-workflow.md) | Tahap, delegasi, keputusan dan bukti pemeriksaan | Periksa revisi sumber dan kewenangan saat komit. Pengesahan draft hanya mengizinkan publikasi. |
| [07 Team Availability](team-availability.md) | Kebijakan, penilaian risiko dan tinjauan | Hitung dari fakta berversi. Jangan membaca kalender tampilan sebagai dasar keputusan. |
| [08 Rotation Planning](rotation-planning.md) | Draft, reservasi peserta, tawaran dan respons per periode | Kaitkan tawaran yang diterapkan dengan ID jadwal Leave. |
| [09 Leave Calendar](leave-calendar.md) | Tampilan sesuai penonton | Saring data sebelum serialisasi. Baca status resmi dari Leave dan realisasi dari Rotation. |
| [10 Notification](notification.md) | Inbox, pengiriman, pengingat | Tindakan dan tenggat mengikuti sumber. Membaca pesan tidak mengubah keputusan. |

## PROPOSED · Pengujian integrasi prioritas tinggi

| ID dan acuan | Kasus yang mematahkan implementasi naif | Hasil wajib diuji |
|---|---|---|
| X-01 · TD-AVL-02/07, TD-LVE-02 | Tim 10 orang, 4 resmi libur. Dua transaksi untuk orang berbeda masing-masing menghitung dampak tepat 5/10. Kunci per anggota tidak menangkap perubahan tim. | Serialkan perubahan fakta per tim terdampak atau gunakan versi tim yang diperbarui secara atomik. Evaluasi ulang transaksi kedua dengan 6/10. Tinjau risiko yang berubah tanpa otomatis menolak. Risiko Pending konservatif bisa sudah menunjukkan 6/10 sebelumnya. |
| X-02 · TD-PLN-06/07, Q85 | Penerimaan tawaran lama bersamaan dengan publikasi revisi atau penerbitan mandiri. | Validasi versi tawaran dan jadwal dalam transaksi yang sama. Jika tawaran lama sudah diterapkan, revisi harus melalui amendemen. Jika revisi menang, tautan lama tidak berlaku. Kegagalan Q85 mempertahankan draft utuh. |
| X-03 · TD-LED-03/05, TD-ROT-05 | Pembatalan bersamaan dengan koreksi kredit dan pengulangan settlement. | Serialkan perubahan akun dan siklus. Pembatalan sebelum mulai melepaskan cadangan sekali, bagian tertahan tetap diblokir. Jangan melakukan settlement untuk libur batal. Koreksi tidak menghapus pemakaian aktual. |
| X-04 · TD-APR-04, TD-CAL-04, TD-NTF-02 | Admin lama membuka tugas sebelum transfer lalu menekan setuju setelah transfer efektif. | Tolak tindakan lama, cabut detail dan hitungan inbox segera. Terapkan ulang Q51 bila relevan, pertahankan keputusan manual yang sah. Jangan salin catatan internal ke tim baru. |
| X-05 · Q95, TD-AVL-06, TD-PLN-03 | Admin B membandingkan skor dua draft untuk mengetahui kapan Admin A dengan Skill langka libur. | Hitung semua komponen di server. Saring nilai sensitif, alasan, selisih dan ekspor sebelum dikirim. Pertahankan persentase tim penuh sesuai Q53. Risiko inferensi dari agregat tetap ada. |

### Urutan transaksi dan event

1. Validasi pelaku, MemberId, ID perintah, versi objek dan tanggal perusahaan. Kunci tim terdampak dalam urutan TeamId, lalu anggota dalam urutan MemberId, lalu objek terkait dalam urutan tetap. Jika lingkup berubah saat menunggu, ulangi dari awal dengan lingkup baru. Periksa juga versi kebijakan global. Jalankan generator di luar transaksi dan validasi ulang hasilnya sebelum menyimpan.
2. Ambil fakta otoritatif secara sinkron. Hitung dampak akhir untuk seluruh kelompok, periksa syarat Q94, tinjauan risiko dan batas waktu lagi saat komit. Bila revisi berubah, jangan menerapkan keputusan manusia lama secara otomatis.
3. Simpan keputusan final dan dampak bisnis bersama. Untuk penerbitan, sertakan perubahan jadwal, status sumber, penerapan pola terkait dan perubahan cadangan jika ada. Untuk kepulangan, simpan hasil siklus, pembukuan dan awal siklus berikutnya bersama kecuali settlement pertama ditangguhkan sesuai TD-ROT-04. Simpan outbox dalam transaksi yang sama.
4. Sesudah komit, perbarui tampilan dan kirim pesan. Gunakan EventId untuk deduplikasi per konsumen, ID objek dan revisi untuk urutan, serta ID perintah untuk korelasi. Jika ada celah versi, baca ulang sumber. Jangan abaikan baris jurnal yang hilang. Gunakan payload minimal tanpa token, alasan internal atau saldo.
5. Uji dengan menghentikan proses setelah komit sebelum pengiriman. Saat dimulai kembali, konsumen memproses ulang tanpa menggandakan jadwal, jurnal atau item inbox. Pada rollback tidak boleh ada pesan keluar. Jika event keputusan dan jadwal hadir bersama, tautkan keduanya dengan ID perintah agar pemilik memperoleh satu hasil final per periode.

| Event contoh | Sumber → konsumen | Batas penggunaan |
|---|---|---|
| AccountActivated | IAM → Notification | Cocokkan ulang tugas sah. Jangan mengaktifkan tawaran lama. |
| WorkflowApproved | Approval → Notification | Bedakan persetujuan draft dari keputusan final. Jangan menerbitkan jadwal kedua. |
| LeaveScheduleIssued, LeaveScheduleRevised, LeaveScheduleCancelled | Leave → Availability, Rotation, Notification sesuai kebutuhan | Calendar membaca melalui kontrak tanpa antrean tersendiri sesuai [ACV-06](audit-arsitektur.md). Cek versi sebelum mengirim pesan. |
| CycleSettled, SettlementPosted | Rotation dan Ledger → pembaca histori | Satu hasil per siklus dan revisi. Jangan memposting ulang dari kedua event. |
| CreditAllocated, AllocationReleased | Ledger → Rotation, Planning, Availability | Hitung ulang sesuai Q96. Pertahankan jadwal resmi. |

## CONFIRMED · Keputusan bisnis lintas konteks

Pemilik menyetujui XC-01 sampai XC-05 sebagai pelengkap keputusan TD. Keputusan arsitektur backend tercatat dalam [ADR-001](adr-001.md).

| ID | Skenario dan acuan | Keputusan pemilik |
|---|---|---|
| XC-01 | TD-LED-03 dan TD-ROT-03. Libur batal sebelum mulai, siklus kerja tetap berjalan. Alokasi saat ini hanya menyebut siklus. | Catat kaitan jadwal bila cadangan khusus untuk libur itu. Jika 7 hari kredit kerja untuk siklus dan 3 hari kredit libur khusus jadwal, pertahankan 7 dan lepaskan 3 ke sumber asal kecuali ditahan. Jangan pindahkan cadangan ke siklus lain otomatis. |
| XC-02 | TD-APR-03 dan TD-LVE-01/04. Staff mengajukan, Admin mengubah tanggal, Staff belum menjawab. | Pertahankan satu slot Pending dan pengusul awal beserta hak tariknya. Catat Admin sebagai pengubah. Setelah Staff menerima, selesaikan tahap Admin sesuai Q51 dan TD-APR-03. Jika Staff menolak perubahan, tutup revisi sebagai NeedsRevision dan lepaskan slot. Jika pengusul awal Admin, hak tarik mengikuti TD-LVE-04. |
| XC-03 | TD-AVL-02/03, TD-CAL-02, TD-NTF-03. Lima dari sepuluh resmi libur dan satu peserta belum menjawab tawaran untuk tanggal sama. | Masukkan tawaran aktif ke risiko Pending (60%), pertahankan resmi 50%. Ganti forecast siklus yang terpetakan. Hitung orang sekali walau juga mengajukan sendiri. Simpan jenis sumber dalam fakta tinjauan terbatas, tanpa rincian tawaran di kalender tim. Saat gugur, hitung ulang dari fakta tersisa. |
| XC-04 | TD-APR-08 dan TD-ORG. Admin terakhir akan pindah dan tim masih memiliki Staff. | Super Admin aktif dapat menunjuk diri sebagai pemeriksa sementara dengan alasan dan tanggal akhir. Approval menyimpan delegasi. Periksa pengganti sebelum transfer dan sebelum delegasi berakhir. Jika tetap terjadi kekosongan, tahan tugas tanpa memperpanjang hak otomatis. |
| XC-05 | TD-PLN-08 hanya mengatur tawaran yang belum dijawab. Peserta sudah menerima tetapi benturan atau versi tinjauan yang usang menghalangi penerapan hingga hari mulai lewat. | Simpan bukti penerimaan, hentikan penerapan lama dan minta revisi tanpa menerbitkan jadwal berlaku surut. Beri tahu peserta dan planner sesuai izin. Tanggal baru memerlukan persetujuan baru. Pertahankan periode lain. Peringatan saja tidak menghentikan penerapan. |

## Hasil diskusi kritis

- Claude mengusulkan mempertahankan cadangan sampai siklus selesai. Codex mempertahankan pelepasan yang diwajibkan TD-LED-03. XC-01 membedakan kedua tujuan cadangan.
- Claude mengusulkan pemeriksaan sinkron. Codex menunjukkan bahwa dua transaksi masih dapat membaca versi sama. X-01 menambah pemeriksaan versi tim atomik. Biayanya adalah antrean penulisan pada tim yang sibuk.
- Claude semula mengusulkan memindahkan hak tarik ke Admin pengubah dan menampilkan jumlah tawaran tersendiri. XC-02 menjaga hak pengusul awal. XC-03 menjaga privasi kalender sambil menyimpan dasar penilaian risiko.
- Claude mengingatkan bahwa warning saja tidak membatalkan Q68. Bedakan peringatan yang sudah ditinjau dari perubahan fakta yang membuat bukti tinjauan lama tidak berlaku.
