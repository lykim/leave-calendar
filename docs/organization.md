# TD-ORG · Organization

## CONFIRMED · Keputusan pemilik

- [XC-04](audit-lintas-konteks.md). Periksa pengganti Admin terakhir sebelum transfer dan sebelum delegasi berakhir. Super Admin aktif dapat menunjuk diri sementara melalui Approval Workflow dengan alasan dan tanggal akhir wajib.
- TD-ORG-01–02. Gunakan email unik untuk semua karyawan. Hapus EmployeeNumber dari rancangan.
- TD-ORG-20–24. Hilangkan Position beserta master data, histori dan aturan ketersediaan per jabatan. Ini menggantikan bagian terkait posisi pada Q58 dan Q80–81. Role tetap mengatur kewenangan dan Skill tetap mewakili keahlian. Tiga role yang berlaku tetap Staff, Admin dan Super Admin.

## PROPOSED · Konsensus Codex dan Claude t1

Lihat [TD-02](identity-access.md) untuk hubungan status anggota dengan aktivasi akun. Organization menyimpan penetapan role, tim dan izin khusus.

Usulan berikut belum menjadi keputusan pemilik. Aturan yang sudah dikonfirmasi dalam [baseline](aturan.md) tetap berlaku.

### Identitas dan anggota · TD-ORG-03–06

- Identity mengelola Account dan Invitation. Email unik lintas tim dan role, termasuk akun nonaktif dan undangan aktif. Abaikan spasi di kedua ujung serta perbedaan kapitalisasi. Pertahankan titik dan tanda plus. Undangan batal atau kedaluwarsa hanya melepas reservasinya sendiri. Jangan mendaur ulang alamat akun secara otomatis.
- Verifikasi email baru sebelum mengganti alamat. MemberId adalah kunci internal stabil yang tidak perlu diisi pengguna. Penggantian email mempertahankan histori, saldo dan pengajuan.
- Member menyimpan status Active atau Inactive serta histori role, Skill dan keanggotaan bertanggal efektif. [TD-CAL-04](leave-calendar.md) memerlukan role target saat ini dan pada tanggal jadwal untuk memeriksa visibilitas. Pendaftaran dapat mendahului aktivasi login. Status undangan terpisah. Tunda status Terminated. Tanggal masuk perusahaan opsional dan terpisah dari awal rotasi.
- Bedakan aktivasi ulang sementara dari kembali bekerja setelah keluar. Untuk karyawan yang kembali setelah keluar, Super Admin memverifikasi identitas, memakai kembali MemberId, menetapkan keanggotaan baru dan memeriksa hak akses. Mulai siklus baru. Pertahankan histori kredit dan defisit, lalu minta keputusan Super Admin atas kredit lama.

### Tim dan penugasan · TD-ORG-07–12, 20–28

- Team memiliki TeamId, nama unik dan status. Hilangkan TeamCode. Super Admin membuat dan menonaktifkan tim. Tim boleh mulai kosong tanpa batas jumlah anggota. Sebelum menonaktifkan, periksa draft dan tawaran serta pastikan tidak ada anggota atau penugasan efektif maupun mendatang.
- Tim dengan Staff perlu minimal satu Admin atau penanggung jawab persetujuan sementara dari Super Admin. Periksa saat transfer, perubahan role dan penonaktifan, termasuk operasi bersamaan. Delegasi persetujuan dikelola Approval Workflow dan tidak menambah kapasitas operasional.
- SkillCatalog dikelola Super Admin. Admin dapat menetapkan Skill Staff timnya. Skill opsional saat pendaftaran. Simpan histori bertanggal efektif. Sebelum memensiunkan Skill, migrasikan anggota aktif, penetapan mendatang dan aturan coverage. Pertahankan histori.
- Bedakan keanggotaan reguler dan penugasan operasional Super Admin dalam histori Member. Super Admin boleh menugaskan diri sendiri, maksimal satu tim pada suatu waktu, dengan tanggal selesai wajib. Evaluasi ulang kapasitas saat berubah. Penugasan tidak memberi izin tambahan.

### Transfer · TD-ORG-12–19

1. Hanya Super Admin menjadwalkan transfer. Periksa dampak pada kedua tim saat penjadwalan dan tanggal efektif. Transfer tidak mengubah role, siklus kerja, saldo, defisit atau libur resmi.
2. Saat efektif, cabut akses Admin lama. Tim baru tidak mewarisi catatan internal tim lama. Pertahankan histori audit. Alihkan tahap Admin yang belum selesai ke tim baru. Jika tinggal menunggu Super Admin, pertahankan persetujuan manual dan evaluasi ulang risiko. Bila Staff pindah tim, ulangi tahap otomatis Q51 di tim baru sesuai [TD-APR-04](approval-workflow.md).
3. Lepaskan peserta dari draft tim lama saat efektif, beri tahu pihak terkait dan evaluasi ulang. Tahan tawaran terbit yang terdampak untuk ditinjau. Pertahankan persetujuan selama syarat Q94 tetap.
4. Super Admin boleh membatalkan sebelum tanggal efektif. Pulihkan semua tawaran yang ditahan karena transfer itu. Validasi ulang kondisi sebelum penerapan.

### Contoh uji

- Libur resmi 1–21 Maret dengan transfer efektif 10 Maret dihitung di Alpha pada 1–9 Maret dan Bravo pada 10–21 Maret. Satu jadwal resmi tetap utuh. Risiko baru memicu peringatan.
- Dua undangan serentak ke alamat yang sama dengan kapitalisasi berbeda hanya menghasilkan satu reservasi. Perubahan email terverifikasi tidak menggandakan anggota.
- Bila transfer dibatalkan saat satu tawaran ditahan dan satu jadwal sudah resmi, tinjau ulang tawaran yang dipulihkan dan pertahankan jadwal resmi.
