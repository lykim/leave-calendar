# TD-09 · Leave Calendar

## CONFIRMED · Dasar bisnis

- [XC-03](audit-lintas-konteks.md). Risiko Pending tim mencakup tawaran aktif tanpa menampilkan rincian tawaran pribadi di kalender tim.
- [Aturan akses](aturan.md) membatasi detail jadwal sesama role dan atasan. Admin mengelola Staff dalam timnya. Super Admin mencakup lintas tim tetapi tetap tidak melihat jadwal Super Admin lain. Staff tidak melihat saldo sendiri maupun nama pengambil keputusan.
- [TD-AVL](team-availability.md) dan Q53 mengizinkan persentase tim penuh. Rincian Skill sensitif tetap dibatasi. Anggota aktif tanpa akun tetap dihitung. Penugasan operasional Super Admin mengikuti Q97.
- [TD-LVE](leave-management.md) memiliki jadwal resmi berversi. [TD-PLN](rotation-planning.md) memiliki tawaran per periode dan draft privat. [TD-APR](approval-workflow.md) mengatur keputusan dan perubahan kewenangan. [TD-ROT](work-rotation.md) menentukan proyeksi dan realisasi menurut tanggal kalender perusahaan.

## PROPOSED · Konsensus desain Codex dan Claude t1

### Batas tanggung jawab

Kalender adalah model baca tanpa Aggregate Root atau siklus persetujuan sendiri. Untuk MVP, ambil jadwal resmi dan izin terkini langsung melalui kontrak antarmodul. Gabungkan dengan hasil proyeksi dan kapasitas berversi. Tindakan dari kalender diteruskan ke domain pemilik dan diperiksa lagi saat dijalankan.

| Kontrak baca | Hasil |
|---|---|
| GetPersonalCalendar | Kalender bulanan pengguna yang sedang login. Staff hanya menerima entri miliknya sendiri. |
| GetTeamCalendar | Khusus Admin dan Super Admin sesuai lingkup tim. Super Admin dapat memilih beberapa tim. |
| GetDayAvailability | Khusus Admin dan Super Admin. Persentase resmi, risiko Pending dan proyeksi per tim penuh per hari dari TD-07. |
| GetCalendarEntry | Detail untuk segmen yang diizinkan. Periksa ulang cakupan walau tautan pernah berhasil dibuka. |

CalendarEntry memuat referensi tampilan, jenis, status, rentang yang boleh dilihat, penanda kelanjutan, versi sumber dan waktu pembaruan. Jangan mengirim atribut tersembunyi ke perangkat. Kalender tidak menyimpan saldo, token persetujuan atau daftar peserta negosiasi.

### Lapisan dan prioritas tampilan

| Lapisan | Pribadi | Tim |
|---|---|---|
| Resmi | Rentang berlaku dan status | Tampilan awal untuk anggota yang diizinkan |
| Pengajuan | Pending dan tahap, tanpa nama pemutus bagi Staff | Filter opsional untuk pemeriksa berwenang |
| Perubahan | Tampilkan usulan berdampingan dengan jadwal asal yang tetap berlaku | Hanya dalam lingkup yang diizinkan |
| Tawaran | Tindakan per periode. Bedakan menunggu jawaban, menunggu penerapan, dan resmi | Tidak tampil sebagai jadwal tim. Respons peserta tersedia di Planning sesuai kewenangan |
| Perkiraan | Staff mendapat acuan pola terbatas. Pisahkan dari jadwal resmi | Proyeksi operasional opsional sesuai kewenangan |
| Realisasi | Tampilkan perbedaan aktual dan resmi dalam histori | Filter histori opsional untuk segmen yang diizinkan |

Draft tetap di Planning. Saat tawaran berhasil diterapkan, tampilkan satu entri resmi dengan referensi asal. Tawaran yang diterima tetapi tertahan karena konflik tetap berstatus menunggu penerapan. Pembatalan Pending tidak menghapus jadwal resmi. Setelah pembatalan sah, keluarkan dari jadwal aktif dan simpan di histori. Bedakan hari terakhir libur dari hari kembali kerja.

**Acuan Staff.** Bila tanggal mulai kerja siklus berjalan diketahui, gunakan pola yang sudah berlaku tanpa menampilkan penyesuaian kredit atau pola draft. Beri label “Acuan pola · belum disetujui”. Jangan memakai acuan ini untuk memutuskan kelayakan, menghitung kapasitas atau mengganti proyeksi operasional. Jika ada rencana konkret untuk siklus itu, tampilkan rencana tersebut. Hitung ulang saat rencana gugur. Bila awal kerja hilang, tampilkan “Belum dapat dihitung”. Tawaran terbit tetap memperlihatkan syarat sebenarnya kepada pemilik.

### Privasi per tanggal

1. Identifikasi penonton dari sesi dan baca kewenangan sekarang. Pemilik melihat jadwal pribadinya. Untuk pihak lain, pastikan target merupakan bawahan yang boleh diakses sekarang dan pada tanggal yang ditampilkan berdasarkan kewenangan penonton saat ini. Sembunyikan tanggal saat role target tidak dapat dipastikan.
2. Admin harus berwenang atas Staff sekarang dan Staff harus berada di tim tersebut pada tanggal yang ditampilkan. Untuk tampilan tim Super Admin, pisahkan segmen berdasarkan keanggotaan efektif tanpa menggandakan jadwal resmi. Tetap sembunyikan sesama Super Admin.
3. Potong rentang pada batas akses sebelum mengirim respons. Gunakan label “Lanjutan” tanpa nama tim asal, tanggal tersembunyi atau durasi penuh. Jangan menafsirkan tepi potongan sebagai awal atau akhir libur aktual. Perhitungan kedekatan tetap milik TD-07.
4. Terapkan batas yang sama sebelum pencarian, pengurutan, jumlah hasil, paginasi dan detail. Filter nama hanya mempersempit baris. Persentase tetap milik tim penuh dengan label “Seluruh tim”. Jangan menghitungnya dari baris yang terlihat. Jangan tampilkan alasan pribadi atau catatan internal di kalender tim.

### Android dan browser

- Staff melihat kalender bulanan pribadi di Android dan browser. Pilih tanggal untuk melihat detail jadwal sendiri tanpa agenda terpisah. Admin dan Super Admin dapat memakai agenda dan kalender tim sesuai kewenangan, termasuk timeline tim di browser. Label teks dan ikon membedakan status tanpa bergantung pada warna. Semua rentang inklusif menggunakan tanggal perusahaan, termasuk ketika perangkat berpindah zona waktu.
- MVP memerlukan koneksi. Tanpa cache persisten jadwal dan ekspor ICS. Bersihkan tampilan tim saat koneksi terputus, logout atau akses dicabut. Saat tersambung kembali, periksa kewenangan sebelum menampilkan ulang. Perangkat yang sudah offline tidak dapat menerima perintah pencabutan seketika.
- Jadwal resmi yang telah diverifikasi tetap dapat tampil saat proyeksi tertinggal. Tampilkan “Sedang dihitung” dan waktu pembaruan terakhir tanpa angka lama. Jangan menafsirkan data yang belum siap sebagai nol atau aman. Jika kewenangan tidak dapat diverifikasi, sembunyikan data yang dilindungi.

### Skenario penerimaan

| Kasus | Hasil |
|---|---|
| Libur 1–21 Maret, pindah Alpha ke Bravo efektif 10 Maret | Sebelum transfer, Admin Alpha melihat 1–9 dan Bravo hanya dampak agregat masa depan. Sesudah transfer, Alpha tidak lagi melihat detail. Bravo melihat 10–21 berlabel Lanjutan. Pemilik melihat 1–21. |
| B Admin saat Januari lalu menjadi Staff pada Maret | Admin A tidak dapat membuka jadwal Januari B. |
| B Staff saat Januari lalu menjadi Admin pada Maret | A kehilangan akses ke seluruh detail B termasuk tautan Januari. |
| Tim beranggota sepuluh dengan enam libur, filter satu nama | Persentase tim tetap 60%. Hasil pencarian hanya berisi anggota yang boleh dilihat. |
| Periode resmi berakhir 25 Maret, tanggal kembali dikoreksi dari 26 ke 27 | Histori menunjukkan libur resmi sampai 25 dan realisasi sampai 26. Jangan menambah satu hari lagi pada tanggal kembali. |
| Tawaran diterima dua kali akibat jaringan lalu menjadi resmi | Satu jadwal resmi. Jika keputusan masih ditahan, tampilkan status yang sesuai. |
| Agregat terlambat setelah revisi, perangkat berpindah zona waktu | Jadwal sah tetap pada tanggal perusahaan. Angka usang tidak ditampilkan. |

## CONFIRMED · Keputusan pemilik

| ID | Aturan bisnis |
|---|---|
| TD-CAL-01 | Di Android dan browser, Staff hanya melihat jadwal sendiri pada kalender pribadi, tanpa agenda terpisah, kalender tim, timeline tim atau persentase tim. Agenda dan kalender tim tersedia bagi Admin dan Super Admin sesuai kewenangan, dengan timeline tim di browser. |
| TD-CAL-02 | Tampilkan jadwal resmi sebagai bawaan tim. Sediakan filter Pending, proyeksi dan realisasi sesuai izin. Draft serta tawaran pribadi tidak muncul di kalender tim. |
| TD-CAL-03 | Staff hanya melihat acuan pola siklus berjalan tanpa penyesuaian kredit sampai ada rencana konkret. |
| TD-CAL-04 | Batasi detail berdasarkan kewenangan sekarang serta keanggotaan dan role target pada tanggal terkait. Potong segmen dan sembunyikan histori yang tidak lagi diizinkan. |
| TD-CAL-05 | Filter anggota tidak mengubah persentase tim penuh. Sembunyikan informasi Skill yang sensitif. |
| TD-CAL-06 | Bedakan jadwal resmi, usulan perubahan dan realisasi. Simpan pembatalan dan koreksi di histori. |
| TD-CAL-07 | MVP online saja tanpa cache persisten kalender maupun ekspor ICS. Sembunyikan angka usang selama penghitungan ulang. |
