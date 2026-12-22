# Hasil S0-02 · Kerangka aplikasi dan batas modul

Pelaksana: skeleton-002 (Sonnet). Dikerjakan 22 Desember 2026 di branch `s0/S0-02`, dasar `8c078ca`. QA-02 menguji `7ee07f7`: 02-A..D lulus tanpa blokir, dengan dua perbaikan yang sudah dikerjakan di bawah. Perbaikannya belum diuji ulang QA.

Verifikasi clone bersih: seluruh build (backend, web, APK) pada `9f92a23`; setelah perbaikan QA, backend (build, clippy, fmt, arch-check) dan fixture 02-B..H pada `03d7607`. Commit setelahnya hanya mengubah laporan ini.

## Toolchain

| Alat | Versi | Dipin di |
|---|---|---|
| rustc / cargo | 1.100.1 | `backend/rust-toolchain.toml` |
| Node / npm | 26.7.0 / 11.19.0 | `frontend/.nvmrc` |
| TypeScript | 5.9.3 | `package.json` (7.x di luar peer `openapi-typescript` 7.13.0, yaitu `^5.x`) |
| Vite / React | 8.4.5 / 19.3.1 | `package.json`, `package-lock.json` |
| dependency-cruiser | 18.9.1 | `package.json` |
| openapi-fetch / openapi-typescript | 0.17.0 / 7.13.0 | `package.json` |
| Capacitor | 9.2.0 | `package.json` |
| Gradle / Android Gradle Plugin | 9.8.2 / 9.4.1 | proyek `frontend/android` |
| JDK untuk Android | 25.0.3 (JBR Android Studio) | variabel `JAVA_HOME` |
| Android SDK | platform `compileSdk` 37, `minSdk` 26, build-tools 36.0.0 terpasang | `android/variables.gradle` |

## Build dari checkout bersih

Prasyarat: Rust (rustup membaca pin), Node sesuai `.nvmrc`, Android SDK, JDK untuk Gradle. Di mesin ini:

```sh
export JAVA_HOME="C:/Program Files/Android/Android Studio/jbr"
export ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"

cd backend
cargo build --workspace --locked
cargo build --release --workspace --locked
cargo fmt --check
cargo clippy --workspace --all-targets --locked -- -D warnings
node scripts/arch-check.mjs

cd ../frontend
npm ci
npm run build          # tsc, dependency-cruiser, vite
npm run android:apk    # build web, cap sync, gradlew assembleDebug
```

APK: `frontend/android/app/build/outputs/apk/debug/app-debug.apk`.

## Kalibrasi 02-A sampai 02-H

Fixture menerapkan cacat ke salinan sementara, memastikan salinan itu lulus sebelum cacat, lalu mencocokkan penolakan yang dimaksud. Sidik jari `backend/` dibandingkan sebelum dan sesudah.

```sh
for f in b c d e f g h; do node calibration/s0-02/02-$f.mjs; done
node calibration/s0-02/frontend-arah-impor.mjs   # setelah npm ci
```

02-A (kerangka sah): seluruh target terbangun; `arch-check: lulus (10 modul core + flows)`.

Keluaran arch-check untuk kasus cacat (baris utama per kasus):

```text
=== 02-B core mengimpor adapter
PELANGGARAN [a] core/leave_calendar/Cargo.toml:8: crate core `leave_calendar` bergantung pada `adapters-persistence` di luar core (adapter atau framework); diimpor di core/leave_calendar/src/application.rs:3
=== 02-B varian: core bergantung pada framework
PELANGGARAN [a] core/leave_management/Cargo.toml:8: crate core `leave_management` bergantung pada `sqlx` di luar core (adapter atau framework)
=== 02-C dua modul saling membaca kontrak
PELANGGARAN [b] core/work_rotation/Cargo.toml:8, core/rotation_ledger/Cargo.toml:8: siklus antar-crate core: work_rotation -> rotation_ledger -> work_rotation
=== 02-C varian: siklus lewat dev-dependency
PELANGGARAN [b] core/work_rotation/Cargo.toml:8, core/rotation_ledger/Cargo.toml:13: siklus antar-crate core: work_rotation -> rotation_ledger -> work_rotation
=== 02-D flow mengakses repository privat
PELANGGARAN [d] core/flows/src/lib.rs:5: `flows` memakai `leave_management::outport::LeaveScheduleRepository`; batasnya `leave_management::application`
=== 02-D varian: kontrak dalam use bergrup
PELANGGARAN [c] core/flows/src/lib.rs:3: `flows` memakai `leave_management::contracts`; batasnya `leave_management::application`
=== 02-D varian: alias crate
PELANGGARAN [c] core/flows/src/lib.rs:3: `flows` memakai seluruh crate `leave_management`; batasnya `leave_management::application`
=== 02-D varian: lintasan lengkap tanpa use
PELANGGARAN [c] core/flows/src/lib.rs:3: `flows` memakai `leave_management::contracts`; batasnya `leave_management::application`
=== 02-D varian: glob
PELANGGARAN [c] core/flows/src/lib.rs:3: `flows` memakai `leave_management::*`; batasnya `leave_management::application`
=== 02-D varian: application membocorkan outport
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub use crate::outport::LeaveScheduleRepository;` mengekspor ulang domain atau outport
=== 02-E handler http memanggil repository: use outport
PELANGGARAN [d] adapters/http/src/lib.rs:4: `adapters-http` memakai `leave_management::outport::LeaveScheduleRepository`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-E handler http memanggil repository: lintasan penuh tanpa use
PELANGGARAN [d] adapters/http/src/lib.rs:4: `adapters-http` memakai `leave_management::outport`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-F flows memakai lintasan penuh leave_management::domain::T
PELANGGARAN [d] core/flows/src/lib.rs:2: `flows` memakai `leave_management::domain`; batasnya `leave_management::application`
=== 02-F flows memakai lintasan penuh ::leave_management::domain::T
PELANGGARAN [d] core/flows/src/lib.rs:2: `flows` memakai `leave_management::domain`; batasnya `leave_management::application`
=== 02-G re-export via persistence: pub use
PELANGGARAN [e] adapters/persistence/src/lib.rs:4: `pub use leave_management::outport::LeaveScheduleRepository;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_persistence::LeaveScheduleRepository`, port yang diekspor ulang `adapters-persistence`
=== 02-G re-export via persistence: pub use berganti nama
PELANGGARAN [e] adapters/persistence/src/lib.rs:4: `pub use leave_management::outport::LeaveScheduleRepository as Repo;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_persistence::Repo`, port yang diekspor ulang `adapters-persistence`
=== 02-G re-export via persistence: glob
PELANGGARAN [e] adapters/persistence/src/lib.rs:4: `pub use leave_management::outport::*;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:2: `adapters-http` memakai `adapters_persistence::Jadwal`, port yang diekspor ulang `adapters-persistence`
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_persistence::LeaveScheduleRepository`, port yang diekspor ulang `adapters-persistence`
=== 02-G re-export via persistence: pub type
PELANGGARAN [e] adapters/persistence/src/lib.rs:4: `pub type Repo = dyn leave_management::outport::LeaveScheduleRepository;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_persistence::Repo`, port yang diekspor ulang `adapters-persistence`
=== 02-G re-export via persistence: use lalu pub type
PELANGGARAN [e] adapters/persistence/src/lib.rs:5: `pub type Repo = dyn LeaveScheduleRepository;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_persistence::Repo`, port yang diekspor ulang `adapters-persistence`
=== 02-G re-export via persistence: modul utuh
PELANGGARAN [e] adapters/persistence/src/lib.rs:4: `pub use leave_management as lm;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_persistence::lm::outport::LeaveScheduleRepository`, port yang diekspor ulang `adapters-persistence`
=== 02-G re-export dua tingkat: persistence lalu messaging
PELANGGARAN [e] adapters/persistence/src/lib.rs:4: `pub use leave_management::outport::LeaveScheduleRepository;` mengekspor ulang domain atau outport
PELANGGARAN [e] adapters/messaging/src/lib.rs:2: `pub use adapters_persistence::LeaveScheduleRepository as Lanjutan;` mengekspor ulang domain atau outport
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `adapters_messaging::Lanjutan`, port yang diekspor ulang `adapters-messaging`
=== 02-G pub(crate) use di adapter
PELANGGARAN [e] adapters/persistence/src/lib.rs:5: `pub(crate) use leave_management::outport::LeaveScheduleRepository;` mengekspor ulang domain atau outport
=== 02-G normalisasi: dyn:: tanpa spasi
PELANGGARAN [d] adapters/http/src/lib.rs:2: `adapters-http` memakai `leave_management::outport`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-G normalisasi: r#ident
PELANGGARAN [d] adapters/http/src/lib.rs:2: `adapters-http` memakai `leave_management::outport`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-G normalisasi: spasi di sekitar ::
PELANGGARAN [d] adapters/http/src/lib.rs:2: `adapters-http` memakai `leave_management::outport`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-G normalisasi: leading ::
PELANGGARAN [d] adapters/http/src/lib.rs:2: `adapters-http` memakai `leave_management::outport`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-H pub type di application dipakai flows
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub type Repo = dyn crate::outport::LeaveScheduleRepository;` mengekspor domain atau outport
=== 02-H varian: use lalu pub type
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub type Repo = dyn LeaveScheduleRepository;` mengekspor domain atau outport
=== 02-H varian: alias privat berantai
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub type Repo = Dalam;` mengekspor domain atau outport
=== 02-H varian: pub fn menerima port
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub fn terima(_: &dyn LeaveScheduleRepository) {}` mengekspor domain atau outport
=== 02-H varian: pub fn mengembalikan port
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub fn ambil() -> Option<Box<dyn crate::outport::LeaveScheduleRepository>> {` mengekspor domain atau outport
=== 02-H varian: batas generik pub fn
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub fn jalan<R>(_: R)` mengekspor domain atau outport
=== 02-H varian: field pub pada struct
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub struct S {` mengekspor domain atau outport
=== 02-H varian: tuple struct
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub struct S(pub Box<dyn crate::outport::LeaveScheduleRepository>);` mengekspor domain atau outport
=== 02-H varian: varian enum
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub enum E {` mengekspor domain atau outport
=== 02-H varian: supertrait publik
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub trait T: crate::outport::LeaveScheduleRepository {}` mengekspor domain atau outport
=== 02-H varian: glob lalu pub type
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub type Repo = dyn LeaveScheduleRepository;` mengekspor domain atau outport
```

| Kasus | Ditolak oleh |
|---|---|
| 02-B core impor adapter atau framework | arch-check (a). Compiler menerima impor adapter. |
| 02-C siklus kontrak | arch-check (b); cargo juga menolak. Siklus lewat dev-dependency hanya ditolak arch-check. |
| 02-D flow akses repository privat | arch-check (d). Compiler menerima, lihat klarifikasi di bawah. |
| 02-E handler HTTP memanggil repository/outport | arch-check (d). Compiler menerima. |
| 02-F flows lintasan penuh ke domain tanpa `use` | arch-check (d). |
| 02-G port diekspor ulang lewat adapter lalu dipakai HTTP | arch-check (e) pada pengekspor dan (d) pada pemakai, juga lewat dua tingkat. Varian normalisasi ditolak (d). |
| 02-H port bocor lewat tanda tangan publik modul | arch-check (e). Port di field dan fungsi privat tetap diterima. |

## Klarifikasi ADR-002 (bukan perubahan ADR)

Keputusan T1 setelah review T2, menggantikan bunyi tugas awal "`domain` dan `outport` privat (`pub(crate)`)": menurut ADR-001-C dan ADR-002 butir 5, keduanya privat terhadap **modul lain dan flows**, bukan terhadap adapter pelaksana port.

- `outport` menjadi `pub` di semua modul. `domain` tetap `pub(crate)` sampai ada port yang merujuk tipenya.
- Hanya `adapters/persistence`, `adapters/messaging` dan `launchers/*` yang boleh memakai `<modul>::outport` atau `::domain`.
- `adapters/http` dan modul lain hanya memakai `application` dan `contracts`; `flows` hanya `application`.
- Batas ini kini ditegakkan arch-check, bukan compiler. **Gate CI harus menjalankan arch-check** (S0-05).
- Aturan (e), diperluas setelah QA-02: di luar folder `domain` dan `outport`, modul tidak boleh membawa tipenya pada `pub use`, `pub type`, `pub fn`, field `pub`, `pub enum`, `pub trait`, `pub const` atau `pub static`. Crate lain (termasuk persistence, messaging, launchers) tidak boleh `use`, `type` atau `trait` publik maupun `pub(crate)` atas item itu.
- Nama yang terlanjur diekspor ulang dilacak lintas crate; pemakainya yang tidak berhak ikut ditolak (d).
- Sebelum dicocokkan, `r#ident` dan spasi di sekitar `::` dinormalisasi.

**Perlu keputusan sebelum fitur pertama (Sprint 1):** karena (e) menolak port pada tanda tangan publik, `application` belum punya cara sah menerima implementasi port dari launcher (misalnya `pub fn new(repo: impl Repository)`). Injeksi dependensi memerlukan pengecualian yang disepakati.

## Keputusan pelaksana yang perlu diketahui reviewer

- Core hanya boleh bergantung pada crate core. Daftar izin eksternal di arch-check sengaja kosong.
- Crate kerangka belum saling bergantung; dependensi ditambahkan bersama kode pertama yang memakainya (cargo memperingatkan dependensi tak terpakai).
- Arah impor `src/api → src/<fitur> → src/ui` diartikan: fitur boleh mengimpor `api` dan `ui`; `api` dan `ui` tidak mengimpor fitur maupun satu sama lain.
- `src/api` hanya berisi `.gitkeep`; isinya milik S0-03.
- `appId` Android `id.rulysoft.calendar`: ditetapkan PO 22 Des 2026.

## Hambatan dan batas pengukuran

- APK debug terbangun tetapi **belum dipasang atau dijalankan** di perangkat atau emulator.
- Build Android pertama 23 menit 55 detik, termasuk unduhan Gradle. Waktu unduhan tidak diukur terpisah. Build dari clone bersih selesai 7 detik karena memakai cache Gradle, Cargo dan npm mesin ini; checkout bersih di sini berarti sumber bersih, bukan mesin bersih.
- Gradle memperingatkan fitur usang yang tidak kompatibel dengan Gradle 10 (dari proyek template Capacitor).
- `npm audit`: 5 temuan tingkat tinggi, semuanya lewat `plist` yang dibawa `@capacitor/cli` (alat build, tidak ikut aset web). Perbaikan otomatis menurunkan CLI ke 0.0.113, jadi tidak diterapkan.
- arch-check memeriksa teks sumber, bukan resolusi nama. Lintasan yang dibentuk makro tidak terlihat.
- Di luar modul pemilik, hanya `use`, `type` dan `trait` yang diperiksa. Fungsi atau field publik adapter yang mengembalikan port belum ditolak.
- Associated type dalam `impl Trait for` pada modul pemilik belum diperiksa.
- Re-export glob ditandai menyeluruh: pemakai item lain dari crate pengekspor ikut dilaporkan.
- Build di Linux belum diuji; workflow CI menyusul di S0-05.
