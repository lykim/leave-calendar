# Context Map · Calendar

**PROPOSED** · Peta hubungan sepuluh bounded context berdasarkan [subdomain](domain.md) dan [audit arsitektur](audit-arsitektur.md).

Panah menunjukkan arah penyedia fakta atau keputusan (upstream) menuju pengguna (downstream). Peta ini tidak menentukan urutan panggilan program. Aliran balik pada waktu berbeda dikoordinasikan oleh flows atau event sesuai ADR-002 dan ADR-007. Impor kode melingkar tetap dilarang.

```mermaid
flowchart LR
    O["Organization"] -->|Member dan izin| I["Identity & Access"]
    O -->|Tim dan Skill efektif| A["Team Availability"]
    O -->|Lingkup pelaku| W["Approval Workflow"]
    R["Work Rotation"] -->|Settlement| D["Rotation Ledger"]
    D -->|Alokasi sah| R
    R -->|Forecast| P["Rotation Planning"]
    R -->|Proyeksi| A
    L["Leave Management"] -->|Jadwal dan pengajuan| A
    P -->|Tawaran aktif| A
    A -->|Penilaian risiko| W
    A -->|Dampak kandidat| P
    W -->|Pengesahan versi| P
    W -->|Keputusan manajemen| L
    P -->|Tawaran diterima| L
    L -->|Jadwal resmi| R
    L -->|Jadwal| C["Leave Calendar"]
    R -->|Realisasi| C
    A -->|Agregat| C
    P -->|Tawaran pribadi| C
    I -->|Undangan| N["Notification"]
    W -->|Tugas| N
    P -->|Tawaran| N
    L -->|Hasil| N
    A -->|Peringatan| N
```

## Arti hubungan dan batas tanggung jawab

| Penyedia → pengguna | Kontrak dan batas |
|---|---|
| Organization dan Identity & Access → semua operasi terproteksi | IAM memeriksa akun dan sesi. Organization memberikan fakta role, tim dan izin efektif. Setiap modul menilai hak atas objeknya. Hubungan transversal ini digambar sebagian agar peta terbaca. |
| Work Rotation ↔ Rotation Ledger | Rotation menghitung hasil. Ledger membukukan sekali per siklus dan revisi. Alokasi sah menjadi masukan perhitungan berikutnya. |
| Leave Management dan Rotation Planning → Team Availability | Fakta waktu, perubahan dan tawaran aktif menjadi masukan. Availability menghitung dampak tanpa mengambil alih kepemilikan jadwal. |
| Team Availability → Approval Workflow dan Rotation Planning | Gunakan kontrak baca sinkron untuk mengevaluasi kandidat. Approval memutuskan sesuai tahap. Planning menyusun alternatif. |
| Approval Workflow → Rotation Planning → Leave Management | Pengesahan rencana Admin mengizinkan publikasi. Respons per periode menentukan penerapan. Leave menjaga benturan dan perubahan bersama. Q85 ditangani dalam transaksi publikasi. |
| Leave Management → Work Rotation | Jadwal resmi menjadi acuan. Perhitungan akhir menggunakan realisasi. |
| Sumber jadwal, tawaran, kapasitas dan realisasi → Leave Calendar | Kontrak baca sesuai penonton. Kalender tidak menyimpan jadwal resmi kedua. |
| Modul penerbit → Notification | Fakta terpilih dikirim melalui outbox setelah komit. Tujuan dan hak diperiksa kembali. Notification tidak memberikan approval. |

**Contoh penelusuran.** Admin penyusun juga menjadi peserta. Approval mengesahkan rencana, Planning menerbitkan tawaran, Notification memberi tahu Admin. Penerimaan periode independen yang sah menghasilkan LeaveSchedule di Leave Management. Calendar membacanya. Status pesan dibaca tidak pernah menggantikan consent.

Antarmuka publik modul memakai istilah [glosarium](glosarium.md). Pada batas HTTP, [OpenAPI](../contracts/openapi.json) menjadi bahasa pertukaran yang disepakati. DTO boleh berbeda dari model internal selama makna dan penyaringan datanya dipetakan.
