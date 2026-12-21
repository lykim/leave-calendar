# Pemetaan kontrak ke bahasa domain

Rujukan bersama [OpenAPI](openapi.json) dan [glosarium](../docs/glosarium.md). Perbarui pemetaan ketika menambah operasi atau mengubah makna data.

| Operasi atau DTO | Makna | Pemeriksaan |
|---|---|---|
| getMyOfficialCalendar | Kalender resmi pribadi pengguna yang sedang masuk | Identitas berasal dari sesi. Dua pengguna pada bulan sama hanya menerima jadwal sendiri. |
| PersonalMonth.month | Bulan kalender perusahaan | Tetap sama saat zona perangkat berubah. |
| PersonalMonth.items | Daftar jadwal resmi pribadi yang beririsan dengan bulan | Kosong bila tak ada hasil. Tidak menyertakan Pending, tawaran dan draft. |
| PersonalSchedule.scheduleId | Referensi LeaveSchedule | Jangan gunakan ID pengajuan atau tawaran. |
| PersonalSchedule.startDate dan endDate | Tanggal asli inklusif | Jadwal lintas bulan tidak dipotong pada respons ini. |

Uji bentuk respons pada kontrak dan makna melalui [skenario kalender](../docs/examples/kalender-pribadi.feature) saat server tersedia.
