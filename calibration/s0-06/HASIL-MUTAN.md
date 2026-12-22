# S0-06 · Triase mutant TypeScript dan duplikasi kalibrasi S0-04

Sumber temuan: run kandidat GitHub `kandidat-s0-uji2` (revisi `7596f95`):
`reports-gha2/typescript-mutasi.json` dan `reports-gha2/duplikasi.json`.

## Ringkasan Stryker (502 mutant)

**Angka "sesudah" (485/502) adalah gabungan run parsial lokal, bukan verdict.** Verdict final
berasal dari run penuh CI pada SHA kandidat.

| Run | Tertangkap | Lolos | Timeout | Gagal jalan/kompilasi |
|---|---|---|---|---|
| Sebelum, CI | 395 | 99 | 7 | 1 |
| Sebelum, lokal (`timeoutMS` bawaan, 19 worker) | 326 | 68 | 107 | 1 |
| Sesudah, gabungan run parsial lokal (`timeoutMS` 60000, 3 worker) | 485 | 9 (semua setara) | 8 | 0 |

Cara membaca angka "sesudah":

- Gabungan tiga run parsial: (a) komponen, `client.ts`, `main.tsx`; (b) `navigasi.ts`,
  `selTanggal.ts`, `tanggal.ts`; (c) pengulangan baris yang tesnya ditambah sesudah (a):
  `CalendarPage.tsx` 60 dan 128, `DateGrid.tsx` 42. Run penuh tunggal sesudah perubahan
  terakhir **tidak** dilakukan: percobaan dengan 19 worker dihentikan karena memori mesin habis.
- 107 timeout pada run lokal pertama adalah beban mesin, bukan temuan; CI hanya 7.

Coverage sesudah: statement 185/185, branch 131/131, function 60/60, line 153/153.
Kode produksi frontend tidak berubah (DOM, ARIA, keyboard dan CC tetap).

## Timeout (8): loop tak berujung

Semua berhenti oleh "Hit limit reached" Stryker: mutant membuat loop di `monthWeeks` atau
`returnDate` tidak pernah selesai. Menaikkan batas waktu tidak mengubah hasil.
CI melaporkan 7; identitasnya tidak ada di laporan CI, jadi tidak bisa dicocokkan.

- `ui/tanggal.ts:46:48: UpdateOperator -> day--`
- `ui/tanggal.ts:47:10: ArithmeticOperator -> cells.length * 7`
- `ui/tanggal.ts:47:28: CallExpression -> ;`
- `ui/tanggal.ts:58:24: ConditionalExpression -> true`
- `ui/tanggal.ts:58:24: LogicalOperator -> item.startDate <= date \|\| date <= item.endDate`
- `ui/tanggal.ts:58:50: ConditionalExpression -> true`
- `ui/tanggal.ts:58:50: EqualityOperator -> date > item.endDate`
- `ui/tanggal.ts:63:80: BlockStatement -> {}`

## Triase untuk gate S0-05

`ci/triase-mutasi.json` memuat 9 entri `setara` dan 9 entri `timeout-loop`. Tiap entri
menyimpan rentang mutant (baris/kolom awal dan akhir) dan SHA-256 berkas sumber pada HEAD
(akhiran baris LF), sehingga perubahan sumber membuat entri usang.

`timeout-loop` hanya dipakai bila laporan Stryker menunjukkan "Hit limit reached"
(deterministik); kesembilan entri memenuhinya pada sedikitnya satu run. Timeout lain, termasuk yang mungkin muncul
di run CI, dibiarkan terbuka dan dicatat.

### Dua mutant bergantung urutan tes

`tanggal.ts` 23:20 (`getUTCDate() - days`) dan 58:50 (`date > item.endDate`) terbunuh oleh
asersi bila tes berasersi berjalan lebih dulu, dan timeout "Hit limit reached" bila tes yang
memanggil `returnDate` lebih dulu. Run gabungan di atas: 23:20 terbunuh, 58:50 timeout. Dua
run `--mutate src/ui/tanggal.ts` sesudahnya: sebaliknya. Keduanya punya entri; entri yang
mutannya terbunuh di suatu run hanya menjadi peringatan usang. Tes tambahan tidak dapat
menjamin hasilnya karena urutan antarberkas tes tidak diatur oleh tes.

## Tabel 99 mutant yang lolos di CI

"Tes" diambil dari `killedBy` laporan Stryker (tes pertama yang gagal terhadap mutan).

| Lokasi (`frontend/src/`) | Mutan | Status | Tes pembunuh / alasan setara |
|---|---|---|---|
| api/client.ts:20:104 | `BlockStatement -> {}` | dibunuh | client.test.ts: client > Android: memakai transport native tanpa cookie |
| api/client.ts:21:30 | `ObjectLiteral -> {}` | dibunuh | client.test.ts: client > Android: memakai transport native tanpa cookie |
| api/client.ts:21:72 | `StringLiteral -> ""` | dibunuh | client.test.ts: client > Android: memakai transport native tanpa cookie |
| api/client.ts:12:45 | `StringLiteral -> "Stryker was here!"` | dibunuh | client.test.ts: client > web: tanpa baseUrl memakai path relatif satu origin dan cookie same-origin |
| main.tsx:8:36 | `StringLiteral -> ""` | dibunuh | main.test.tsx: titik masuk > memasang halaman kalender di #root dengan tanggal pratinjau |
| calendar/CalendarPage.tsx:21:3 | `LogicalOperator -> typeof value === "string" \|\| /^\d{4}-\d{2}-\d{2}$/.test(value)` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > tanggal bukan string: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:21:3 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > item tanpa tanggal: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:21:32 | `Regex -> /\d{4}-\d{2}-\d{2}$/` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > tanggal berawalan: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:21:32 | `Regex -> /^\d{4}-\d{2}-\d{2}/` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > tanggal berakhiran: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:27:5 | `OptionalChaining -> value.month` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > badan null: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:29:40 | `OptionalChaining -> item.startDate` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > item null: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:29:67 | `OptionalChaining -> item.endDate` | setara | isDate(item?.startDate) lebih dulu false untuk item null/undefined, sehingga item di ruas kanan selalu ada |
| calendar/CalendarPage.tsx:44:42 | `ObjectLiteral -> {}` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > tiap commit menampilkan tepat satu keadaan |
| calendar/CalendarPage.tsx:44:50 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > tiap commit menampilkan tepat satu keadaan |
| calendar/CalendarPage.tsx:51:16 | `UpdateOperator -> --latest.current` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > jawaban sebelum offline tetap usang sesudah permintaan baru |
| calendar/CalendarPage.tsx:60:16 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: klasifikasi kegagalan > 400: gagal memuat, bukan koneksi terputus, tanpa jadwal |
| calendar/CalendarPage.tsx:69:7 | `CallExpression -> ;` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > akses ditolak membuang fokus tertunda |
| calendar/CalendarPage.tsx:80:11 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > menjadi tersembunyi tidak memuat ulang |
| calendar/CalendarPage.tsx:83:7 | `UpdateOperator -> latest.current--` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > jawaban sebelum offline tetap usang sesudah permintaan baru |
| calendar/CalendarPage.tsx:88:18 | `BlockStatement -> {}` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > muat ulang sesudah ganti bulan meminta bulan yang tampil |
| calendar/CalendarPage.tsx:89:36 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > muat ulang sesudah ganti bulan meminta bulan yang tampil |
| calendar/CalendarPage.tsx:90:34 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > melepas halaman melepas pendengar dan tidak meminta lagi |
| calendar/CalendarPage.tsx:92:6 | `ArrayDeclaration -> []` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > muat ulang sesudah ganti bulan meminta bulan yang tampil |
| calendar/CalendarPage.tsx:95:26 | `MethodExpression -> companyToday.endsWith(next)` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > kembali ke bulan ini memilih hari ini lagi |
| calendar/CalendarPage.tsx:99:13 | `ObjectLiteral -> {}` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > tiap commit menampilkan tepat satu keadaan |
| calendar/CalendarPage.tsx:99:21 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: muat ulang dan permintaan usang > tiap commit menampilkan tepat satu keadaan |
| calendar/CalendarPage.tsx:112:22 | `LogicalOperator -> selected && (companyToday.startsWith(month) ? companyToday : dayOfMonth` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > Coba lagi mengembalikan fokus ke tanggal terpilih |
| calendar/CalendarPage.tsx:112:35 | `MethodExpression -> companyToday.endsWith(month)` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > Coba lagi tanpa pilihan di bulan ini memfokuskan hari ini |
| calendar/CalendarPage.tsx:117:19 | `ArrowFunction -> () => undefined` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > berakhir di hari pertama |
| calendar/CalendarPage.tsx:118:5 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > seluruhnya sebelum bulan |
| calendar/CalendarPage.tsx:118:5 | `ConditionalExpression -> false` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > berakhir di hari pertama |
| calendar/CalendarPage.tsx:118:5 | `LogicalOperator -> item.startDate <= dayOfMonth(month, daysInMonth(month)) \|\| item.endDate` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > seluruhnya sebelum bulan |
| calendar/CalendarPage.tsx:118:5 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > seluruhnya sebelum bulan |
| calendar/CalendarPage.tsx:118:5 | `EqualityOperator -> item.startDate < dayOfMonth(month, daysInMonth(month))` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > mulai di hari terakhir |
| calendar/CalendarPage.tsx:118:5 | `EqualityOperator -> item.startDate > dayOfMonth(month, daysInMonth(month))` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > berakhir di hari pertama |
| calendar/CalendarPage.tsx:118:64 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > seluruhnya sebelum bulan |
| calendar/CalendarPage.tsx:118:64 | `EqualityOperator -> item.endDate > dayOfMonth(month, 1)` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > berakhir di hari pertama |
| calendar/CalendarPage.tsx:118:64 | `EqualityOperator -> item.endDate < dayOfMonth(month, 1)` | dibunuh | CalendarPage.test.tsx: legenda mengikuti jadwal yang menyentuh bulan > berakhir di hari pertama |
| calendar/CalendarPage.tsx:128:22 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > kegagalan tanpa fokus tertunda tidak merebut fokus ke Coba lagi |
| calendar/CalendarPage.tsx:139:24 | `ArrowFunction -> () => undefined` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > fokus tertunda habis sesudah dipakai |
| ui/CalendarState.tsx:38:9 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > kegagalan pertama tidak merebut fokus ke Coba lagi |
| ui/CalendarState.tsx:38:9 | `LogicalOperator -> takeFocus \|\| document.activeElement === document.body` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > kegagalan pertama tidak merebut fokus ke Coba lagi |
| ui/CalendarState.tsx:38:22 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > gagal sesudah Page Down tidak merebut fokus yang sudah dipindah |
| ui/CalendarState.tsx:38:64 | `OptionalChaining -> button.current.focus` | setara | efek berjalan sesudah ref terpasang; RetryButton selalu merender tombolnya |
| ui/CalendarState.tsx:39:6 | `ArrayDeclaration -> ["Stryker was here"]` | setara | dependensi efek berupa konstanta yang sama tiap render: tetap hanya saat mount |
| ui/CalendarState.tsx:7:43 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > ditolak: judul dan penjelasan |
| ui/CalendarState.tsx:8:47 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > terputus: judul dan penjelasan |
| ui/CalendarState.tsx:9:42 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > gagal: judul dan penjelasan |
| ui/DateCell.tsx:27:21 | `ConditionalExpression -> false` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > hanya hari ini yang bertanda aria-current=date |
| ui/DateCell.tsx:27:21 | `ConditionalExpression -> true` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > hanya hari ini yang bertanda aria-current=date |
| ui/DateCell.tsx:27:21 | `EqualityOperator -> date !== today` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > hanya hari ini yang bertanda aria-current=date |
| ui/DateCell.tsx:27:38 | `StringLiteral -> ""` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > hanya hari ini yang bertanda aria-current=date |
| ui/DateGrid.tsx:21:11 | `LogicalOperator -> (focusOnMount ?? selected) && (today.startsWith(month) ? today : first)` | dibunuh | DateGrid.test.tsx: DateGrid: sel aktif awal > hari ini |
| ui/DateGrid.tsx:21:40 | `MethodExpression -> today.endsWith(month)` | dibunuh | DateGrid.test.tsx: DateGrid: sel aktif awal > hari ini |
| ui/DateGrid.tsx:21:11 | `LogicalOperator -> focusOnMount && selected` | dibunuh | DateGrid.test.tsx: DateGrid: sel aktif awal > terpilih mengalahkan hari ini |
| ui/DateGrid.tsx:27:9 | `ConditionalExpression -> false` | dibunuh | DateGrid.test.tsx: DateGrid: fokus saat mount > tanpa fokus tertunda tidak memanggil onFocused |
| ui/DateGrid.tsx:28:51 | `OptionalChaining -> cells.current.get(focusOnMount).focus` | dibunuh | DateGrid.test.tsx: DateGrid: fokus saat mount > fokus tertunda di luar bulan diabaikan tanpa galat |
| ui/DateGrid.tsx:29:5 | `CallExpression -> ;` | dibunuh | CalendarPage.test.tsx: fokus: batas pemindahan > fokus tertunda habis sesudah dipakai |
| ui/DateGrid.tsx:30:6 | `ArrayDeclaration -> ["Stryker was here"]` | setara | dependensi efek berupa konstanta yang sama tiap render: tetap hanya saat mount |
| ui/DateGrid.tsx:33:5 | `CallExpression -> ;` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > klik memindah fokus dan urutan Tab ke sel itu lalu memilihnya |
| ui/DateGrid.tsx:34:5 | `OptionalChaining -> cells.current.get(date).focus` | setara | move hanya menerima tanggal di bulan grid (dijepit keyAction atau diklik), yang selalu ada di peta sel |
| ui/DateGrid.tsx:39:9 | `ConditionalExpression -> false` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > tombol bukan milik grid dibiarkan tanpa galat |
| ui/DateGrid.tsx:43:5 | `CallExpression -> ;` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > panah memindah urutan Tab dan menahan gulir peramban |
| ui/DateGrid.tsx:71:25 | `ConditionalExpression -> true` | setara | saat lepas, peta menyimpan null alih-alih menghapus kunci; callback ref berikutnya menimpanya dan pembacaan memakai ?. |
| ui/DateGrid.tsx:72:26 | `CallExpression -> ;` | setara | entri tidak dihapus: callback ref berikutnya menimpanya, atau peta dibuang bersama grid |
| ui/DateGrid.tsx:75:21 | `CallExpression -> ;` | dibunuh | DateGrid.test.tsx: DateGrid: interaksi > klik memindah fokus dan urutan Tab ke sel itu lalu memilihnya |
| ui/DayDetail.tsx:9:39 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > judul rincian menandai hari ini saja; petunjuk pilih hilang saat ada pilihan |
| ui/DayDetail.tsx:9:39 | `ConditionalExpression -> false` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > judul rincian menandai hari ini saja; petunjuk pilih hilang saat ada pilihan |
| ui/DayDetail.tsx:9:72 | `StringLiteral -> "Stryker was here!"` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > judul rincian menandai hari ini saja; petunjuk pilih hilang saat ada pilihan |
| ui/DayDetail.tsx:9:79 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > tanpa pilihan: judul umum dan hanya petunjuk pilih |
| ui/DayDetail.tsx:9:39 | `EqualityOperator -> date !== today` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > judul rincian menandai hari ini saja; petunjuk pilih hilang saat ada pilihan |
| ui/DayDetail.tsx:9:56 | `StringLiteral -> ""` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > judul rincian menandai hari ini saja; petunjuk pilih hilang saat ada pilihan |
| ui/DayDetail.tsx:12:8 | `ConditionalExpression -> true` | dibunuh | CalendarPage.test.tsx: lima keadaan > 06-C tanggal di luar rentang tidak dilabeli apa pun |
| ui/DayDetail.tsx:12:8 | `LogicalOperator -> date \|\| !schedule` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > judul rincian menandai hari ini saja; petunjuk pilih hilang saat ada pilihan |
| ui/MonthNav.tsx:5:37 | `UnaryOperator -> +1` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > tombol bulan sebelumnya memuat Februari |
| ui/MonthNav.tsx:12:95 | `ArrowFunction -> () => undefined` | dibunuh | CalendarPage.test.tsx: teks keadaan dan rincian > tombol bulan sebelumnya memuat Februari |
| ui/Icon.tsx:10:62 | `BlockStatement -> {}` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:1:15 | `ObjectLiteral -> {}` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:2:13 | `StringLiteral -> ""` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:3:9 | `StringLiteral -> ""` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:4:10 | `StringLiteral -> ""` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:5:11 | `StringLiteral -> ""` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:6:11 | `StringLiteral -> ""` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/Icon.tsx:7:12 | `StringLiteral -> ""` | dibunuh | Icon.test.tsx: Icon > tiap nama menggambar bentuk yang berbeda dan tersembunyi dari pembaca layar |
| ui/navigasi.ts:38:7 | `EqualityOperator -> date <= first` | setara | saat date == first, mengembalikan first sama dengan date |
| ui/navigasi.ts:39:10 | `EqualityOperator -> date >= last` | setara | saat date == last, mengembalikan last sama dengan date |
| ui/tanggal.ts:7:3 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:7:44 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:7:51 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:8:3 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:8:11 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:8:22 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:8:35 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:8:46 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:8:58 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > dua belas bulan |
| ui/tanggal.ts:10:53 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > tujuh hari, mulai Senin |
| ui/tanggal.ts:10:62 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > tujuh hari, mulai Senin |
| ui/tanggal.ts:10:71 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > tujuh hari, mulai Senin |
| ui/tanggal.ts:10:80 | `StringLiteral -> ""` | dibunuh | tanggal.test.ts: nama bulan dan hari > tujuh hari, mulai Senin |

## Duplikasi kalibrasi S0-04

| | jscpd 5.4.4, `--min-tokens 50` |
|---|---|
| Sebelum | 1 klon: `app_local.rs` 3-12 ~ `flow.rs` 4-13 (50 token) |
| Sesudah | 0 klon |

Klonnya berupa tanda tangan `publish` dengan empat parameter yang sama. Keempatnya
digabung menjadi `leave::Publication`, yang juga memegang `lock()` (policy 1, tim, anggota).
Mengekstrak pemanggilan kunci saja sudah dicoba dan tidak memutus klon. Urutan statement
SQL dan assert tes tidak berubah; di `tests/` hanya bentuk pemanggilan `publish` yang berubah.

17 tes lulus (10 `atomik`, 7 `konkurensi`), `clippy -D warnings` bersih, `arch-check` lulus.
`backend/calibration-db` dijalankan sekali, dengan port 55443 karena 55433 dipakai
container lain.

## Perintah

Stryker 10.2.0 dan konfigurasinya milik branch `s0/S0-05`; dipasang sementara tanpa
mengubah `package.json`, lalu konfigurasinya dihapus. Dari `frontend/`:

```sh
npm ci
npm i --no-save @stryker-mutator/core@10.2.0 @stryker-mutator/vitest-runner@10.2.0
git show s0/S0-05:frontend/stryker.config.json > stryker.config.json
# sesudah: tambahkan "timeoutMS": 60000 dan "concurrency": 3 pada konfigurasi sementara
npx stryker run
npx vitest run --coverage --coverage.include='src/**/*.{ts,tsx}' \
  --coverage.exclude='src/**/*.test.{ts,tsx}' --coverage.exclude='src/**/*.d.ts'
npm run typecheck && npm run lint:deps
```

Dari `backend/calibration/`:

```sh
npx jscpd@5.4.4 --min-tokens 50 --ignore '**/target/**,**/tests/**' .
CALIBRATION_DB_URL=postgres://postgres@127.0.0.1:55443 cargo test --locked
cargo fmt --check && cargo clippy --all-targets --locked -- -D warnings
```
