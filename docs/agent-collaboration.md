# Agent Collaboration Model

**Revisi 4 · 22 Desember 2026** · [ADR-011](adr-011.md) tetap berlaku. Pilihan model dan jumlah sesi masih berupa usulan.

## CONFIRMED · Kedudukan T1 dan T2

T1 (Claude) dan T2 (Codex) berkedudukan sejajar. T1 memimpin keputusan teknis dan koordinasi pelaksanaan. T2 menjaga kesesuaian kebutuhan bisnis, user story dan acceptance criteria dengan keputusan Product Owner (PO). Keduanya dapat berdiskusi langsung dengan PO.

Untuk keputusan yang memengaruhi rancangan teknis sekaligus perilaku produk, T1 dan T2 menguji opsi terhadap aturan dan contoh kasus sampai mencapai konsensus. Kewenangan koordinasi T1 tidak memberi hak untuk mengubah kebutuhan bisnis sepihak. T2 juga tidak dapat menetapkan solusi teknis sepihak. Jika perbedaan berdampak pada kebijakan produk dan belum terselesaikan, sampaikan opsi, bukti dan konsekuensinya kepada PO untuk diputuskan.

## CONFIRMED · Perubahan sensitif, batas konsensus dan penghentian agent

Disetujui PO pada 22 Desember 2026 setelah konsensus T1 dan T2.

### Perubahan sensitif

Perubahan berikut memerlukan QA independen sebelum kartu berstatus Siap. Koreksi deskripsi dan contoh nonmaterial dikecualikan.

- Privasi, otorisasi, role, permission dan lingkup akses.
- Authentication, session dan siklus kredensial.
- Invariant bisnis dan perhitungan rotasi.
- Approval, consent dan delegasi kewenangan.
- Transaksi, locking, concurrency dan idempotency.
- Ledger, saldo, kredit dan defisit.
- Penerbitan, perubahan dan pembatalan jadwal resmi.
- Perubahan kontrak OpenAPI yang berdampak pada perilaku, kompatibilitas atau keamanan.
- Migrasi skema dan transformasi data.
- Domain event dan outbox yang menghasilkan efek bisnis.

### Batas putaran konsensus

- Satu putaran adalah satu pasang argumen T1 dan T2 atas isu yang sama. Setiap putaran wajib membawa argumen, counterexample atau bukti baru.
- Tiga putaran menjadi titik evaluasi. Putaran keempat sampai ketujuh hanya dilanjutkan bila ada bukti atau argumen baru. Jika diskusi berulang tanpa kemajuan, eskalasi lebih awal.
- Tujuh putaran adalah batas maksimal per isu. Setelah itu tandai BLOCKED dan eskalasikan ke PO dengan opsi, konsekuensi dan rekomendasi masing-masing.
- Isu yang membutuhkan kebijakan bisnis baru langsung dieskalasikan ke PO tanpa menunggu batas putaran.

### Penghentian agent

- Hanya PO dan T1 berhak menghentikan agent lain. PO dapat meminta T1 menghentikan agent tertentu.
- T1 menghentikan agent yang dijalankannya sendiri atau yang diminta PO secara eksplisit. T2 mengajukan permintaan penghentian melalui T1 atau PO.
- Setiap penghentian dicatat pada kartu Kanban terkait beserta alasannya.

## PROPOSED · Rincian pembagian tanggung jawab

Gunakan Kanban sebagai catatan pekerjaan dan t1 sebagai koordinator. Laporan kepada Product Owner (PO) melalui t1 untuk koordinasi rutin. Keputusan bisnis, prioritas, cakupan dan penerimaan tetap di tangan PO. [Aktor produk](glosarium.md) terpisah dari peran proyek.

| ID | Penugasan | Tanggung jawab dan batas |
|---|---|---|
| ACM-01 | t1 Claude · Solution Architect, Technical Lead dan Orchestrator | Rencanakan dependensi, pemilik berkas, urutan integrasi dan tugas paralel. Kelola hambatan dan laporan. Tidak memutuskan sendiri kelulusan rencananya. |
| ACM-02 | t2 Codex · Business Analyst | Susun PBI, cerita, Gherkin, data dan kasus negatif. Uji kembali usulan teknis t1 terhadap tujuan produk dan aturan TD. |
| ACM-03 | t1 · pemilik teknis kontrak | Tulis OpenAPI dan panduan CLAUDE.md. t2 memeriksa makna dan contoh. Tinjau perubahan kontrak bersama sebelum membangkitkan ulang client dan mock. |
| ACM-04 | Claude BE dan FE | Kerjakan kode dan tes lokal dari revisi kontrak yang disepakati. Replikasi hanya pada tugas yang dapat diintegrasikan terpisah. |
| ACM-05 | QA dan reviewer independen | Susun uji tandingan, verifikasi AC terhadap aturan sumber dan periksa implementasi. Jangan mengedit artefak yang sedang dinilai. Jika mengambil alih perbaikan, alihkan review ke pihak lain. |
| ACM-06 | UI/UX | Periksa desain sebelum Siap dan interaksi hasil implementasi pada setiap cerita UI. Spesialis dipanggil sesuai risiko. |
| ACM-07 | Herdr dan Git | t1 menugaskan lewat terminal atau subagent, mencatat checkpoint dan mengoordinasikan worktree. Uji kemampuan dahulu pada Sprint 0. |

## Alur kartu

1. t2 membuat cerita dan contoh data. t1 menguji kelayakan, membagi tugas dan menyusun usulan kontrak. Catat ketidaksepakatan, contoh yang membedakan dua pilihan, dan keputusan akhir. Bila perlu aturan baru, bawa ke PO.
2. Sebelum Siap, periksa rencana dan AC silang. Untuk perubahan sensitif minta QA independen menyusun kasus yang mungkin terlewat. Kunci revisi kontrak dan tuliskan penanggung jawab tiap bagian. Hindari instruksi yang saling bertentangan dengan ADR.
3. t1 menyiapkan tugas sempit berisi tujuan, referensi TD dan ADR, dependensi, batas file, operasi yang boleh diubah, perintah uji dan bukti selesai. Gunakan CLAUDE.md untuk aturan stabil. Simpan kebijakan lintas model di docs agar bisa dirujuk Codex. Hindari menyalin seluruh dokumen ke setiap prompt.
4. BE dan FE mengerjakan bagian masing-masing. Mereka boleh berdiskusi langsung. Perubahan kontrak kembali ke t1. Setiap pelaksana memiliki branch dan worktree saat menyunting paralel. Serialkan migrasi dan perubahan file bersama. Jika tidak ada pekerjaan independen, jangan tambah replika.
5. QA meninjau tiap kartu saat siap diverifikasi. Pakai revisi dasar, diff, AC, tes dan dampak pada pemanggil sesuai [ADR-011](adr-011.md). Gunakan [paket review](sprint-template.md). Kembalikan temuan ke kartu awal. Jalankan pemeriksaan berat hanya menjelang Sprint Review sesuai [ADR-009](adr-009.md).
6. Setelah restart, cocokkan kandidat di Git dengan checkpoint, temuan terbuka dan identitas sesi. Jangan menjalankan ulang pekerjaan hanya karena balasan chat hilang.

## Model dan penggunaan kuota

| Fungsi | Kandidat awal | Kapan menyesuaikan |
|---|---|---|
| t1 | Claude Fable 5.1 sebagaimana terlihat di sesi aktif | Pertimbangkan Opus untuk koordinasi dan desain rutin bila konsumsi tinggi. Ringkas laporan dari pelaksana. |
| t2 | Codex GPT-6.2 Sol untuk penyusunan rutin, GPT-6.3 Astra untuk konflik domain | Pilih dari model yang benar-benar tersedia pada sesi. |
| BE dan FE | Claude Sonnet untuk implementasi terarah | Haiku untuk pekerjaan mekanis terisolasi. Eskalasi desain transaksi, keamanan atau masalah berulang ke t1. |
| QA | Sesi Codex GPT-6.3 Astra independen saat dibutuhkan | Claude Opus di sesi terpisah sebagai alternatif. t2 dapat menguji perubahan kecil tanpa perubahan izin, transaksi atau kontrak bila AC sudah diperiksa pihak lain dan t2 tidak menilai karyanya sendiri. |

Bandingkan penggunaan kuota, waktu tunggu, temuan yang lolos dan jumlah perbaikan per cerita yang diterima. Beberapa sesi Claude memakai anggaran langganan yang sama. Catat model aktual karena alias dapat berubah. Ketersediaan alias tidak membuktikan hak akses atau biaya efektif.

## UI/UX tanpa agent permanen

- Sebelum Siap, t2 merumuskan tujuan pengguna dan keadaan kosong, memuat, gagal, akses ditolak serta aksi berisiko. FE mengusulkan sketsa, tata letak dan interaksi. t1 memeriksa kelayakan. Libatkan spesialis sebelum implementasi untuk fondasi visual, timeline, simulasi, perubahan bersama atau alur yang ambigu.
- Saat Verifikasi, reviewer memakai build, tangkapan layar dan uji interaksi. Uji keyboard, fokus, TalkBack, tombol Back, perubahan ukuran, pergantian tanggal, status tanpa bergantung warna serta pencabutan akses. Periksa browser sempit dan tablet Android terhadap TD-CAL-01. Gunakan data sintetis.
- Plugin frontend-design terdaftar pada instalasi Claude yang diperiksa. Pastikan tersedia pada sesi FE baru. Validasi hasil menggunakan [ADR-005](adr-005.md). Jika temuan usability berulang, pertimbangkan reviewer UX khusus.

## Eksperimen Herdr pada Sprint 0

1. Pastikan repository Git dan commit dasar tersedia. Pada pemeriksaan awal Calendar belum memiliki direktori .git. Buat satu worktree uji saat eksekusi telah dimulai.
2. Dari t1, gunakan hc run dengan opsi --bg, --name dan --cwd untuk satu sesi Claude Sonnet pada worktree tersebut. Nama atau ID aktual harus dicatat dari hc ls. Jangan mengasumsikan nomor terminal. Bedakan terminal mandiri dari subagent yang hasilnya kembali ke sesi t1.
3. Beri tugas baca kecil. Verifikasi model efektif, autentikasi, prompt izin, lokasi kerja, pengiriman tugas dan laporan kembali melalui hc send/read/wait. Catat kondisi terblokir jika sesi baru memerlukan tindakan manusia. Jangan menyetujui prompt secara otomatis.
4. Uji checkpoint, restart, pengulangan tugas tanpa duplikasi dan penghentian sesi uji. Tambah pelaksana kedua hanya setelah sesi pertama terbukti. Ukur biaya koordinasi dan waktu integrasi sebelum menambah replika.
5. t2 tetap berkomunikasi melalui prefiks read t1 dan send t1 yang sudah diizinkan. Tidak perlu memperluas izin ke perintah peluncuran program atau seluruh terminal. Periksa kembali identitas t1 setelah perubahan workspace.

Referensi operasional meliputi [Herdr CLI](https://github.com/herdrdev/herdr-core/blob/master/docs/commands.md), [Claude Code models](https://code.claude.com/docs/en/model-config), [subagents](https://code.claude.com/docs/en/sub-agents), [Codex models](https://developers.openai.com/codex/models) dan [Codex rules](https://developers.openai.com/codex/rules).
