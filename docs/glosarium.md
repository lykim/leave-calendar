# Glosarium aktor dan Ubiquitous Language

Acuan untuk [cerita MVP](mvp.md), Gherkin, kontrak dan review. Gunakan istilah sesuai [bounded context pemilik](domain.md). Nama Inggris di bawah memetakan istilah bisnis ke model. Definisi merangkum aturan yang ada dan tidak menambah hak akses.

## Aktor aplikasi

Role adalah kewenangan organisasi. Aktor cerita menunjukkan siapa yang memiliki tujuan pada situasi tertentu. Satu anggota dapat menjalankan beberapa fungsi. Tuliskan role dan situasi jika keduanya memengaruhi hasil.

| Role organisasi | Lingkup | Contoh batas |
|---|---|---|
| Staff | Diri sendiri | Hanya kalender pribadi. Tidak melihat saldo, jadwal rekan atau nama pemutus. |
| Admin | Diri sendiri dan Staff tim yang menjadi kewenangannya | Dapat mengajukan untuk Staff. Tidak melihat jadwal pribadi sesama Admin. |
| Super Admin | Diri sendiri dan bawahan lintas tim | Keputusan final sesuai alur. Jadwal sesama Super Admin tetap privat. Izin khusus dikelola terpisah. |

| Aktor kontekstual | Siapa dan kapan | Batas kewenangan |
|---|---|---|
| Anggota / Member | Karyawan terdaftar di Organization | Aktif bekerja bisa belum memiliki Account aktif. |
| Penerima undangan | Anggota yang menerima Invitation | Aktivasi melalui tautan sah, tanpa pendaftaran mandiri. |
| Pengusul / pemrakarsa | Orang yang memulai permintaan | Saat Admin mengajukan atas nama Staff, Admin adalah pengusul. Hak tarik mengikuti TD-LVE-04 dan XC-02. |
| Pemilik pengajuan | Anggota yang liburnya diminta | Bisa berbeda dari pengusul. Saat Staff mengajukan sendiri, keduanya sama. |
| Pemeriksa (approver) | Admin atau Super Admin yang berwenang pada tahap tersebut | Satu keputusan sah per tahap. Delegasi sementara mengikuti TD-APR-08. |
| Penyusun simulasi (planner) | Admin untuk Staff timnya dan dirinya, atau Super Admin sesuai lingkup | Mengatur draft tidak memberikan hak melihat jadwal rekan satu role. |
| Peserta tawaran | Anggota yang menerima ScheduleOffer untuk periode tertentu | Menjawab miliknya per periode. Admin penyusun tetap menjawab tawaran sendiri. Jadwal pribadi Super Admin penyusun mengikuti pengecualian Q85. |
| Pemilik jadwal | Anggota yang memiliki LeaveSchedule resmi | Persetujuan perubahan mengikuti syarat periode miliknya. Bedakan dari pengusul amendemen. |
| Peninjau ledger | Super Admin dengan izin ledger khusus untuk kasus TD-LED-06 | Harus berbeda dari pemilik transaksi. Kasus Super Admin tunggal mengikuti TD-LED-07. |
| Pengelola akun Super Admin | Super Admin dengan izin khusus Q55a | Izin ini tidak membuka ledger atau jadwal pribadi sejawat. |

Sistem dapat mencatat keputusan otomatis atau mengirim pengingat. Pada cerita pengguna, sebut penerima manfaat. Catat tindakan sistem sebagai hasil yang diuji. Product Owner dan agent pengembangan berada di [alur kerja proyek](adr-011.md).

## Ubiquitous Language dalam percakapan

| Istilah yang dipakai | Pemilik makna | Contoh yang dapat diuji |
|---|---|---|
| Anggota, akun dan sesi (Member, Account, Session) | Organization dan Identity & Access | Logout satu sesi tidak menghapus keanggotaan. |
| Siklus kerja (WorkCycle), proyeksi (Forecast) | Work Rotation | Perkiraan Mei dapat berubah tanpa membuka siklus aktual. |
| Hak dasar, kredit libur (Leave Credit), alokasi (Allocation) | Work Rotation dan Rotation Ledger | Hak dasar 21 hari dan realisasi 14 hari menghasilkan 7 hari kredit baru saat settlement yang memenuhi syarat. |
| Pengajuan (LeaveRequest), jadwal resmi (LeaveSchedule) | Leave Management | Persetujuan tahap Admin saja belum menerbitkan jadwal Staff. |
| Persetujuan manajemen (Approval), persetujuan peserta (Consent) | Approval Workflow dan Rotation Planning | Super Admin mengesahkan rencana Admin. Peserta masih perlu menerima tiap periode independen. Consent amendemen disimpan Leave Management. |
| Draft simulasi (PlanningDraft), rencana terbit (ScheduleProposal), tawaran (ScheduleOffer) | Rotation Planning | Menyimpan draft tidak mengirim tawaran. Publikasi menghasilkan tawaran pribadi sesuai Q82–Q85. |
| Risiko Pending, pengajuan Pending | Team Availability dan Leave Management | Tawaran aktif memengaruhi risiko Pending sesuai XC-03, tetapi tidak memakai slot pengajuan Pending TD-LVE-01. |
| Tandai aman (Mark as Safe) | Team Availability | Catatan wajib. Tindakan ini tidak mengesahkan libur. |
| Ketersediaan personel (Coverage) | Team Availability | Lima dari sepuluh libur tepat 50%. Ambang bawaan baru terlampaui pada orang keenam. Cakupan pengujian kode adalah istilah terpisah di ADR-009. |
| Entri kalender (CalendarEntry), pesan (InboxItem) | Leave Calendar dan Notification | Melihat entri atau membaca pesan tidak menerima tawaran. |

Lihat [pemetaan DTO ke istilah bisnis](../contracts/glosarium.md) untuk batas HTTP.

## Contoh penulisan cerita

“Sebagai Admin yang menyusun simulasi untuk tim Alpha, saya ingin mengunci periode libur Staff A agar hitung ulang mempertahankan tanggal yang telah disepakati.”

Untuk Gherkin, cantumkan role, tim efektif, hubungan pelaku dengan objek, tahap dan izin yang relevan. Uji juga pelaku dengan role sama yang berada di luar lingkup. Jika istilah baru diperlukan, definisikan di sini dan tautkan aturan sumber sebelum cerita masuk kolom Siap.
