# Arah visual · kalender pribadi (S0-06)

## Subjek
Anggota tim dengan rotasi 63 hari kerja dan 21 hari libur membuka kalender di ponsel
untuk satu pertanyaan: **kapan saya libur, dari tanggal berapa sampai berapa?**
"Libur resmi" di sini adalah libur rotasi itu, bukan hari libur nasional.

## Tanda khas: pita rotasi
Libur rotasi berlangsung berminggu-minggu, jadi digambar sebagai **satu pita yang
menyambung** antar-tanggal, seperti balok pada papan roster. Ujung membulat berarti
awal atau akhir libur yang sebenarnya. Tepi rata berarti libur berlanjut ke minggu
atau bulan lain. Selain pita, tampilan sengaja polos: tanpa kartu
berbayang atau titik warna kecil.

## Warna (hanya tema terang pada Sprint 0)

| Nama | Hex | Peran |
|---|---|---|
| Kertas | `#F2F5F6` | latar halaman |
| Putih | `#FFFFFF` | permukaan kalender dan detail |
| Tinta | `#14262E` | teks utama, tanggal terpilih |
| Laut | `#0A5A63` | libur resmi (arsir diagonal) |
| Terung | `#66377A` | cuti (bintik) |
| Biru fokus | `#1A56C4` | hanya untuk fokus keyboard |
## Status tanpa bergantung warna

| Status | Bentuk | Ikon | Teks |
|---|---|---|---|
| Libur resmi | pita arsir diagonal | koper | "Libur resmi" |
| Cuti | pita bintik | daun | "Cuti" |
| Kerja | tanpa pita | tas kerja | "Kerja" |
| Hari ini | cincin di sekeliling angka | — | "Hari ini" |
| Terpilih | kotak tinta, angka putih | — | `aria-selected`, judul panel detail |

Kontrak hanya memberi libur resmi: tanggal lain **tidak** dilabeli "Kerja" atau
"Cuti". Kedua token itu disiapkan untuk sumber data nanti.

## Tipografi
Satu keluarga: **Atkinson Hyperlegible** (angka 0/6/8 dan 1/7 mudah dibedakan pada
ukuran kecil), cadangan `system-ui`. Aset dibundel, tanpa CDN. Bulan 24 px tebal,
tanggal 17 px angka tabular, rincian 16 px. Huruf kalimat, tanpa label kapital.

## Tata letak
Satu kolom, rata kiri, maksimum 480 px. Minggu dimulai Senin.
```text
 Maret 2027                [<] [>]
 Sen Sel Rab Kam Jum Sab Min
 ▨▨1▨▨2▨▨3▨▨4▨▨5▨▨6▨▨7▨▨     tepi kiri rata: lanjutan dari Februari
 ▨▨8▨▨9▨(10)▨11▨12▨13▨14▨)    ujung bulat: hari terakhir libur
  15  16  17  18  19  20  21
 ----------------------------
 Rabu, 10 Maret 2027 · Hari ini
 [koper] Libur resmi
 22 Februari – 14 Maret 2027
 Kembali bekerja: 15 Maret 2027
```

Satu-satunya animasi adalah putaran penanda memuat (mati bila `prefers-reduced-motion`).
