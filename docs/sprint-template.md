# Sprint <nomor> · <tujuan>

Salin format ini untuk setiap sprint. Gunakan [ADR-009](adr-009.md) dan [contoh kalender](examples/kalender-pribadi.feature). Contoh tersebut belum terhubung ke pelaksana tes.

## Kanban sprint

Satu kartu per story mengikuti [ADR-011](adr-011.md). Isi penugasan ketika eksekusi dimulai. Catat revisi awal sprint dan revisi terakhir yang sudah ditinjau.

| PBI / Story | Status saat ini | Hambatan | Temuan terkait | Revisi ditinjau | Kandidat |
|---|---|---|---|---|---|
| … | Backlog | … | … | … | … |

## Perencanaan

- Periode, tujuan yang dapat didemokan dan batas lingkup
- Revisi kontrak, lingkungan, zona perusahaan, jam uji dan data sintetis
- Risiko teknis, ketergantungan dan kesiapan web serta Android

### US-<id> · <judul>

| PBI | Penyusun PBI | Perencana | Pelaksana | Penguji | Reviewer |
|---|---|---|---|---|---|
| … | Belum ditentukan | Belum ditentukan | Belum ditentukan | Belum ditentukan | Belum ditentukan |

Sebagai <aktor dan situasi>, saya ingin <tindakan> agar <manfaat>.

Rujuk [glosarium aktor](glosarium.md). Catat role, hubungan dengan objek, tim dan tanggal efektif, izin tambahan bila perlu serta satu contoh akses yang harus ditolak. Pisahkan aktor produk dari agent yang ditugaskan.

| Acuan TD atau XC | Operasi OpenAPI | Platform | File Gherkin |
|---|---|---|---|
| … | … | … | … |

Sertakan Data Table sebagai masukan langkah dan tabel Examples dengan ID untuk variasi Scenario Outline. Sertakan kasus negatif, nilai batas, pemeriksaan akses dan hasil yang tidak boleh terjadi.

| ID AC dan contoh | Hasil yang diharapkan | Tes otomatis dan lapisan | Bukti E2E cerita | Status |
|---|---|---|---|---|
| … | … | … | … | Belum diuji |

## Paket perubahan untuk reviewer

| Revisi dasar → kandidat | Perubahan perilaku dan AC | Modul, pemanggil dan risiko | Tes ditambah, diubah atau dihapus | Bukti yang masih valid dan alasan |
|---|---|---|---|---|
| … | … | … | … | … |

## Pemeriksaan akhir sprint sebelum review

Jalankan laporan kualitas pada kandidat, sisakan waktu untuk refactor dan periksa ulang hasil. Jangan picu pemeriksaan berat pada setiap push.

| Temuan / story | Bukti dan dampak | Perbaikan | Revisi baru | Verifikasi ulang / reviewer |
|---|---|---|---|---|
| … | … | … | … | … |

## Sprint Review

Catat commit, build, versi kontrak, konfigurasi alat, lingkungan dan perangkat. Jalankan E2E, tunjukkan hasil aktual dan tautkan bukti yang sudah disaring dari data sensitif.

| Pemeriksaan | Hasil mentah | Tautan laporan | Status |
|---|---|---|---|
| AC, E2E dan regresi kritis | Lulus / gagal / dilewati | … | Belum diuji |
| Coverage tiap kelompok kode | Baris terkena / total | … | Belum diukur |
| CRAP tiap fungsi | Maksimum, fungsi > 10 dan fungsi tanpa pengukuran | … | Belum diukur |
| Mutation | Terbunuh, lolos, tanpa tes, ekuivalen, timeout, error | … | Belum diuji |
| Duplikasi | Temuan baru, tindakan dan alasan | … | Belum ditinjau |

Untuk setiap temuan, catat ID, dampak, penanggung jawab, keputusan dan bukti perbaikan. Simpulkan cerita Done, cerita kembali ke backlog serta alasan. Pisahkan keputusan release dari hasil sprint.
