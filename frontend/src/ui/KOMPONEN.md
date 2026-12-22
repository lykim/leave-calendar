# Spesifikasi komponen · kalender pribadi (S0-06)

Hanya lima komponen di bawah. Tidak ada agenda terpisah, persentase, timeline tim,
planner, atau pustaka komponen umum. Token dari `tokens.css`.

## Data

- "Libur resmi" = `PersonalSchedule`, periode libur rotasi resmi pengguna sendiri
  (bukan hari libur nasional). Penanda di grid hanya libur resmi, hari ini, terpilih.
- Sumber: `getMyOfficialCalendar?month=YYYY-MM` lewat `frontend/src/api/client.ts`.
- `items[]`: `scheduleId`, `startDate`, `endDate` (inklusif). Bisa lebih dari satu,
  dan bisa mulai sebelum atau berakhir sesudah bulan yang ditampilkan.
- Tanggal diperlakukan sebagai string kalender perusahaan `YYYY-MM-DD`. Perhitungan
  memakai UTC murni; zona waktu perangkat tidak boleh menggeser tanggal.
- "Hari ini" adalah masukan `companyToday` (pratinjau: `2027-03-10`), bukan jam perangkat.
- Data hanya di memori. Tanpa `localStorage`, IndexedDB, service worker; permintaan
  memakai `cache: 'no-store'`.

## Keadaan (satu pada satu waktu)

`loading` · `ready` (termasuk kosong) · `denied` · `offline` · `failed`

- Ganti bulan, coba lagi, dan kembali dari latar belakang: buang `items` lama,
  masuk `loading`, baru minta data.
- Jawaban untuk permintaan yang sudah usang diabaikan.
- Peramban melaporkan offline (`offline`) → langsung `offline`, jadwal dibuang.
- 401 dan 403 → `denied`.
- Permintaan tidak sampai (fetch gagal) atau peramban offline → `offline`.
- Server menjawab dengan status lain, bukan JSON, atau isi tidak sesuai (termasuk
  tanggal mustahil atau `month` berbeda dari yang diminta) → `failed`.

## 1. Navigasi bulan `MonthNav`

- Judul `h1` "Maret 2027" (`aria-live="polite"`), dua tombol 44×44 berikon panah.
- Label tombol: "Bulan sebelumnya, Februari 2027", "Bulan berikutnya, April 2027".
- Urutan Tab: sebelumnya → berikutnya → grid → tombol coba lagi (bila ada).
- Fokus tetap di tombol setelah bulan berganti.

## 2. Grid tanggal `DateGrid`

- `table role="grid" aria-labelledby` = judul bulan. Kolom Senin–Minggu; kepala kolom
  "Sen"… dengan `abbr` nama lengkap.
- Angka di dalam sel `aria-hidden` (sel sudah berlabel); kepala kolom ber-`aria-label`
  nama hari lengkap. Tanpa ini TalkBack membaca tanggal dua kali.
- Sel di luar bulan kosong: tanpa angka, tidak bisa difokus.
- Sel setinggi `--cell-height`, lebar minimum `--touch-min`; seluruh sel dapat disentuh.
- Sesudah Page Up/Down atau "Coba lagi", fokus dikembalikan sekali ke grid (atau ke
  "Coba lagi" bila gagal), hanya bila pengguna belum memindah fokus. Muat ulang lain
  tidak memindah fokus.
- Roving tabindex: tepat satu sel `tabindex="0"` (terpilih, atau hari ini, atau tanggal 1).

| Tombol | Perilaku |
|---|---|
| ← → | hari sebelum / sesudah |
| ↑ ↓ | tanggal yang sama minggu sebelum / sesudah |
| Home / End | Senin / Minggu pada baris itu, dibatasi tepi bulan |
| Enter / Spasi | pilih tanggal; fokus tetap di sel |
| Page Up / Page Down | bulan sebelum / sesudah; fokus ke tanggal yang sama atau terakhir |

Panah berhenti di tanggal 1 dan tanggal terakhir; tidak berpindah bulan diam-diam.

- Fokus: `outline: var(--focus-width) solid var(--color-focus)` pada `:focus-visible`,
  tidak terpotong sel tetangga, tidak pernah dihapus.
- Label sel (teks tersembunyi atau `aria-label`), bagian yang tidak berlaku dilewati:
  "Rabu, 10 Maret 2027, hari ini, Libur resmi". `aria-selected="true"` pada yang
  terpilih, `aria-current="date"` pada hari ini.

## 3. Penanda status `StatusMarker`

- Satu varian: `leave` (libur resmi). Token cuti dan kerja ada di `tokens.css` untuk
  sumber data nanti; belum ada komponennya.
- Bentuk **pita** di sel: pola + garis atas-bawah warna status. Ujung membulat hanya
  pada `startDate`/`endDate` yang sebenarnya; di tepi minggu atau bulan tetap rata.
- Bentuk **label** di panel detail: ikon SVG inline (`aria-hidden="true"`) + teks.
  Label ini juga menjadi keterangan arti pita.
- Di bawah grid, bila ada pita: satu baris legenda memakai bentuk label yang sama.

## 4. Panel detail pribadi `DayDetail`

- `section aria-labelledby`, di bawah grid; isi diumumkan dengan `aria-live="polite"`.
- Judul: "Rabu, 10 Maret 2027" + "Hari ini" bila berlaku.
- Ada jadwal: label "Libur resmi" dan "22 Februari 2027 sampai 14 Maret 2027
  (termasuk kedua tanggal)". Rentang asli, tidak dipotong ke bulan.
- Di bawah rentang: "Kembali bekerja: Senin, 15 Maret 2027", yaitu hari pertama setelah
  `endDate`. Bila jadwal lain langsung menyambung, pakai `endDate` sambungan terakhir
  yang ada di data. Grid tidak diberi penanda "kembali bekerja".
- Tanpa jadwal: "Tidak ada libur resmi pada tanggal ini."
- Belum ada pilihan (bulan tanpa hari ini): "Pilih tanggal untuk melihat rincian."
- Tidak menampilkan nama, `scheduleId`, saldo, atau data orang lain.
- Pilihan awal: hari ini bila ada di bulan; ganti bulan mengosongkan pilihan lain.

## 5. Keadaan tampilan `CalendarState`

| AC | Keadaan | Yang tampil | Aksesibilitas |
|---|---|---|---|
| 06-A | memuat | navigasi bulan, penanda putar + "Memuat jadwal…"; tanpa pita dan detail | `role="status"`; `prefers-reduced-motion`: tanpa putaran |
| 06-B | kosong | grid tanpa pita, "Tidak ada libur resmi pada April 2027." | `role="status"` |
| 06-C | libur resmi | grid berpita, legenda, detail tanggal terpilih | lihat bagian 2–4 |
| 06-D | akses ditolak | ikon gembok, "Akses ditolak", "Masuk kembali untuk melihat jadwal Anda." | `role="alert"`; grid, legenda dan detail **tidak ada di DOM** |
| 06-E | koneksi terputus | ikon sambungan putus, "Koneksi terputus", "Jadwal tidak ditampilkan tanpa koneksi.", tombol "Coba lagi" | `role="alert"`; grid dan detail tidak ada di DOM |
| — | gagal memuat | ikon peringatan, "Gagal memuat", "Jadwal tidak dapat ditampilkan saat ini.", tombol "Coba lagi" | sama dengan 06-E |

- 06-D: navigasi bulan juga disembunyikan dan pilihan tanggal direset.
- 06-E dan gagal memuat: "Coba lagi" meminta bulan yang sama; min. 44 px.
