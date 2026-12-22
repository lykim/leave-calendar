# S0-06 · Fondasi visual kalender pribadi · Hasil

Pelaksana: sesi `ui-006`. Tanggal: 22 Desember 2026. Branch `s0/S0-06`.
Kerangka: `0445e99` (S0-02) digabung dengan merge. Kode yang diuji: `919ff93`.
`contracts/openapi.json` dan `docs/` tidak diubah.

## Cara mengulang

```sh
cd frontend && npm ci && npm test && npm run build
cd contracts && npm ci && npm run mock                       # terminal 1, port 4010
cd frontend && npx vite --port 5186 --strictPort --host 127.0.0.1   # terminal 2
cd calibration/s0-06 && npm install && node bukti.mjs        # memakai Chrome terpasang
```

Proxy dev di `vite.config.ts` meneruskan `/me` ke mock dengan cookie sintetis.
Keluaran terakhir: [bukti-keluaran.txt](bukti-keluaran.txt).

## AC

| Kasus | Hasil di browser | Sumber jawaban | Bukti |
|---|---|---|---|
| 06-A memuat | Lulus | permintaan ditahan di browser | `06-a-memuat.png` |
| 06-B kosong | Lulus | **disisipkan** di browser (mock statis selalu berisi) | `06-b-kosong.png` |
| 06-C libur resmi + detail | Lulus | mock Prism | `06-c-*.png` |
| 06-D akses ditolak | Lulus: tidak ada tanggal atau label tersisa | 401 mock (`Prefer: code=401`) | `06-d-akses-ditolak.png` |
| 06-E terputus + coba lagi | Lulus | Chrome dibuat offline | `06-e-koneksi-terputus.png` |
| Tanpa agenda, persentase, timeline | Lulus | — | ARIA snapshot di `bukti-keluaran.txt` |

| Lain-lain | Hasil |
|---|---|
| Uji komponen (vitest, testing-library), tanpa snapshot | 21/21 lulus |
| `npm run build` (tsc, depcruise, vite) | lulus, 0 pelanggaran arah impor |
| Keyboard: Tab, panah, Home, End, Enter, Page Down; fokus terlihat | lulus, `kbd-*.png` |
| Sentuh memilih tanggal (emulasi sentuh) | lulus |
| Lebar 320 px | sel dan tombol minimum 44 × 44 px, tanpa gulir mendatar |
| Zona waktu perangkat Los Angeles | tanggal tidak bergeser |
| Kontras | dihitung per pasangan warna, dicatat di `tokens.css` |

## Hambatan dan yang belum diuji

- **WebView Android belum diuji.** `npm run android:apk` berhenti di `cap sync`:
  `[error] android platform has not been added yet.` Build web sebelumnya lulus.
  `frontend/android/` belum ada di `0445e99`. SDK dan AVD `Pixel_8_API_36` tersedia,
  jadi bisa diulang setelah S0-02 menambahkan platform.
- Di Android, halaman masih memakai `createWebClient` dengan URL relatif. Transport
  native (ADR-008) belum ada, sehingga WebView diperkirakan menampilkan "Koneksi
  terputus" (belum dicoba).
- **TalkBack dan pembaca layar nyata belum diuji**; yang diperiksa pohon aksesibilitas.
- Perangkat fisik belum diuji.

## Keterbatasan yang perlu diketahui

- Mock statis selalu menjawab Maret 2027. Di pratinjau, pindah bulan menampilkan
  "Koneksi terputus" karena isi `month` tidak cocok dengan yang diminta. Ini sengaja:
  data Maret tidak boleh tampil sebagai bulan lain. Uji komponen mencakup pindah bulan.
- Kontrak belum menyediakan tanggal perusahaan. `companyToday` adalah masukan
  komponen; pratinjau memakai `2027-03-10` (`main.tsx`).
- `src/ui/Page.tsx` dari kerangka S0-02 tidak lagi dipakai; tidak saya hapus.
- Arsir pita diulang per sel sehingga sambungan antar-sel samar terlihat.

## Perubahan dependensi (`frontend/package.json`)

Semua dipin: `@fontsource/atkinson-hyperlegible` 5.3.1 (font dibundel, tanpa CDN);
dev: `vitest` 5.1.2, `jsdom` 31.3.0, `@testing-library/react` 16.3.3, `dom` 10.4.2,
`user-event` 14.6.15. Skrip baru `test`. Konfigurasi uji di `vitest.config.ts`.

`npm audit --omit=dev`: 0. Audit penuh melaporkan 5 temuan high pada dependensi dev
(terlihat `plist` < 5.0.1); `npm audit fix --force` tidak dijalankan.
