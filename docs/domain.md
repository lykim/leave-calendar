# Peta domain dan subdomain

Lihat [aktor dan Ubiquitous Language](glosarium.md) serta [Context Map](context-map.md).

## PROPOSED · Klasifikasi subdomain

Subdomain menjelaskan masalah bisnis. Bounded context menetapkan batas model yang menyelesaikannya. Pemetaan satu per satu di bawah adalah pilihan desain Calendar. Sepuluh modul mengikuti ADR-001. Klasifikasi strategis dapat ditinjau kembali.

- Core membedakan aturan rotasi, libur dan keputusan operasional perusahaan.
- Supporting mendukung penerapan aturan tersebut melalui organisasi dan tampilan.
- Generic mencakup kemampuan umum seperti login dan pengiriman pesan.

| Subdomain bisnis | Bounded context | Jenis | Istilah dan tanggung jawab |
|---|---|---|---|
| Identitas dan akses | Identity & Access | Generic | Account adalah identitas login. Invitation mengaktifkan akses. IAM memeriksa izin yang ditetapkan Organization. |
| Struktur dan penugasan personel | Organization | Supporting | Member adalah anggota perusahaan. Team menentukan lingkup. Role dan Permission menentukan kewenangan. Skill adalah keahlian operasional. |
| Perhitungan rotasi kerja | Work Rotation | Core | RotationPattern menentukan durasi kerja dan libur. WorkCycle adalah satu siklus. Forecast memproyeksikan tanggal. Settlement membandingkan periode aktual dengan ketentuan. |
| Pembukuan kredit dan defisit | Rotation Ledger | Core | Work Credit dan Work Deficit mencatat kelebihan dan kekurangan kerja. Leave Credit dan Leave Deficit mencatat sisa dan kelebihan penggunaan libur. Allocation memakai kredit, Conversion mengubah jenis, Forfeiture menghanguskan kredit. |
| Pengelolaan libur | Leave Management | Core | LeaveRequest adalah permohonan libur. LeaveSchedule adalah jadwal sah. Amendment mengusulkan revisi. ScheduleChangeSet mengelompokkan perubahan saling bergantung, termasuk pertukaran. |
| Persetujuan bertingkat | Approval Workflow | Core | Approval adalah keputusan pihak berwenang. ApprovalStep adalah tahap keputusan. Override melewati tahap Admin. |
| Penilaian ketersediaan tim | Team Availability | Core | Coverage adalah jumlah personel tersedia secara keseluruhan atau per keahlian. Libur berdekatan memiliki jeda 0–3 hari kosong antaranggota secara default ([TD-AVL-04](team-availability.md)). OperationalWarning adalah peringatan risiko. Mark as Safe mencatat penilaian risiko. |
| Perencanaan rotasi | Rotation Planning | Core | PlanningDraft adalah draft. Locked Assignment dipertahankan saat hitung ulang. ScheduleProposal adalah rencana terbit. ScheduleOffer menawarkan satu periode kepada satu peserta. Consent adalah persetujuan peserta. |
| Penyajian kalender | Leave Calendar | Supporting | CalendarEntry adalah tampilan jadwal yang difilter sesuai kewenangan. Bedakan forecast, pengajuan, jadwal sah dan realisasi. |
| Penyampaian pemberitahuan | Notification | Generic | Notification menyampaikan undangan, permintaan keputusan, tawaran, pengingat dan hasil. |

## Aliran informasi

- Identity menyediakan identitas. Organization menyediakan lingkup anggota untuk setiap pemeriksaan akses, termasuk detail, agregasi dan notifikasi.
- Work Rotation mengirim hasil settlement ke Rotation Ledger. Hanya keputusan alokasi yang sah memengaruhi perhitungan berikutnya.
- Rotation Planning membaca proyeksi, jadwal dan komposisi tim. Team Availability menilai dampak. Approval Workflow mengesahkan rencana Admin sebelum publikasi.
- Penerimaan tawaran diteruskan ke Leave Management untuk penerapan. Calendar membaca jadwal resmi dari sana. Notification mengirim hasil tanpa membuka identitas yang dibatasi.

## Arsitektur backend

[ADR-001](adr-001.md) menetapkan modular monolith dengan satu basis data transaksional. [ADR-002](adr-002.md) menetapkan kontrak HTTP bersama dan struktur backend core, adapters dan launchers. [ADR-003](adr-003.md) menetapkan PostgreSQL dengan target VPS 2 GB dan batas 4 GB RAM.

## OPEN · Parameter operasional

Nama zona waktu perusahaan dan kebutuhan minimum per keahlian belum ditentukan. Jadwal pengingat mengikuti [TD-NTF-05 dan TD-NTF-06](notification.md). Jika histori awal kosong, tampilkan proyeksi yang belum dapat dihitung secara eksplisit.
