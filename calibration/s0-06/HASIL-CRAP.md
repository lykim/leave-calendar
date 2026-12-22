# S0-06 · Tindak lanjut CRAP DateGrid · Hasil

Pelaksana: sesi `ui-006b`. Tanggal: 22 Desember 2026. Branch `s0/S0-06-crap`.
Commit perkakas `528d88b`, commit refactor `684e3a7`.

## Perubahan

Sel tanggal di `DateGrid.tsx` (CC 13) dipecah per tanggung jawab:

| Berkas di `frontend/src/ui` | Tanggung jawab |
|---|---|
| `navigasi.ts` | tombol → aksi (pindah, diam, pilih, ganti bulan), termasuk batas tepi bulan |
| `selTanggal.ts` | kelas pita dan label aksesibel satu sel |
| `DateCell.tsx` | presentasi `<td>` |
| `DateGrid.tsx` | susunan tabel, roving tabindex, fokus |

`DateCell` adalah bagian dalam `DateGrid`, bukan komponen desain keenam di `KOMPONEN.md`.

## CC dan CRAP

CRAP = CC² × (1 − c)³ + CC, c = coverage baris fungsi (ADR-009). Dihitung manual dari
CC ESLint dan laporan coverage v8; belum ada alat CRAP otomatis di branch ini.

| Sebelum | CC | CRAP | Sesudah | CC | CRAP |
|---|---|---|---|---|---|
| render sel (arrow, `DateGrid.tsx:87`) | 13 | 13 | `DateCell` | 3 | 3 |
| | | | `describeCell` | 5 | 5 |
| | | | `bandClasses` | 4 | 4 |
| | | | arrow pemetaan sel di `DateGrid` | 2 | 2 |
| `onKeyDown` | 9 | ≈ 9,0 | `onKeyDown` | 5 | 5 |
| | | | `keyAction` | 6 | 6 |
| | | | `stepAction` | 4 | 4 |
| `move` | 4 | 4 | `move` | 2 | 2 |
| | | | `clampToMonth` | 3 | 3 |

Sesudah refactor, baris semua berkas di tabel tercakup 100%, sehingga CRAP = CC.
Di `src/ui` dan `src/calendar`, CC tertinggi yang tersisa adalah 9 (fungsi muat di
`CalendarPage.tsx`, tidak diubah).

Pesan commit `684e3a7` menyebut "maksimal 8"; angka yang benar untuk fungsi yang
diubah adalah 6. History tidak ditulis ulang.

## Perintah ukur

Dari `frontend/`, sesudah `npm ci`:

```sh
npx eslint src/ui src/calendar                      # gate CC <= 10
npx eslint src/ui src/calendar --rule 'complexity: ["error", 0]'   # CC semua fungsi
npx vitest run --coverage --coverage.include='src/ui/**/*.{ts,tsx}' \
  --coverage.include='src/calendar/**/*.{ts,tsx}' --coverage.exclude='**/*.test.*'
npm run build                                       # tsc, depcruise, vite
```

## Hasil

| Pemeriksaan | Sebelum | Sesudah |
|---|---|---|
| ESLint `complexity` 10 | 1 pelanggaran | lulus (juga seluruh `src/`) |
| Vitest | 37/37 | 57/57 |
| Coverage baris `src/ui` | 97,67% | 98,96% |
| Coverage baris `src/calendar` | 100% | 100% |
| Typecheck, depcruise, build | | lulus |

`MonthNav.tsx` sendiri 80% baris (satu handler tombol tidak dipanggil). Ambang per
folder terpenuhi dan berkas itu tidak diubah.

## Tidak ada perubahan perilaku

- 37 tes lama lulus tanpa diubah, termasuk regresi fokus dan aksesibilitas.
- Pembanding sekali pakai (tidak di-commit): DOM `DateGrid` untuk Februari–April 2027,
  lalu pada tiap sel 13 tombol dan satu klik (hasil `preventDefault`, fokus, roving
  tabindex, callback). Keluaran sebelum dan sesudah refactor identik byte per byte.
- Tidak diuji ulang di Chrome, emulator Android, atau TalkBack.

## devDependencies yang ditambahkan (dipin)

| Paket | Versi |
|---|---|
| `eslint` | 10.17.0 |
| `@typescript-eslint/parser` | 8.77.0 |
| `@vitest/coverage-v8` | 5.1.2 |

`frontend/eslint.config.js` hanya berisi parser TS dan `complexity: 10` untuk
`src/**/*.{ts,tsx}`. `npm audit --omit=dev`: 0. Audit penuh: 5 high, jumlah yang sama
dengan catatan di `HASIL.md`.
