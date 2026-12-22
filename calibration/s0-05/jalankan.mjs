// Kalibrasi alat S0-05: menjalankan alat sungguhan pada paket kalibrasi dan memeriksa hasil yang DIHARAPKAN.
// Keluar 0 = alat berperilaku seperti dihitung manual. Ini bukan hasil kode produksi.
// Pemakaian: node calibration/s0-05/jalankan.mjs   (hasil mentah: reports/kalibrasi-hasil-mentah.json)
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { duplikasi } from "../../ci/duplication.mjs";
import { KALIBRASI } from "../../ci/groups.mjs";
import { hashPohon, periksaBukti } from "../../ci/lib/bukti.mjs";
import { gateCrap, nilaiKelompok } from "../../ci/lib/gate.mjs";
import { jalan } from "../../ci/lib/jalan.mjs";
import * as rust from "../../ci/lib/rust.mjs";
import { ukur } from "../../ci/measure.mjs";
import { mutasi, statusMutasi } from "../../ci/mutation.mjs";
import { nilaiTriase } from "../../ci/lib/triase.mjs";

const di = fileURLToPath(new URL(".", import.meta.url));
const [grupRust, grupTs] = KALIBRASI;
const hasil = {};
let gagal = 0;

function kasus(id, isi) {
  const mulai = Date.now();
  try {
    hasil[id] = { status: "sesuai harapan", ...isi() };
  } catch (e) {
    gagal++;
    hasil[id] = { status: "TIDAK SESUAI", galat: e.message };
  }
  hasil[id].detik = Math.round((Date.now() - mulai) / 100) / 10;
  console.log(`${hasil[id].status.padEnd(15)} ${String(hasil[id].detik).padStart(6)} s  ${id}`);
  if (hasil[id].galat) console.log(hasil[id].galat);
}

const kontrol = (l) => l.crap.rinci.find((f) => /kontrol\./.test(f.file));

const laporan = {};
for (const [bahasa, g, penuh, sebagian, asersi] of [
  ["rust", grupRust, ["penuh"], ["sebagian"], "tests/penuh.rs"],
  ["ts", grupTs, ["test/penuh.test.ts"], ["test/sebagian.test.ts"], "test/penuh.test.ts"],
]) {
  kasus(`05-F ${bahasa}: 100/100 baris`, () => {
    const l = ukur(g, penuh);
    laporan[bahasa] = l;
    const k = kontrol(l);
    assert.deepEqual([k.cc, k.tercakup, k.total, k.crap, k.status], [10, 100, 100, 10, "lulus"]);
    return { kontrol: k };
  });
  kasus(`05-G ${bahasa}: 99/100 baris`, () => {
    const k = kontrol(ukur(g, sebagian));
    assert.deepEqual([k.cc, k.tercakup, k.total, k.crap, k.status], [10, 99, 100, 10.0001, "gagal"]);
    return { kontrol: k };
  });
  kasus(`05-J ${bahasa}: asersi dihapus setelah pengukuran`, () => {
    const akar = join(di, bahasa);
    const berkas = join(akar, asersi);
    const asli = readFileSync(berkas, "utf8");
    assert.equal(periksaBukti(laporan[bahasa], akar), "sah");
    try {
      writeFileSync(berkas, asli.replace(/^\s*(expect\(|assert!\().*\n/m, ""));
      const status = periksaBukti(laporan[bahasa], akar);
      assert.equal(status, "bukti usang");
      return { sebelum: "sah", sesudah: status };
    } finally {
      writeFileSync(berkas, asli);
    }
  });
}

kasus("05-H: kode ada, laporan coverage kosong", () => {
  const akar = join(di, "rust");
  const cc = rust.fungsiRca(JSON.parse(jalan("rust-code-analysis-cli", ["-m", "-O", "json", "-p", "src/mutan.rs"], { cwd: akar }).stdout), "src/mutan.rs");
  const fungsi = rust.padukan(cc, rust.fungsiLlvm({ data: [{ functions: [] }] }, (f) => f));
  const l = nilaiKelompok({ fungsi, berkas: new Map() }, ["src/mutan.rs"]);
  assert.equal(l.status, "bukti tidak lengkap");
  return { laporan: l };
});

kasus("closure tanpa rekaman rustc: CC <= 2 lulus batas atas, CC 3 tertahan", () => {
  const akar = join(di, "rust");
  const nyata = ukur(grupRust).crap.rinci.find((f) => /sepele\./.test(f.file) && f.nama === "<anonymous>");
  assert.deepEqual([nyata.cc, nyata.status, nyata.crap, nyata.tercakup, nyata.batasAtas], [1, "lulus (batas atas)", null, null, 2]);
  // CC diukur sungguhan; rekaman coverage sengaja dikosongkan karena rustc selalu merekam closure bercabang.
  const cc = rust.fungsiRca(JSON.parse(jalan("rust-code-analysis-cli", ["-m", "-O", "json", "-p", "batas/closure.rs"], { cwd: akar }).stdout), "batas/closure.rs");
  const induk = { file: "batas/closure.rs", awal: cc[0].awal, akhir: cc[0].akhir, kolom: 1, baris: new Map([[cc[0].awal, true]]) };
  const closure = rust.padukan(cc, [induk]).filter((f) => f.nama === "<anonymous>");
  assert.deepEqual(closure.map((f) => f.cc), [2, 3]);
  const berkas = new Map([["batas/closure.rs", new Map([[1, true]])]]);
  const [dua, tiga] = closure.map((f) => gateCrap([f], berkas).rinci[0]);
  assert.deepEqual([dua.status, dua.crap, dua.batasAtas, tiga.status], ["lulus (batas atas)", null, 6, "tak terukur"]);
  // Berkas terukur saja tidak cukup: tanpa pemetaan fungsi induk, closure tetap tertahan.
  assert.equal(gateCrap(rust.padukan(cc, []), berkas).rinci[1].status, "tak terukur");
  const biasa = (n) => Array.from({ length: n }, () => ({ file: "batas/closure.rs", nama: "f", awal: 1, cc: 1, baris: new Map([[1, true]]) }));
  const sepuluh = gateCrap([...biasa(9), closure[0]], berkas).status;
  const sembilan = gateCrap([...biasa(8), closure[0]], berkas).status;
  assert.equal(sepuluh, "lulus");
  assert.match(sembilan, /^tertahan: 1 dari 9 /);
  return { nyata, dua, tiga, sepuluh, sembilan };
});

kasus("proses anak terbaca tercakup; profil fixture tidak menambah coverage produksi", () => {
  const akar = join(di, "rust");
  const dirProfil = join(akar, "target", "profil-kalibrasi");
  mkdirSync(dirProfil, { recursive: true });
  const meta = {
    revisi: jalan("git", ["rev-parse", "HEAD"], { cwd: akar, diam: true }).stdout.trim(),
    hashPohon: hashPohon(akar),
    awalan: `${join(akar)}`.replace(/[\\/]?$/, sep),
  };
  for (const [nama, contoh] of [["produksi", "proses_anak"], ["fixture", "proses_fixture"]]) {
    const keluaran = join(dirProfil, `${contoh}.cov`);
    jalan("cargo", ["llvm-cov", "clean", "--workspace"], { cwd: akar });
    jalan("cargo", ["llvm-cov", "run", "--locked", "--example", contoh, "--json", "--output-path", keluaran], { cwd: akar });
    const { data } = JSON.parse(readFileSync(keluaran, "utf8"));
    writeFileSync(join(dirProfil, `${nama}.json`), JSON.stringify({ ...meta, biner: contoh, data }));
  }
  const nilai = (profil) => {
    const l = ukur({ ...grupRust, profil }, ["lemah"], { dirProfil });
    return Object.fromEntries(
      l.crap.rinci.filter((f) => /anak\./.test(f.file)).map((f) => [f.nama, [f.tercakup, f.total, f.sumber]]),
    );
  };
  const tanpa = nilai(undefined);
  const produksi = nilai("produksi");
  assert.equal(tanpa.hanya_anak[0], 0);
  assert.deepEqual(produksi.hanya_anak, [3, 3, ["smoke:proses_anak"]]);
  assert.equal(produksi.hanya_fixture[0], 0);
  return { tanpa, produksi };
});

kasus("05-L: ekspor llvm-cov --summary-only (hanya per berkas)", () => {
  const akar = join(di, "rust");
  const r = jalan("cargo", ["llvm-cov", "--locked", "--test", "penuh", "--json", "--summary-only"], { cwd: akar, diam: true });
  const cov = JSON.parse(r.stdout);
  const cc = rust.fungsiRca(JSON.parse(jalan("rust-code-analysis-cli", ["-m", "-O", "json", "-p", "src/kontrol.rs"], { cwd: akar }).stdout), "src/kontrol.rs");
  const l = gateCrap(rust.padukan(cc, rust.fungsiLlvm(cov, () => "src/kontrol.rs")));
  assert.match(l.status, /^tertahan/);
  return { gate: l.status };
});

kasus("fungsi tak dipanggil, closure dan makro (turunan baris per fungsi)", () => {
  const rinci = (l, nama, baris) => l.crap.rinci.find((f) => f.nama === nama && f.baris === baris);
  const r = ukur(grupRust);
  const t = ukur(grupTs);
  const pasangan = (f) => [f.tercakup, f.total];
  assert.deepEqual(pasangan(rinci(r, "tak_dipanggil", 3)), [0, 4]);
  assert.deepEqual(pasangan(rinci(r, "bersarang", 8)), [5, 6]);
  assert.deepEqual(pasangan(rinci(r, "<anonymous>", 13)), [0, 4]);
  assert.deepEqual(pasangan(rinci(r, "pakai_makro", 32)), [3, 3]);
  assert.deepEqual(pasangan(rinci(r, "ditunggu", 3)), [4, 4]);
  // Dibuat tanpa ditunggu: hanya baris tanda tangan dan kurung buka yang jalan.
  assert.equal(rinci(r, "tak_ditunggu", 8).tercakup < rinci(r, "tak_ditunggu", 8).total, true);
  assert.deepEqual(pasangan(rinci(t, "Arrow function", 7)), [0, 2]);
  assert.deepEqual(pasangan(rinci(t, "Arrow function", 16)), [0, 1]);
  // Jumlah baris per fungsi harus sama dengan ringkasan baris llvm-cov sendiri.
  const cov = JSON.parse(readFileSync(join(di, "rust", "target", "llvm-cov.json"), "utf8"));
  const jumlah = (akhiran) => {
    const llvm = cov.data[0].files.find((f) => f.filename.endsWith(akhiran)).summary.lines;
    const milik = r.crap.rinci.filter((f) => f.file.endsWith(akhiran));
    const turunan = [milik.reduce((n, f) => n + f.total, 0), milik.reduce((n, f) => n + f.tercakup, 0)];
    assert.deepEqual(turunan, [llvm.count, llvm.covered], akhiran);
    return { llvm: [llvm.count, llvm.covered], turunan };
  };
  return { rust: r.crap.rinci, ts: t.crap.rinci, banding: { bentuk: jumlah("bentuk.rs"), serupa: jumlah("serupa.rs") }, coverage: [r.coverage, t.coverage] };
});

let mutasiTs;
for (const [bahasa, g] of [["rust", grupRust], ["ts", grupTs]]) {
  kasus(`05-I ${bahasa}: mutant lolos, lalu tertangkap setelah tes diperkuat`, () => {
    const mutan = (l) => l.lolos.filter((m) => /src\/mutan\./.test(m));
    const lemah = mutasi(g);
    if (bahasa === "ts") mutasiTs = lemah;
    assert.equal(lemah.status, "tertahan");
    assert.equal(mutan(lemah).length, 1, "mutant kontrol harus lolos dari tes lemah");
    const kuat = mutasi(g, { kuat: true });
    assert.deepEqual(mutan(kuat), []);
    return { kontrol: mutan(lemah), lemah: { ...lemah, mutan: undefined, triase: undefined }, kuat: { total: kuat.total, tertangkap: kuat.tertangkap, lolos: kuat.lolos.length } };
  });
}

kasus("triase mutasi: survivor tanpa entri tertahan; beralasan lulus; identitas, timeout biasa, alasan kosong ditolak", () => {
  const nyata = mutasiTs.mutan.filter((m) => m.hasil !== "tertangkap" && m.hasil !== "tak-valid");
  assert.ok(nyata.length > 0);
  // Run kalibrasi nyata; hasil yang tidak bisa ditriase (timeout/error/tanpa tes) disamakan jadi survivor untuk kasus positif.
  const mutan = mutasiTs.mutan.map((m) => (nyata.includes(m) ? { ...m, hasil: "lolos" } : m));
  const entri = mutan.filter((m) => m.hasil === "lolos").map((m) => ({ ...m, kelompok: grupTs.nama, status: "setara", alasan: "kalibrasi" }));
  const nilai = (mut, e) => statusMutasi(nilaiTriase(grupTs.nama, mut, e));
  const satu = mutan.findIndex((m) => m.hasil === "lolos");
  const ganti = (isi) => mutan.map((m, i) => (i === satu ? { ...m, ...isi } : m));
  const sebagaiLoop = entri.map((e, i) => (i === 0 ? { ...e, status: "timeout-loop" } : e));
  const hasilKasus = {
    tanpaEntri: nilai(mutan, []),
    survivorBaru: nilai(mutan, entri.slice(1)),
    beralasan: nilai(mutan, entri),
    identitasBerubah: nilai(ganti({ sha256Sumber: "lain" }), entri),
    timeoutBiasa: nilai(ganti({ hasil: "timeout", bukti: undefined }), sebagaiLoop),
    timeoutLoop: nilai(ganti({ hasil: "timeout", bukti: "Hit limit reached (101/100)" }), sebagaiLoop),
    alasanKosong: nilai(mutan, [{ ...entri[0], alasan: " " }, ...entri.slice(1)]),
  };
  assert.deepEqual(hasilKasus, {
    tanpaEntri: "tertahan", survivorBaru: "tertahan", beralasan: "lulus", identitasBerubah: "tertahan",
    timeoutBiasa: "tertahan", timeoutLoop: "lulus", alasanKosong: "gagal",
  });
  return { survivor: entri.length, hasil: hasilKasus };
});

kasus("05-I: dua fungsi serupa (jscpd)", () => {
  const l = duplikasi(["calibration/s0-05/rust/src", "calibration/s0-05/ts/src"]);
  assert.equal(l.temuan.length, 2);
  assert.ok(l.temuan.every((t) => /serupa\./.test(t.a) && /serupa\./.test(t.b)));
  return { temuan: l.temuan };
});

// Ditulis ke reports/ (diabaikan git): menimpa berkas yang dikomit membuat bukti gate tercatat `pohonKotor`.
const folderHasil = join(di, "..", "..", "reports");
mkdirSync(folderHasil, { recursive: true });
writeFileSync(join(folderHasil, "kalibrasi-hasil-mentah.json"), `${JSON.stringify(hasil, null, 2)}\n`);
console.log(gagal ? `${gagal} kasus tidak sesuai` : "semua kasus kalibrasi sesuai harapan");
process.exit(gagal ? 1 : 0);
