# TD-06 · Approval Workflow

## CONFIRMED · Aturan yang sudah berlaku

- [XC-02](audit-lintas-konteks.md). Setelah Staff menerima syarat baru dari Admin, selesaikan tahap Admin sesuai Q51 tanpa mengganti pengusul awal.
- [XC-04](audit-lintas-konteks.md). Super Admin aktif dapat menunjuk diri sebagai pemeriksa sementara dengan alasan dan tanggal akhir wajib. Simpan delegasi di Approval Workflow. Bila tidak ada pengganti saat delegasi berakhir, tahan tugas dalam OnHold tanpa memperpanjang hak otomatis.
- [Q1–Q4, Q24–Q27, Q50–Q54](aturan.md). Pengajuan baru Staff melalui satu Admin tim lalu satu Super Admin. Super Admin boleh langsung menyetujui dengan melewati tahap Admin tanpa alasan wajib. Bila Admin mengajukan untuk Staff, tahap Admin otomatis selesai dan Staff diberi tahu. Pengajuan pribadi Admin melalui Super Admin. Pengajuan pribadi Super Admin otomatis disetujui tanpa warning rotasi.
- Q31–Q32. Menandai kondisi aman wajib disertai catatan. Super Admin meninjau ulang penilaian aman oleh Admin. Penilaian tersebut tidak mengesahkan libur.
- [Q82–Q89 dan Q94](simulasi.md). Rencana buatan Admin perlu persetujuan Super Admin sebelum publikasi. Persetujuan peserta berlaku per periode. Admin penyusun tetap menerima tawaran sendiri. Jadwal pribadi Super Admin penyusun berlaku saat publikasi. Amendemen individual Staff melalui Admin lalu Super Admin. Perubahan kolektif yang melibatkan Admin mengikuti pengecualian TD-APR-05. Super Admin boleh memulai amendemen bagi orang lain. Perubahan tanggal, durasi atau pola memerlukan persetujuan ulang pemilik.
- [TD-LVE-01–07](leave-management.md). Patuhi batas satu permohonan baru tertunda, satu perubahan aktif per jadwal dan larangan irisan jadwal pribadi. Pemilik yang mengusulkan persis syarat akhir sudah menyatakan persetujuan. Pembatalan resmi perlu keputusan baru. Perubahan libur berjalan membutuhkan persetujuan khusus Super Admin.
- [TD-LED-06–07](rotation-ledger.md). Saat ada beberapa Super Admin aktif, transaksi ledger pribadi memerlukan satu peninjau lain berizin khusus. Bila hanya ada satu Super Admin aktif, keputusan sendiri memerlukan alasan dan audit khusus.

## PROPOSED · Konsensus desain Codex dan Claude t1

### Batas model

| Komponen | Tanggung jawab |
|---|---|
| ApprovalWorkflow · Aggregate Root | Satu alur per kombinasi jenis objek, ID dan revisi bisnis. Simpan ID alur, versi kebijakan, tahap aktif, status dan versi untuk menangani tindakan bersamaan. |
| ApprovalStep · Entity | Urutan, syarat role, lingkup tim, izin khusus dan larangan konflik kepentingan. Tahap menunggu pihak yang memenuhi syarat, tanpa bergantung pada satu nama. |
| Decision · Value Object | Hasil, identitas pelaku atau sistem, role saat tindakan, waktu, alasan publik, referensi catatan internal serta versi objek dan penilaian risiko. Pertahankan rekaman sebelumnya. |
| ApprovalPolicy | Menentukan jalur, kewenangan terkini, syarat peninjauan, batas override dan pengecualian eksplisit. |
| ApprovalWorkflowRepository | Cari berdasarkan referensi objek dan revisi, simpan dengan pemeriksaan versi dan keunikan. |

Approval Workflow mengesahkan keputusan manajemen. Leave Management memiliki jadwal resmi dan kesepakatan amendemen. Rotation Planning memiliki tawaran dan respons simulasi. Team Availability memiliki penilaian risiko. Rotation Ledger memiliki saldo dan bukti pembukuan. Referensikan bukti lintas modul tanpa menggandakan data sensitif.

### Urutan keputusan

| Kasus | Jalur |
|---|---|
| Staff mengajukan libur baru | Admin tim → Super Admin. Override langsung hanya saat tahap Admin masih Pending. |
| Admin mengajukan untuk Staff | Catat tahap Admin selesai oleh aturan Q51, beri tahu Staff, lalu tunggu Super Admin. |
| Pengajuan baru milik Admin | Langsung ke satu Super Admin tanpa tahap pemeriksaan Admin. |
| Pengajuan baru milik Super Admin | Sistem memutuskan setelah validasi tanggal dan benturan tanpa peringatan rotasi. |
| Pembatalan atau amendemen sebelum mulai | Gunakan jalur role pemilik. Bila diprakarsai pihak lain, tunggu persetujuan pemilik. Aturan khusus Super Admin tercantum di TD-APR-06. |
| Pertukaran atau negosiasi terkait | Persetujuan seluruh pihak terkait → jalur manajemen → penerapan bersama. Bila hanya Staff, melalui Admin lalu Super Admin. Bila ada Admin, langsung Super Admin. |
| Pemendekan, penghentian atau perpanjangan berjalan | Langsung ke keputusan khusus Super Admin. Perpanjangan harus diputuskan paling lambat hari terakhir libur. |
| Simulasi | Persetujuan manajemen sebelum publikasi → respons peserta per periode → penerapan independen. Revisi isi rencana buatan Admin harus disahkan kembali sebelum diterbitkan. |
| Ledger pribadi Super Admin | Terapkan TD-LED-06–07, hanya tampilkan rincian terbatas. Override libur tidak berlaku. |

### Perilaku dan status

1. Start membuat alur Pending untuk revisi yang masih berlaku. Tahap berikutnya Waiting sampai tahap aktif Approved atau dilewati secara sah. Satu keputusan memenuhi satu tahap. Simpan pembeda antara keputusan manusia, keputusan sistem dan tahap Skipped.
2. Approve dan Reject memeriksa status akun, role, lingkup efektif, konflik kepentingan dan versi saat tindakan. Satu penolakan final menutup alur. RequestRevision menutup revisi lama dengan status NeedsRevision. Pengiriman ulang membuka revisi baru.
3. OverrideApprove mencatat tahap Admin sebagai Skipped beserta pelaku dan waktu. Catatan override opsional. Jangan membuka kembali penolakan final atau melewati pemeriksaan risiko, persetujuan pemilik, batas tanggal dan benturan.
4. OnHold menyimpan alasan seperti ketiadaan pemeriksa berwenang atau risiko yang perlu ditinjau. Setelah syarat terpenuhi, lanjutkan tahap yang relevan. Tidak ada persetujuan otomatis karena waktu berlalu. Permintaan baru yang tertahan tetap dapat kedaluwarsa.
5. Withdrawn, Expired dan Superseded menghentikan tindakan pada alur lama. Untuk permohonan baru, sepanjang tanggal mulai masih sah. Setelah lewat, tolak keputusan akhir meskipun proses terjadwal belum menandai Expired.
6. Saat keputusan final, periksa kembali versi objek, persetujuan terkait, risiko terbaru dan kelayakan penerapan dalam transaksi yang sama. Untuk pengajuan baru, simpan keputusan dan penerbitan jadwal bersama. Untuk simulasi, yang disahkan adalah versi rencana yang boleh diterbitkan. Tidak boleh ada jadwal kedua akibat pengiriman ulang.

### Perubahan ketika alur berjalan

- Catatan administratif tanpa perubahan syarat mempertahankan keputusan. Bila risiko berubah, tinjau ulang penilaian terkait sebelum keputusan final. Jangan meminta persetujuan peserta lagi hanya karena perubahan risiko.
- Revisi material membuat alur manajemen baru. Pertahankan bukti persetujuan anggota kelompok yang syaratnya tetap. Versi lama tidak dapat mengesahkan versi baru.
- Transfer efektif mengalihkan tahap Admin yang belum selesai ke tim baru. Jika Staff pindah saat menunggu Super Admin, pertahankan persetujuan manual Admin dan tinjau ulang risiko. Bila tahap Admin selesai otomatis melalui Q51, ulangi tahap itu di tim baru. Jika hanya pengusul pindah, Q51 tetap berlaku, tetapi ia kehilangan hak tarik setelah kehilangan kewenangan. Staff dapat meminta peninjauan kepada Admin baru. Cabut akses lama saat efektif. Jangan meneruskan catatan internal lama ke Admin baru.
- Promosi Staff menjadi Admin menghapus akses rekan Admin dan mengalihkan tahap tertunda ke Super Admin. Promosi pemilik menjadi Super Admin menutup revisi lama secara privat sebagai NeedsRevision dan melepas slot agar pemilik dapat mengajukan ulang. Jangan mengesahkan permohonan lama secara retroaktif. Untuk demosi, lanjutkan dari tahap wajib paling awal yang belum dipenuhi secara sah.
- Bila tidak ada pihak berwenang, tahan alur. Penanggung jawab sementara Super Admin yang sah dapat mengambil satu keputusan final untuk tim tanpa Admin. Catat dasar pelimpahan. Jangan merekam dua tanda tangan untuk satu tindakan.

### Audit, privasi dan pengujian

Filter antrean, detail, catatan, notifikasi dan tindakan sesuai lingkup terkini. Staff melihat tahap, hasil dan alasan publik tanpa nama pemutus, catatan internal atau jadwal orang lain. Audit terbatas merekam pelaku sebenarnya. Gunakan ID perintah untuk pengulangan aman. Setelah transaksi berhasil, terbitkan event yang relevan seperti ApprovalStepCompleted, ApprovalOverridden, ApprovalHeld, RevisionRequested, WorkflowRejected dan WorkflowApproved.

| Skenario uji | Hasil yang diharapkan |
|---|---|
| Dua Admin berbeda memilih setuju dan tolak bersamaan | Hanya keputusan pertama yang tersimpan untuk versi itu. Tindakan kedua perlu memuat ulang. |
| Penarikan bersamaan dengan persetujuan final | Bila ditarik dahulu, tidak ada jadwal. Bila terbit dahulu, gunakan proses pembatalan baru. |
| Admin menandai aman lalu persentase libur meningkat | Super Admin meninjau data terbaru. Bukti lama tetap tersedia bagi pemeriksa berwenang. |
| Super Admin mencoba override setelah Admin menolak | Tolak tindakan. Riwayat tetap final. |
| Staff naik menjadi Admin saat permohonan masih di antrean tim | Admin lain kehilangan akses termasuk melalui tautan lama. Super Admin menerima tahap tertunda. |
| Pemilik dipromosikan menjadi Super Admin | Tidak ada auto approval retroaktif. Pengajuan ulang tidak terhalang slot lama. |
| Reviewer ledger satu-satunya adalah pemilik, ada Super Admin lain aktif | Tahan transaksi sampai ada pemeriksa lain yang berizin. |
| Satu peserta revisi simulasi mengubah tanggal | Rencana Admin ditinjau kembali. Hanya peserta yang syaratnya berubah perlu menyetujui ulang. |

## CONFIRMED · Keputusan pemilik setelah tinjauan ulang

| ID | Aturan bisnis |
|---|---|
| TD-APR-01 | Saat pengajuan baru Staff menunggu Admin, Super Admin dapat langsung menyetujui atau meminta revisi dengan menjelaskan perubahan yang diperlukan. Permintaan revisi melepas slot Pending. Penolakan langsung hanya diizinkan melalui delegasi sah TD-APR-08. Penolakan final tidak dapat dibatalkan melalui override. |
| TD-APR-02 | Penolakan final wajib menyertakan alasan yang aman untuk pemohon. Sediakan tindakan terpisah untuk meminta revisi. |
| TD-APR-03 | Pertahankan keputusan untuk perubahan catatan saja. Tinjau risiko baru tanpa menghapus consent. Buka alur manajemen baru untuk revisi material. Jika Admin mengubah syarat pengajuan Staff yang masih Pending, tahap Admin selesai melalui Q51 setelah pemilik menyetujui ulang syarat baru. |
| TD-APR-04 | Evaluasi ulang kewenangan saat transfer, promosi dan demosi. Jika Staff pindah tim sebelum keputusan final, ulangi tahap otomatis Q51 di tim baru dan pertahankan persetujuan manual yang sah. Jika pemilik menjadi Super Admin, tutup revisi lama secara privat dan lepaskan slot untuk pengajuan ulang. |
| TD-APR-05 | Untuk perubahan bersama, kumpulkan persetujuan pihak terkait sebelum keputusan final. Kelompok Staff melalui Admin lalu Super Admin. Sebagai pengecualian Q89, kelompok yang melibatkan Admin langsung ke Super Admin setelah seluruh peserta terdampak menyetujui. |
| TD-APR-06 | Pembatalan atau amendemen pribadi Super Admin sebelum libur melalui alur baru otomatis. Saat libur berjalan, wajib konfirmasi khusus oleh Super Admin pemilik dengan alasan dan audit privat. Aturan ledger tetap terpisah. Izin pengelolaan akun Q55a tidak memberikan akses audit jadwal pribadi. |
| TD-APR-07 | Super Admin yang memulai amendemen orang lain boleh memberi keputusan final setelah pemilik menyetujui syarat akhir dan tahap lain yang diwajibkan selesai. |
| TD-APR-08 | Tahan alur tanpa pemeriksa yang berwenang. Untuk tim tanpa Admin, catat dasar delegasi dan tandai tahap Admin sebagai Skipped. Super Admin yang ditunjuk sementara dapat memberikan satu keputusan final, termasuk penolakan dengan alasan. |
