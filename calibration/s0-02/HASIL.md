# Hasil S0-02 · Kerangka aplikasi dan batas modul

Pelaksana: skeleton-002 (Sonnet). Dikerjakan 22 Desember 2026 di branch `s0/S0-02`, dasar `8c078ca`. QA-02 menguji `7ee07f7` lalu `6681cb1`: 02-A..D lulus. Celah yang ditemukan sudah diperbaiki; QA-02 lulus pada `2e170f2` dengan satu celah alias tipe, ditutup di `3e48875` dan belum diuji ulang QA.

Verifikasi clone bersih: seluruh build (backend, web, APK) pada `9f92a23`; setelah perbaikan QA dan aturan final, backend (build debug dan release, clippy, fmt, arch-check) dan fixture 02-B..M (82 pemeriksaan) pada `3e48875`. Commit setelahnya hanya mengubah laporan ini.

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

## Kalibrasi 02-A sampai 02-M

Fixture menerapkan cacat ke salinan sementara, memastikan salinan itu lulus sebelum cacat, lalu mencocokkan penolakan yang dimaksud. Sidik jari `backend/` dibandingkan sebelum dan sesudah.

```sh
for f in b c d e f g h i j k l m; do node calibration/s0-02/02-$f.mjs; done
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
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub use crate::outport::LeaveScheduleRepository;` menyebut atau mengeluarkan domain atau outport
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
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub type Repo = dyn crate::outport::LeaveScheduleRepository;` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: use lalu pub type
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub type Repo = dyn LeaveScheduleRepository;` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: alias privat berantai
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub type Repo = Dalam;` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: pub fn mengembalikan port
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub fn ambil() -> Option<Box<dyn crate::outport::LeaveScheduleRepository>> {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:2: tanda tangan publik `ambil` memakai `crate::outport::LeaveScheduleRepository`; hanya contracts dan std
=== 02-H varian: field pub pada struct
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub struct S {` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: tuple struct
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub struct S(pub Box<dyn crate::outport::LeaveScheduleRepository>);` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: varian enum
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub enum E {` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: supertrait publik
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub trait T: crate::outport::LeaveScheduleRepository {}` menyebut atau mengeluarkan domain atau outport
=== 02-H varian: glob lalu pub type
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub type Repo = dyn LeaveScheduleRepository;` menyebut atau mengeluarkan domain atau outport
=== 02-I pub fn execute menerima tipe domain
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub fn execute(_: crate::domain::DomainId) {}` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:2: tanda tangan publik `execute` memakai `crate::domain::DomainId`; hanya contracts dan std
=== 02-I application: parameter port
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub fn execute(_: &dyn Repo) {}` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `execute` memakai `Repo`; hanya contracts dan std
=== 02-I application: batas generik port
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub fn execute<R: Repo>(_: R) {}` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `execute` memakai `Repo`; hanya contracts dan std
=== 02-I application: konstruktor DI di luar wiring
PELANGGARAN [e] core/leave_management/src/application.rs:5: `pub fn baru(repo: R) -> Self {` menyebut atau mengeluarkan domain atau outport
=== 02-I application: mengembalikan referensi port
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub fn ambil() -> &'static dyn Repo {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `ambil` memakai `Repo`; hanya contracts dan std
=== 02-I application: mengembalikan Option Box
PELANGGARAN [e] core/leave_management/src/application.rs:3: `pub fn ambil() -> Option<Box<dyn Repo>> {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `ambil` memakai `Repo`; hanya contracts dan std
=== 02-I application: mengembalikan generik dari impl
PELANGGARAN [e] core/leave_management/src/application.rs:5: `pub fn isi(&self) -> &R {` menyebut atau mengeluarkan domain atau outport
=== 02-I application: alias privat
PELANGGARAN [e] core/leave_management/src/application.rs:4: `pub fn ambil() -> Option<Kotak> {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:4: tanda tangan publik `ambil` memakai `Kotak`; hanya contracts dan std
=== 02-I application: tipe application bukan contracts
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `execute` memakai `Perintah`; hanya contracts dan std
=== 02-I application: tipe application sebagai hasil
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `execute` memakai `Hasil`; hanya contracts dan std
=== 02-I application: method trait publik
PELANGGARAN [f] core/leave_management/src/application.rs:3: tanda tangan publik `Kasus` memakai `Perintah`; hanya contracts dan std
=== 02-I wiring mengembalikan port
PELANGGARAN [e] core/leave_management/src/wiring.rs:4: `pub fn bocor() -> Option<Box<dyn Repo>> {` mengeluarkan domain atau outport
=== 02-I adapter mengeluarkan port: pub fn mengembalikan trait object
PELANGGARAN [e] adapters/persistence/src/lib.rs:9: `pub fn bocor() -> Box<dyn leave_management::outport::LeaveScheduleRepository> {` mengeluarkan port dari adapter
=== 02-I adapter mengeluarkan port: pub fn mengembalikan impl Trait
PELANGGARAN [e] adapters/persistence/src/lib.rs:9: `pub fn bocor() -> impl leave_management::outport::LeaveScheduleRepository {` mengeluarkan port dari adapter
=== 02-I adapter mengeluarkan port: field pub
PELANGGARAN [e] adapters/persistence/src/lib.rs:9: `pub struct Wadah {` mengeluarkan port dari adapter
=== 02-J flows memanggil wiring
PELANGGARAN [d] core/flows/src/lib.rs:3: `flows` memakai `leave_management::wiring`; batasnya `leave_management::application`
=== 02-J flows lewat alias crate memanggil wiring
PELANGGARAN [c] core/flows/src/lib.rs:2: `flows` memakai seluruh crate `leave_management`; batasnya `leave_management::application`
PELANGGARAN [d] core/flows/src/lib.rs:4: `flows` memakai `lm::wiring`; batasnya `lm::application`
=== 02-J adapters/http memanggil wiring
PELANGGARAN [d] adapters/http/src/lib.rs:3: `adapters-http` memakai `leave_management::wiring`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-J modul core lain memanggil wiring
PELANGGARAN [d] core/leave_calendar/src/application.rs:3: `leave_calendar` memakai `leave_management::wiring`; batasnya `leave_management::application` dan `leave_management::contracts`
=== 02-J persistence memanggil wiring
PELANGGARAN [d] adapters/persistence/src/lib.rs:3: `adapters-persistence` memakai `leave_management::wiring`; batasnya `wiring` hanya untuk launchers
=== 02-J persistence lewat glob memanggil wiring
PELANGGARAN [d] adapters/persistence/src/lib.rs:2: `adapters-persistence` memakai `leave_management::*`; batasnya `wiring` hanya untuk launchers
=== 02-J application mengekspor ulang wiring
PELANGGARAN [e] core/leave_management/src/application.rs:2: `pub use crate::wiring::baru;` mengekspor ulang wiring
=== 02-K impl di outport.rs mengembalikan port, dipakai flows
PELANGGARAN [e] core/leave_management/src/outport.rs:6: `pub fn repo(&self) -> &dyn LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/outport.rs:6: tanda tangan publik `repo` memakai `LeaveScheduleRepository`; hanya contracts dan std
=== 02-K varian: impl di domain.rs mengembalikan port
PELANGGARAN [e] core/leave_management/src/domain.rs:4: `pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/domain.rs:4: tanda tangan publik `repo` memakai `crate::outport::LeaveScheduleRepository`; hanya contracts dan std
=== 02-K varian: impl di domain.rs menerima tipe domain
PELANGGARAN [e] core/leave_management/src/domain.rs:4: `pub fn execute(&self, _: Saldo) {}` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/domain.rs:4: tanda tangan publik `execute` memakai `Saldo`; hanya contracts dan std
=== 02-K varian: impl di wiring.rs menerima tipe domain
PELANGGARAN [e] core/leave_management/src/wiring.rs:4: `pub fn execute(&self, _: crate::domain::Saldo) {}` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/wiring.rs:4: tanda tangan publik `execute` memakai `crate::domain::Saldo`; hanya contracts dan std
=== 02-L impl Deref ke port di application.rs
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl std::ops::Deref for crate::application::Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L impl Deref ke port di outport.rs
PELANGGARAN [e] core/leave_management/src/outport.rs:5: `impl std::ops::Deref for crate::application::Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L varian: impl AsRef
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl AsRef<dyn crate::outport::LeaveScheduleRepository> for Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L varian: impl Borrow
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl std::borrow::Borrow<dyn crate::outport::LeaveScheduleRepository> for Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L varian: impl Into
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl Into<Box<dyn crate::outport::LeaveScheduleRepository>> for Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L varian: impl From ke port
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl From<Layanan> for Box<dyn crate::outport::LeaveScheduleRepository>` mengeluarkan domain atau outport lewat trait
=== 02-L varian: impl IntoIterator
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl IntoIterator for Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L varian: impl Iterator
PELANGGARAN [e] core/leave_management/src/application.rs:5: `impl Iterator for Layanan` mengeluarkan domain atau outport lewat trait
=== 02-L varian: From dari tipe contracts ke tipe domain
PELANGGARAN [e] core/leave_management/src/domain.rs:3: `impl From<crate::contracts::Perintah> for Saldo` mengeluarkan domain atau outport lewat trait
=== 02-L varian: Deref pada tipe adapter
PELANGGARAN [e] adapters/persistence/src/lib.rs:5: `impl std::ops::Deref for Wadah` mengeluarkan domain atau outport lewat trait
=== 02-M method di outport.rs
PELANGGARAN [e] core/leave_management/src/outport.rs:7: `pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/outport.rs:7: tanda tangan publik `repo` memakai `crate::outport::LeaveScheduleRepository`; hanya contracts dan std
=== 02-M method di domain.rs
PELANGGARAN [e] core/leave_management/src/domain.rs:4: `pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/domain.rs:4: tanda tangan publik `repo` memakai `crate::outport::LeaveScheduleRepository`; hanya contracts dan std
=== 02-M Deref di outport.rs
PELANGGARAN [e] core/leave_management/src/outport.rs:6: `impl std::ops::Deref for Isi` mengeluarkan domain atau outport lewat trait
=== 02-M Deref di domain.rs
PELANGGARAN [e] core/leave_management/src/domain.rs:3: `impl std::ops::Deref for Isi` mengeluarkan domain atau outport lewat trait
=== 02-M alias berantai
PELANGGARAN [e] core/leave_management/src/outport.rs:8: `pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/outport.rs:8: tanda tangan publik `repo` memakai `crate::outport::LeaveScheduleRepository`; hanya contracts dan std
=== 02-M alias generik
PELANGGARAN [e] core/leave_management/src/outport.rs:7: `pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
=== 02-M alias domain disebut dari application
PELANGGARAN [e] core/leave_management/src/application.rs:6: `pub fn repo(&self) -> &dyn crate::outport::LeaveScheduleRepository {` menyebut atau mengeluarkan domain atau outport
PELANGGARAN [f] core/leave_management/src/application.rs:6: tanda tangan publik `repo` memakai `crate::outport::LeaveScheduleRepository`; hanya contracts dan std
```

| Kasus | Ditolak oleh |
|---|---|
| 02-B core impor adapter atau framework | arch-check (a). Compiler menerima impor adapter. |
| 02-C siklus kontrak | arch-check (b); cargo juga menolak. Siklus lewat dev-dependency hanya ditolak arch-check. |
| 02-D flow akses repository privat | arch-check (d). Compiler menerima, lihat klarifikasi di bawah. |
| 02-E handler HTTP memanggil repository/outport | arch-check (d). Compiler menerima. |
| 02-F flows lintasan penuh ke domain tanpa `use` | arch-check (d). |
| 02-G port diekspor ulang lewat adapter lalu dipakai HTTP | arch-check (e) pada pengekspor dan (d) pada pemakai, juga lewat dua tingkat. Varian normalisasi ditolak (d). |
| 02-H port bocor lewat item publik modul | arch-check (e). Port di field dan fungsi privat tetap diterima. |
| 02-I port atau domain pada tanda tangan publik di luar `wiring` | arch-check (e) dan (f). Kontrol positif: launcher merakit lewat `wiring::new` dengan repo dari persistence, lulus. |
| 02-J `wiring` dipakai selain oleh launchers | arch-check (d); re-export dari `application` ditolak (e). |
| 02-K method tipe `application` ditulis di `outport`, `domain` atau `wiring` | arch-check (e) dan (f). Definisi port dan method tipe domain sendiri tetap diterima. |
| 02-L trait konversi atau deref menyerahkan port | arch-check (e). |
| 02-M alias tipe di `domain`/`outport` yang menunjuk tipe `application` | arch-check (e). Alias diurai ke targetnya; alias ke tipe domain tetap diterima. |

## Klarifikasi ADR-002 (bukan perubahan ADR)

Keputusan T1 setelah review T2, menggantikan bunyi tugas awal "`domain` dan `outport` privat (`pub(crate)`)": menurut ADR-001-C dan ADR-002 butir 5, keduanya privat terhadap **modul lain dan flows**, bukan terhadap adapter pelaksana port.

- `outport` menjadi `pub` di semua modul. `domain` tetap `pub(crate)` sampai ada port yang merujuk tipenya.
- Hanya `adapters/persistence`, `adapters/messaging` dan `launchers/*` yang boleh memakai `<modul>::outport` atau `::domain`.
- `adapters/http` dan modul lain hanya memakai `application` dan `contracts`; `flows` hanya `application`.
- Batas ini kini ditegakkan arch-check, bukan compiler. **Gate CI harus menjalankan arch-check** (S0-05).
- Nama yang terlanjur diekspor ulang dilacak lintas crate; pemakainya yang tidak berhak ikut ditolak (d). Sebelum dicocokkan, `r#ident` dan spasi di sekitar `::` dinormalisasi.

## Aturan final tanda tangan publik (T1 setelah review T2)

Alasan: Rust bisa membangun nilai tanpa menyebut tipenya (`execute(42u64.into())`), jadi melarang flows dan http menyebut tipe domain tidak cukup.

1. Tiap modul core punya `pub mod wiring` untuk konstruktor DI. Hanya di sana tanda tangan publik boleh menyebut tipe `outport`/`domain` atau batas trait port.
2. `<modul>::wiring` hanya untuk `launchers`. Flows, http, persistence, messaging dan modul lain ditolak.
3. `pub fn` dan method trait publik di `application` hanya memakai tipe `contracts` serta std/primitif, untuk parameter dan hasil. `Self` diterima.
4. Tidak ada fungsi atau field publik yang mengeluarkan port atau tipe domain, termasuk di `wiring`, persistence dan messaging.

Penegasan setelah QA-02 atas `6681cb1`: aturan berlaku di semua file, dan yang dinilai adalah target `impl`, bukan lokasi file. Pengecualian `wiring` hanya untuk fungsi bebas dan tipe yang dideklarasikan di `wiring`. `impl` trait selain port pada tipe yang dapat dicapai dari luar tidak boleh mengeluarkan port lewat tipe asosiasi, hasil method atau argumen konversi (`Deref`, `AsRef`, `Borrow`, `Into`, `IntoIterator`, dan seterusnya). `From`/`TryFrom` menuju port atau domain ditolak bila sumbernya tipe crate; sumber std atau primitif diterima.

Di luar `application` dan `wiring`, item publik modul juga tidak boleh menyebut `outport`/`domain`. Crate lain (termasuk persistence, messaging, launchers) tidak boleh `use`, `type` atau `trait` publik maupun `pub(crate)` atas item itu.

Dampak bagi Sprint 1:

- Perintah, hasil dan error sebuah kasus penggunaan harus didefinisikan di `contracts`, bukan di `application`.
- Layanan sebaiknya struct tanpa generik dengan field privat `Box<dyn Port>`, dibuat di `wiring`. Layanan generik `Layanan<R>` tidak bisa dipanggil flows, karena flows tidak boleh menyebut batas `R: Port`.

## Keputusan pelaksana yang perlu diketahui reviewer

- Core hanya boleh bergantung pada crate core. Daftar izin eksternal di arch-check sengaja kosong.
- Crate kerangka belum saling bergantung; dependensi ditambahkan bersama kode pertama yang memakainya (cargo memperingatkan dependensi tak terpakai).
- Arah impor `src/api → src/<fitur> → src/ui` diartikan: fitur boleh mengimpor `api` dan `ui`; `api` dan `ui` tidak mengimpor fitur maupun satu sama lain.
- `src/api` hanya berisi `.gitkeep`; isinya milik S0-03.
- `appId` Android `id.rulysoft.calendar`: ditetapkan PO 22 Des 2026.

## Pembekuan arch-check (keputusan T1)

arch-check dibekukan untuk Sprint 0 setelah `3e48875`. Celah berikutnya hanya dicatat di sini, tidak diperbaiki dalam kartu ini. Batas yang tercatat di bawah ditinjau ulang di S0-05 atau Sprint 1.

## Hambatan dan batas pengukuran

- Pada verifikasi clone bersih `3e48875`, satu build salinan bersih di 02-I gagal (`rustc` keluar 1 untuk `launcher-api`, tanpa diagnostik, sebelum cacat diterapkan). Dua pengulangan 02-I dari clone yang sama lulus 16/16. Penyebab tidak diketahui.
- APK debug terbangun tetapi **belum dipasang atau dijalankan** di perangkat atau emulator.
- Build Android pertama 23 menit 55 detik, termasuk unduhan Gradle. Waktu unduhan tidak diukur terpisah. Build dari clone bersih selesai 7 detik karena memakai cache Gradle, Cargo dan npm mesin ini; checkout bersih di sini berarti sumber bersih, bukan mesin bersih.
- Gradle memperingatkan fitur usang yang tidak kompatibel dengan Gradle 10 (dari proyek template Capacitor).
- `npm audit`: 5 temuan tingkat tinggi, semuanya lewat `plist` yang dibawa `@capacitor/cli` (alat build, tidak ikut aset web). Perbaikan otomatis menurunkan CLI ke 0.0.113, jadi tidak diterapkan.
- arch-check memeriksa teks sumber, bukan resolusi nama. Lintasan yang dibentuk `macro_rules` tidak terlihat.
- Crate selain modul pemilik, persistence dan messaging hanya diperiksa pada `use`, `type` dan `trait`.
- Aturan (f) tidak memeriksa tanda tangan pada `impl Trait for`; yang diperiksa hanya apakah port atau domain keluar.
- Field `pub` bergenerik tanpa batas port (`pub struct K<T> { pub t: T }`) yang diisi port belum terdeteksi.
- Parameter berupa callback atau `&mut` di `wiring` dapat menyerahkan port ke pemanggil; hanya launchers yang bisa memanggilnya.
- Re-export glob ditandai menyeluruh: pemakai item lain dari crate pengekspor ikut dilaporkan.
- Build di Linux belum diuji; workflow CI menyusul di S0-05.
