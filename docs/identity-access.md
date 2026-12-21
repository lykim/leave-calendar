# TD-02 · Identity & Access

## CONFIRMED · Dasar bisnis

Mengikuti [aturan perusahaan](aturan.md) dan [TD-ORG](organization.md). Email unik untuk seluruh karyawan. Atasan mengundang via email, tanpa pendaftaran mandiri. Hanya Super Admin dengan izin khusus dapat membuat atau menonaktifkan Super Admin lain. Izin mengelola akun tidak membuka jadwal pribadi rekan satu role atau atasan.

### Keputusan akses dan autentikasi

| ID | Keputusan |
|---|---|
| TD-IAM-01 | Pengguna masuk dengan email dan kata sandi. |
| TD-IAM-02 | Undangan berlaku 72 jam. |
| TD-IAM-03 | Tautan reset kata sandi berlaku 30 menit. |
| TD-IAM-04 | Pengguna dapat mengganti email sendiri setelah melakukan autentikasi ulang dan memverifikasi alamat baru. |
| TD-IAM-05 | Pengguna dapat masuk di beberapa perangkat sekaligus. |
| TD-IAM-06 | Pengguna dapat melihat daftar perangkat dengan sesi aktif dan mengakhiri sesi di perangkat lain. |
| TD-IAM-07 | Super Admin tidak wajib menggunakan autentikasi dua faktor (2FA). |
| TD-IAM-08 | Admin tidak wajib menggunakan 2FA. |
| TD-IAM-09 | Staff tidak wajib menggunakan 2FA. |
| TD-IAM-10 | Login melalui Google atau Microsoft di luar cakupan MVP. |
| TD-IAM-11 | Anggota aktif dalam organisasi tetap diperhitungkan dalam rotasi dan ketersediaan tim meski belum mengaktifkan akun. Ketentuan penugasan Super Admin pada Q97 tetap berlaku. |

## PROPOSED · Konsensus Codex dan Claude t1

Rancangan teknis di bawah merupakan usulan untuk menerapkan keputusan di atas.

### Batas model

| Pemilik | Tanggung jawab |
|---|---|
| Organization | MemberId stabil, status anggota, role, tim efektif dan izin khusus. Anggota dapat aktif bekerja meski belum punya akun. |
| Identity & Access | Undangan, kepemilikan email, autentikasi, pemulihan akun dan pencabutan sesi. |
| Context pemilik data | Memutuskan akses terhadap tindakan dan objek spesifik berdasarkan kewenangan terkini, termasuk daftar, detail, agregat dan simulasi. |
| Notification | Mengirim pemberitahuan. Isi push tidak memuat tanggal atau nama pihak lain. Periksa akses lagi saat penerima membuka detail. |

### Model dan perilaku

| Model | Identitas dan data utama | Perilaku |
|---|---|---|
| Account · Aggregate Root | AccountId, MemberId unik, email terverifikasi, status akses | Ganti email, reset kredensial, nonaktifkan akses, cabut semua sesi |
| Invitation · Aggregate Root | InvitationId, MemberId, email, pengundang, role dan tim tujuan bila berlaku, versi penetapan, batas waktu | Terbitkan, kirim ulang, batalkan, terima |
| Session · Entitas akses | SessionId, AccountId, batas waktu, status pencabutan | Keluar dari satu sesi atau semua perangkat |
| EmailAddress · Value Object | Alamat asli dan nilai pembanding | Pangkas spasi luar, abaikan kapitalisasi, pertahankan titik dan tanda plus |
| EmailRegistry · Kontrak penyimpanan | Satu klaim per alamat ternormalisasi, pemilik dan masa reservasi | Pesan, konversi reservasi menjadi kepemilikan, lepas hanya reservasi milik proses terkait |

### Undangan dan aktivasi

1. Atasan memilih Member aktif dalam kewenangannya. Admin hanya dapat mengundang Staff tim sendiri. Tolak anggota nonaktif atau yang sudah memiliki akun.
2. Reservasi alamat secara atomik bersama pembuatan undangan Pending. Undangan, akun termasuk nonaktif, dan perubahan email memakai aturan keunikan yang sama. Hanya satu reservasi yang dapat menang.
3. Kirim tautan sekali pakai dengan batas waktu. Kirim ulang membatalkan token lama. Pembatalan atau kedaluwarsa melepas reservasi terkait. Jangan simpan token mentah di log atau histori bisnis.
4. Saat diterima, periksa lagi token, versi undangan, pemilik reservasi, status anggota serta role dan tim tujuan yang masih berlaku. Perpindahan pengundang saja tidak membatalkan undangan. Jika penetapan target berubah, minta undangan baru. Undangan tidak mengaktifkan kembali anggota nonaktif.
5. Dalam satu transaksi, buat akun terverifikasi, ubah reservasi menjadi kepemilikan dan tandai undangan Accepted. Dua klik serentak menghasilkan maksimal satu akun. Kegagalan pengiriman email dapat ditangani dengan kirim ulang tanpa menggandakan anggota.

### Perubahan email dan pemulihan

Minta autentikasi ulang sebelum perubahan sensitif. Reservasi email baru berbatas waktu. Pertahankan alamat lama sampai alamat baru terverifikasi. Saat berhasil, pertahankan MemberId dan histori, cabut seluruh sesi dan beri tahu pemilik melalui alamat lama. Lepaskan reservasi baru bila kedaluwarsa. Jangan mendaur ulang alamat akun secara otomatis.

Permintaan pemulihan memberi respons umum agar status akun tidak terungkap. Gunakan token sekali pakai berbatas waktu, batasi percobaan, dan cabut seluruh sesi setelah reset berhasil. Pemulihan tidak dapat mengaktifkan akun yang dinonaktifkan.

### Sesi dan perubahan kewenangan

Android dan browser memiliki sesi terpisah. Logout biasa menutup sesi saat ini. Penonaktifan anggota atau akun, perubahan email yang selesai dan reset kredensial membatalkan semua sesi. Aktivasi kembali tidak menghidupkan sesi lama.

Server memeriksa sesi, status anggota dan kewenangan efektif pada setiap permintaan. Jangan simpan role atau tim sebagai dasar otorisasi di token. Tolak jika kewenangan tidak dapat dipastikan. Periksa lagi sebelum menyimpan keputusan sensitif. Perubahan role, izin atau tim langsung berlaku tanpa memaksa login ulang. Saat akses dicabut, hentikan tampilan data terkait dan muat ulang lingkup yang sah. Hindari cache persisten jadwal sensitif. Data yang sudah terlihat saat perangkat offline tidak dapat ditarik seketika.

Q53 mengizinkan angka agregat tim. Saat Super Admin ikut dalam perhitungan sesuai Q97, aturan privasi Q1–Q4 tetap melindungi jadwal pribadinya. Hak membaca draft bersama mengikuti Q95.

### Kelangsungan administrasi

Siapkan Super Admin pertama dengan izin pengelolaan melalui proses awal satu kali tanpa kredensial default. Selanjutnya hanya Super Admin berizin boleh memberikan izin khusus secara eksplisit kepada Super Admin aktif lain. Undangan biasa tidak memberikan izin itu.

Setelah inisialisasi, selalu sisakan minimal satu Super Admin dengan anggota aktif, akun aktif dan izin pengelolaan. Serialkan perubahan yang memengaruhi syarat ini, termasuk pencabutan izin, perubahan role dan penonaktifan diri. Catat pelaku, sasaran, waktu dan hasil tanpa rahasia autentikasi.

### Kontrak aplikasi dan kejadian

| Use case | Kontrak yang diperlukan | Kejadian setelah perubahan berhasil |
|---|---|---|
| Undang atau terima | OrganizationAccess, InvitationRepository, EmailRegistry, AccountRepository | InvitationIssued, AccountActivated |
| Ganti email | EmailRegistry, AccountRepository, SessionStore | EmailChanged, SessionsRevoked |
| Cabut akses | OrganizationAccess, AccountRepository, SessionStore | AccountDisabled, SessionsRevoked |

Gunakan event untuk pemberitahuan dan audit. Pemeriksaan izin kritis harus berlaku saat transaksi selesai, tanpa menunggu pengiriman event.

### Uji penerimaan Android dan browser

| Kasus | Hasil yang diharapkan |
|---|---|
| Undangan dan ganti email berebut alamat yang sama dengan kapitalisasi berbeda | Tepat satu berhasil memesan alamat. Kedaluwarsa proses lama tidak melepas reservasi baru. |
| Admin pengundang pindah, target tetap | Undangan tetap berlaku. Bila target pindah atau nonaktif sebelum aktivasi, tolak tautan lama. |
| Undangan dikirim ulang | Tautan lama gagal. Tautan baru hanya dapat digunakan sekali. |
| Admin membuka jadwal Alpha lalu pindah ke Bravo | Permintaan berikutnya ke objek Alpha ditolak. Data lama dibersihkan, akses Bravo mengikuti penetapan baru. |
| Super Admin bertugas di Alpha | Admin Alpha melihat dampak agregat tanpa detail jadwal Super Admin. |
| Logout di Android lalu reset kredensial | Browser tetap aktif setelah logout Android, lalu kehilangan akses setelah reset. |
| Dua Super Admin terakhir saling mencabut izin bersamaan | Maksimal satu pencabutan berhasil. Pemegang izin terakhir tidak dapat menonaktifkan diri. |

### Rujukan teknis

Pedoman OWASP untuk [otorisasi per permintaan](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [autentikasi ulang](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html) dan [pemulihan akun](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html).
