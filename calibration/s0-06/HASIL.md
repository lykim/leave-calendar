# S0-06 · Fondasi visual kalender pribadi · Hasil

Pelaksana: sesi `ui-006`. Tanggal: 22 Desember 2026. Branch `s0/S0-06`.
Kerangka S0-02 digabung dengan merge: `0445e99` (web) lalu `9f92a23` (Android).
Kode yang diuji: `b2b4573`. `contracts/openapi.json` dan `docs/` tidak diubah.

## Cara mengulang

```sh
cd frontend && npm ci && npm test && npm run build
cd contracts && npm ci && npm run mock                                    # port 4010
cd frontend && npm run build && npx vite preview --port 5186 --strictPort --host 127.0.0.1
cd calibration/s0-06 && npm install && node bukti.mjs                     # Chrome terpasang
```

Proxy di `vite.config.ts` meneruskan `/me` ke mock dengan cookie sintetis.

**Android (emulator).** `JAVA_HOME` = JBR Android Studio, `ANDROID_HOME` = SDK.
APK asli: `npm run android:apk`. Untuk skenario 06-A..E, tambahkan **sementara**
`server: { url: "http://10.0.2.2:5186", cleartext: true }` di `capacitor.config.ts`,
bangun dan pasang, lalu `ADB=<path adb> node android.mjs`. Jangan di-commit:
`cap sync` juga mengubah `AndroidManifest.xml` dan membuat
`network_security_config.xml`; kembalikan keduanya.

Keluaran: [bukti-keluaran.txt](bukti-keluaran.txt), [android/keluaran.txt](android/keluaran.txt).

## AC

| Kasus | Chrome | WebView Android | Sumber jawaban |
|---|---|---|---|
| 06-A memuat | Lulus | Lulus | permintaan ditahan |
| 06-B kosong | Lulus | Lulus | **disisipkan** (mock statis selalu berisi) |
| 06-C libur resmi + detail | Lulus | Lulus | mock Prism |
| 06-D akses ditolak | Lulus | Lulus, sesudah kembali dari latar | 401 mock (`Prefer: code=401`) |
| 06-E terputus + coba lagi | Lulus (Chrome offline) | Lulus (mode pesawat) | jaringan |
| Gagal memuat | Lulus (data bulan lain) | Lulus (500) | mock / disisipkan |
| Tanpa agenda, persentase, timeline | Lulus | Lulus | — |

Tangkapan layar: berkas `06-*.png` dan `kbd-*.png` di sini, padanannya di `android/`.

| Lain-lain | Hasil |
|---|---|
| Uji komponen (vitest, testing-library), tanpa snapshot | 37/37 lulus |
| `npm run build` (tsc, depcruise, vite) | lulus, 0 pelanggaran arah impor |
| Keyboard dan fokus terlihat | lulus di Chrome; Tab dan panah juga di emulator |
| Sentuh memilih tanggal | emulasi di Chrome; `adb input tap` di emulator |
| Area sentuh | minimum 44 px (Chrome 320 px, WebView 412 px) |
| Zona waktu perangkat Los Angeles (Chrome) | tanggal tidak bergeser |
| Kontras | dihitung per pasangan warna, dicatat di `tokens.css` |

## QA-06 (atas `00877d9`)

- Fokus basi sesudah Page Up/Down: fokus kini dipakai sekali, dan tidak merebut
  fokus yang sudah dipindah pengguna.
- Klasifikasi error: keadaan "Gagal memuat" baru; "Koneksi terputus" hanya untuk
  kegagalan jaringan.
- Celah uji (bulan respons, 403, offline membatalkan permintaan, reset pilihan,
  `is-end`): uji ditambah; kelimanya gagal bila penjaganya dimatikan.
- Catatan: fokus sesudah gagal pindah ke "Coba lagi"; `Page.tsx` dihapus;
  `2027-13-99` ditolak. Sel 42 px di 305 px **tidak** diubah: tujuh kolom 44 px
  butuh minimal 308 px.

## Temuan dari uji Android, sudah diperbaiki

- **Offline tidak terdeteksi**: di mode pesawat `navigator.onLine` tetap `true` dan
  jadwal tetap tampil. Ditambahkan izin `ACCESS_NETWORK_STATE` di
  `AndroidManifest.xml` (berkas kerangka S0-02).
- Sisi cincin fokus pada sel libur tertutup pita.
- TalkBack membaca tiap tanggal dua kali dan kepala kolom sebagai "Sen", "Sel".

## TalkBack (emulator)

Geser maju dengan TalkBack 16 dan teks ucapan ditampilkan di layar:
`android/talkback-langkah.png`. Tanggal dibaca sekali ("Senin, 1 Maret 2027,
Libur resmi"), nama hari lengkap, tombol bulan berlabel, sel terpilih diumumkan
"selected". Kata itu berbahasa Inggris mengikuti bahasa perangkat.

Belum diperiksa dengan TalkBack: panel detail, keadaan 06-A/B/D/E, pengumuman
`aria-live`, ketuk dua kali untuk memilih, dan suara yang didengar manusia.

## Belum diuji dan keterbatasan

- **APK asli menampilkan "Gagal memuat"** (`android/apk-asli.png`): halaman memakai
  `createWebClient` dengan URL relatif; transport native (ADR-008) belum ada.
  Skenario 06-A..E di Android berjalan lewat dev server, bukan aset terbundel.
- Perangkat fisik dan tablet belum diuji. Emulator: Pixel 8, Android 16,
  WebView 133.
- Mock statis selalu menjawab Maret 2027. Di pratinjau, pindah bulan menampilkan
  "Gagal memuat"; data Maret tidak boleh tampil sebagai bulan lain.
- Kontrak belum menyediakan tanggal perusahaan. `companyToday` adalah masukan
  komponen; pratinjau memakai `2027-03-10` (`main.tsx`).
- Arsir pita diulang per sel sehingga sambungan antar-sel samar terlihat.

## Perubahan dependensi (`frontend/package.json`)

Semua dipin: `@fontsource/atkinson-hyperlegible` 5.3.1 (font dibundel, tanpa CDN);
dev: `vitest` 5.1.2, `jsdom` 31.3.0, `@testing-library/react` 16.3.3, `dom` 10.4.2,
`user-event` 14.6.15. Skrip baru `test`. Konfigurasi uji di `vitest.config.ts`.

`npm audit --omit=dev`: 0. Audit penuh melaporkan 5 temuan high pada dependensi dev
(terlihat `plist` < 5.0.1); `npm audit fix --force` tidak dijalankan.
