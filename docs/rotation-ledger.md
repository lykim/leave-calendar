# TD-04 · Rotation Ledger

## CONFIRMED · Dasar bisnis

- [XC-01](audit-lintas-konteks.md). Bedakan cadangan siklus dari cadangan khusus jadwal. Saat pembatalan sebelum mulai, lepaskan hanya cadangan khusus jadwal ke sumber asal. Bagian yang ditahan tetap diblokir.
- [Q16, Q18, Q38–Q44](aturan.md). Pisahkan kredit kerja, kredit libur, defisit kerja dan defisit libur. Kredit tidak kedaluwarsa. Admin melihat kedua kredit Staff tim sendiri dan mengusulkan pemakaian. Keputusan alokasi, konversi kerja ke libur dan penghangusan ada pada Super Admin. Catat keputusan. Staff tidak melihat saldo sendiri.
- [TD-ROT-03–05](work-rotation.md). Gunakan hak dasar dahulu. Kembalikan alokasi tak terpakai secara terpisah dari kredit baru. Bila awal kerja belum diketahui, tangguhkan perhitungan pertama. Koreksi yang membuat alokasi kekurangan saldo memerlukan penahanan dan peninjauan.
- [Q94](simulasi.md) dan [Q96](aturan.md). Setelah alokasi, hitung ulang proyeksi dan tinjau tawaran serta jadwal terkait. Jangan mengubah jadwal resmi secara otomatis. Perubahan tanggal, durasi atau pola memerlukan persetujuan ulang.

## PROPOSED · Konsensus Codex dan Claude t1

Bagian berikut merinci usulan teknis untuk menerapkan keputusan bisnis TD-LED di akhir dokumen.

### Batas model

| Model | Tanggung jawab |
|---|---|
| CreditAccount · Aggregate Root | Satu per MemberId, tetap sama ketika tim atau email berubah. Menegakkan batas saldo per jenis dan sumber. |
| CreditLot · Entity | Satu bagian kredit dengan identitas, jenis, jumlah, sumber dan urutan perolehan. Kredit hasil konversi menunjuk transaksi dan sumber asalnya. |
| Allocation · Entity | Menghubungkan bagian kredit yang dicadangkan dengan siklus tujuan. Menyimpan rincian agar sisa kembali ke sumber yang tepat. |
| Deficit · Entity | Kekurangan aktual per jenis dan siklus. Simpan jumlah awal, penyelesaian dan sisa. |
| LedgerEntry · Catatan tetap | ID transaksi dan baris, jenis, jumlah hari, sumber, tujuan, referensi pembalik, pelaku, alasan, waktu dan versi. Koreksi menambah baris baru. |
| CreditAdjustmentRequest · Aggregate Root | Usulan, keputusan dan alasan. Status dapat berupa diajukan, perlu revisi, ditahan, disetujui, ditolak atau ditarik. |
| LedgerPolicy · Domain Policy | Menilai kewenangan terkini, pemilihan sumber dan kebutuhan peninjauan independen. |

Work Rotation menghitung hasil siklus. Ledger memeriksa dan membukukan hasilnya. Saldo tampilan dapat dibangun ulang dari jurnal. Draft simulasi hanya membaca proyeksi dan tidak memindahkan saldo.

### Transaksi dan batas konsistensi

1. Admin mengajukan usulan untuk Staff timnya tanpa memesan saldo. Tampilkan potensi persaingan antarusulan. Periksa kembali kewenangan, sumber, siklus dan saldo saat keputusan dibuat. Jika kurang, minta revisi tanpa menyetujui sebagian secara diam-diam.
2. Saat Super Admin menyetujui alokasi, pindahkan kredit tersedia ke cadangan siklus menurut sumber tertua yang masih bebas (FIFO). Jika tanggal sama, gunakan urutan pembukuan. Kredit kerja yang dicadangkan tidak boleh melebihi target dasar kerja siklus tujuan.
3. Saat settlement, pindahkan cadangan terpakai ke pemakaian final menurut urutan sumber. Pulihkan sisa ke sumber yang sama. Catat kredit baru dan defisit di baris tersendiri. Bila libur batal sebelum mulai, lepaskan cadangan khusus libur tersebut tanpa settlement. Kredit yang sedang ditahan tetap tidak tersedia sampai peninjauan selesai.
4. Konversi membutuhkan jumlah hari kerja masuk dan hari libur keluar yang positif dan eksplisit. Debit kredit kerja dan terbitkan kredit libur baru dalam satu transaksi. Konversi saja tidak mengalokasikan libur ke siklus. Jangan menjumlahkan kedua satuan menjadi satu saldo.
5. Hanya kredit bebas dapat dihanguskan. Defisit tetap terbuka sampai keputusan terpisah memakai kredit sejenis atau pembebasan beralasan. Jangan otomatis mengurangi kredit dari siklus berikutnya.

Simpan keputusan dan seluruh dampak saldo secara atomik. Gunakan DecisionId sekali per tindakan manual dan pasangan CycleId serta revisi untuk settlement. Pengiriman ulang dengan isi sama mengembalikan hasil sebelumnya. Tolak isi berbeda dengan kunci sama. Jangan terapkan revisi lama setelah revisi baru. Periksa versi akun saat dua keputusan bersaing agar saldo bebas tidak negatif.

Contoh dua usulan masing-masing 5 hari terhadap saldo 7. Setelah satu disetujui, saldo bebas 2. Usulan kedua perlu revisi. Mengulangi keputusan pertama tidak mengurangi saldo lagi.

### Koreksi yang sudah menyentuh transaksi lain

Balikkan bagian bebas dari sumber yang dikoreksi terlebih dahulu. Bila penurunan melebihi bagian bebas, catat selisih yang belum tertutup pada sumber. Telusuri transaksi turunannya. Tahan hanya bagian terkait yang masih dapat digunakan. Penahanan merupakan pembatasan akses terhadap saldo yang ada, bukan penambahan saldo. Pertahankan histori pemakaian aktual dan jadwal resmi.

| Langkah | Kredit kerja W1 | Kredit libur L1 |
|---|---|---|
| Hasil siklus | 7 bebas | 0 |
| Konversi contoh 4 menjadi 3 | 3 bebas, 4 dikonversi | 3 bebas |
| Alokasi ke siklus berikutnya | 3 bebas | 3 dicadangkan |
| Sumber W1 dikoreksi dari 7 ke 2 | Balikkan 3 bebas. Selisih 2 hari kerja | Tahan cadangan 3 untuk review |

Selisih hanya dicatat sekali dalam hari kerja. Jangan otomatis menerjemahkannya menjadi defisit libur. Jika 2 dari 3 hari libur telah terpakai, pertahankan fakta 2 hari itu dan tahan hanya 1 yang tersisa. Sumber lain tetap tersedia.

Super Admin meninjau pilihan penggantian dengan kredit kerja lain, revisi konversi yang masih dapat disesuaikan, atau pencatatan eksplisit sebagai defisit kerja. Tutup selisih dan lepas penahanan terkait dalam satu keputusan yang dapat ditelusuri. Jika perlu mengubah jadwal resmi, ikuti alur amendemen.

### Privasi dan kewenangan

- Akses Admin mengikuti tim efektif. Perpindahan tim tidak memindahkan saldo ke akun baru. Jangan tampilkan saldo Staff melalui endpoint pribadi, notifikasi atau rincian perhitungan simulasi.
- Keputusan kredit pribadi berbeda dari auto approval pengajuan libur Super Admin. Transaksi manual pribadi mencakup alokasi, konversi, penghangusan, koreksi dan pembebasan defisit.
- Bila ada beberapa Super Admin aktif, satu peninjau aktif berizin cukup. Jika satu-satunya peninjau adalah pemilik transaksi, tahan transaksi sampai Super Admin lain yang berizin dapat meninjaunya. Periksa kembali kewenangan secara atomik saat memutuskan. Pencabutan izin tidak boleh memicu persetujuan otomatis.
- Jika hanya ada satu Super Admin aktif, ia boleh memutuskan sendiri dengan alasan wajib dan audit khusus. Jangan mengalihkan otomatis transaksi yang sudah ditahan ke jalur ini.
- Peninjau lintas Super Admin hanya melihat jenis, jumlah dan referensi samaran. Sembunyikan nama, tanggal libur, identitas siklus dan catatan pribadi. Angka tetap berpotensi mengungkap identitas dalam kelompok kecil. Persetujuan atas risiko agregat tim pada Q53 tidak otomatis berlaku di sini.

### Kontrak dan pengujian

CreditAccountRepository menyimpan perubahan dengan pemeriksaan versi. AdjustmentRequestRepository memuat keputusan. Organization memasok kewenangan efektif. Publikasikan CreditAllocated, AllocationReleased, CreditConverted, CreditForfeited, SettlementPosted, CorrectionReviewRequired dan DeficitResolved setelah transaksi berhasil. Penerima memproses setiap kejadian sekali secara logis.

| Uji penerimaan | Hasil |
|---|---|
| Hak 21, alokasi 7, libur aktual 14 | Pulihkan 7 lama dan catat 7 baru. Pengulangan settlement tidak mengubah hasil. |
| Konversi gagal setelah debit | Kedua sisi dibatalkan. Tidak ada kredit yang hilang. |
| Penghangusan atas saldo cadangan | Tolak, tanpa perubahan jadwal atau saldo. |
| Sumber dikoreksi sesudah konversi | Hanya cabang terkait ditahan. Selisih tidak dibukukan dua kali. |
| Izin reviewer dicabut saat keputusan pribadi tertunda | Periksa ulang kewenangan. Tahan bila peninjau yang memenuhi syarat tidak cukup. |
| Dua Super Admin aktif, hanya A berizin meninjau | A dapat memutuskan transaksi B. Transaksi A menunggu peninjau lain yang berizin. |
| A satu-satunya Super Admin aktif | A dapat memutuskan transaksi pribadi dengan alasan wajib dan audit khusus. |

## CONFIRMED · Keputusan pemilik

| ID | Aturan bisnis |
|---|---|
| TD-LED-01 | Usulan Admin belum mencadangkan saldo. Saat disetujui, pakai sumber tertua yang tersedia per jenis. |
| TD-LED-02 | Konversi menggunakan dua jumlah hari bulat eksplisit tanpa rasio wajib. Berikan warning jika melampaui pedoman yang dikonfigurasi. |
| TD-LED-03 | Hanya saldo bebas boleh dihanguskan. Pembatalan sebelum libur melepaskan cadangan terkait ke sumber asal kecuali sedang ditahan. |
| TD-LED-04 | Tutup defisit hanya melalui keputusan Super Admin dengan kredit sejenis atau pembebasan beralasan. |
| TD-LED-05 | Selisih koreksi tetap terpisah sampai diputuskan. Tahan hanya sumber dan turunan terdampak, pertahankan pemakaian aktual. |
| TD-LED-06 | Bila ada beberapa Super Admin aktif, cukup satu peninjau aktif dengan izin khusus ledger. Peninjau harus berbeda dari pemilik transaksi dan hanya melihat rincian terbatas. |
| TD-LED-07 | Bila hanya satu Super Admin aktif, izinkan keputusan pribadi dengan alasan wajib dan audit khusus. |
