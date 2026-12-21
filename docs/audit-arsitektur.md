# Architecture Consistency Review · 22 Desember 2026

**Ruang lingkup** · ADR-001 sampai ADR-011, sepuluh bounded context dan keputusan [XC-01–05](audit-lintas-konteks.md). Seluruh ADR telah disetujui. Tinjauan dokumen ini memisahkan keputusan pemilik dari rancangan verifikasi yang masih perlu dibuktikan.

## Penelusuran keputusan

| Keputusan | Aturan yang harus tetap benar | Bukti yang diperlukan |
|---|---|---|
| [001](adr-001.md), [002](adr-002.md), [004](adr-004.md) | Leave memiliki jadwal. Approval dan Planning berkoordinasi melalui flows dan kontrak application. | Publikasi Q85 dapat dibatalkan seluruhnya tanpa membocorkan SQLx ke core. CI menolak dependensi melingkar. |
| [003](adr-003.md), [006](adr-006.md) | Penguncian tim untuk X-01 berbeda dari larangan benturan individu X-02. Rotation dan Ledger membukukan satu hasil per siklus dan revisi. | Uji dua koneksi pada database nyata, termasuk kegagalan saat komit, otorisasi ulang dan saldo tertahan X-03. |
| [005](adr-005.md), [008](adr-008.md) | IAM dan Organization menentukan akses terkini. Kalender, simulasi dan inbox menghormati batas per tanggal. | X-04 dan X-05 pada API serta layar, termasuk browser sempit dan tablet Android. |
| [007](adr-007.md), [010](adr-010.md) | Transaksi bisnis selesai secara lokal. Pesan hanya diproses setelah komit. | Pisahkan uji restart worker dari restore database. Rekonsiliasi tugas dan hak setelah restore sebelum membuka trafik. |
| [009](adr-009.md), [011](adr-011.md) | Review berdasarkan perubahan, sedangkan kelulusan memakai bukti kandidat terintegrasi. | Buktikan perbedaan antara hasil scan lengkap, pemeriksaan ulang sebagian dan laporan usang. |

## PROPOSED · Celah integrasi dan uji penerimaan

### ACV-01 · Pesan IAM tanpa sesi

Aturan pengecekan sesi sebelum pengiriman pada ADR-007 perlu dibaca per kanal. Penerima undangan belum punya sesi. Pemberitahuan perubahan email justru dikirim ke alamat lama setelah semua sesi dicabut.

- Notification meminta IAM memvalidasi tujuan sesuai jenis pesan. Outbox hanya membawa referensi serta versi. Push memerlukan hubungan perangkat dan sesi yang sah.
- Simulasikan undangan awal, kirim ulang, pemulihan akun dan perubahan alamat. Tolak tugas undangan lama. Uji bahwa satu tautan aktif bisa dikirim lewat adapter email setelah restart tanpa token mentah di outbox, histori atau log. Periksa tujuan pemberitahuan perubahan email dengan data sintetis.

### ACV-02 · Respons otorisasi dan batas OpenAPI

Dua alternatif autentikasi pada [kontrak](../contracts/openapi.json) menunjukkan pilihan kanal. Skema sendiri belum membuktikan penolakan dua kredensial bersamaan atau pemisahan data antar-akun.

- Uji cookie saja, bearer saja, keduanya, tanpa keduanya dan sesi yang dicabut. Pastikan aplikasi Android tidak ikut menyertakan cookie saat adapter native mengirim bearer.
- Sebelum membuat endpoint mutasi, sepakati ID perintah, revisi yang dilihat pengguna, perlindungan CSRF untuk cookie, konflik revisi serta respons setelah komit ambigu. Uji dua perangkat dan pengulangan setelah transfer. Jangan menambahkan persyaratan ID perintah ke GET kalender.

### ACV-03 · Biaya pemeriksaan sprint

Perintah lunox check juga memeriksa duplikasi. Jika dijalankan pada setiap PR untuk kepentingan arsitektur, pemindaian berat ikut berjalan. Uji pemeriksaan dependensi terpisah di PR termasuk kasus siklus yang hanya menjadi informasi di Lunox. Untuk kandidat akhir sprint, verifikasi bahwa skor tepat 10 lulus dan 10,0001 gagal walau dibulatkan sama. Laporan kosong pada adapter yang memiliki kode wajib terdeteksi sebagai bukti tidak lengkap.

### ACV-04 · Urutan kunci bersama

Jika satu operasi memanggil Leave sebelum Organization dan operasi lain memanggil keduanya dalam urutan terbalik, kunci per modul bisa saling menunggu. Gunakan satu port unit kerja untuk menentukan dan mengunci lingkup kebijakan, tim dan anggota terkait sesuai ADR-006 sebelum operasi modul. Berlaku juga untuk mutasi lokal yang mengubah fakta bersama. Bila lingkup bertambah, batalkan dan hitung ulang. Urutan konsisten mengurangi risiko deadlock. Penanganan 40P01 tetap diperlukan.

### ACV-05 · Event lokal dan lintas modul

Jika hanya flows yang menyimpan tugas konsumen, InvitationIssued dari IAM dapat kehilangan tugas pengiriman. Gunakan peta konsumen milik aplikasi pada penyelesaian unit kerja di kedua jalur sebelum komit. Uji satu undangan lokal dan satu penerimaan tawaran independen yang melibatkan Planning dan Leave. Periksa event dan tugas pada komit sukses serta ketiadaan keduanya saat rollback.

### ACV-06 · Kalender sebagai pembaca

Tabel event dalam audit sebelumnya mencantumkan Calendar sebagai konsumen. ADR-007 memperbolehkan pembacaan langsung melalui kontrak modul. Mulai dengan kontrak baca Leave dan Availability. Uji latensi dengan pool API empat koneksi ketika generator berjalan. Bila diperlukan setelah pengukuran, Availability dapat memiliki ringkasan harian berversi. Sembunyikan angka usang sesuai TD-CAL-07 dan tetap gunakan fakta otoritatif untuk keputusan.

## Prioritas pelaksanaan

- **Sprint 0** · Validasi alat ACV-03, batas modul, rancangan penguncian ACV-04 dan komit atomik ACV-05 melalui contoh terisolasi. Uji pemisahan PR dan kandidat sprint. Simpan hasil aktual dan kendala.
- **Saat fitur tersedia** · Jalankan ACV-01, ACV-02 dan ACV-06 serta regresi lengkap alur bisnis. Uji contoh terisolasi tidak menggantikan pengujian aplikasi.
- **Sebelum produksi** · Verifikasi kapasitas pada target 2 GB dan batas 4 GB, backup di luar VPS, pemulihan sampai aman digunakan, rekonsiliasi hak dan outbox. RPO 15 menit dan RTO 4 jam adalah target, belum hasil ukur.

Parameter yang masih perlu ditentukan meliputi zona waktu perusahaan, minimum Skill bila digunakan, beban representatif, batas latensi, penyedia CI, distribusi Android dan tujuan alarm. Penugasan agent tetap mengikuti ADR-011.
