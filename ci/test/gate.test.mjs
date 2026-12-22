import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { hashPohon, periksaBukti } from "../lib/bukti.mjs";
import { crap, gateCoverage, gateCrap, nilaiKelompok } from "../lib/gate.mjs";
import { fungsiLlvm, padukan as padukanRust, rentangTes } from "../lib/rust.mjs";
import { padukan as padukanTs, ukurBerkas } from "../lib/ts.mjs";
import { LABEL_REVIEWER, periksaDiff } from "../lint-diff.mjs";

test("05-D 95/100 lulus", () => assert.equal(gateCoverage(95, 100).status, "lulus"));
test("05-E 94/100 gagal", () => assert.equal(gateCoverage(94, 100).status, "gagal"));
test("coverage tidak dibulatkan", () => assert.equal(gateCoverage(18999, 20000).status, "gagal"));

test("05-F CC 10 tertutup penuh = 10, lulus", () => assert.deepEqual(crap(10, 100, 100), { nilai: 10, lulus: true }));
test("05-G CC 10, 99/100 = 10,0001, gagal", () => assert.deepEqual(crap(10, 99, 100), { nilai: 10.0001, lulus: false }));

test("05-H ada kode tetapi laporan kosong", () => {
  const l = nilaiKelompok({ fungsi: [], berkas: new Map() }, ["src/a.rs"]);
  assert.equal(l.status, "bukti tidak lengkap");
});
test("tanpa kode produksi: tanpa persentase", () => {
  const l = nilaiKelompok({ fungsi: [], berkas: new Map() }, []);
  assert.equal(l.coverage.status, "tanpa baris produksi");
  assert.equal(l.coverage.persen, undefined);
});

test("05-L coverage hanya per berkas menahan gate", () => {
  const hanyaPerBerkas = { data: [{ files: [{ filename: "src/a.rs", summary: { lines: { percent: 100 } } }] }] };
  const fungsi = padukanRust([{ file: "src/a.rs", nama: "f", awal: 1, akhir: 3, cc: 1 }], fungsiLlvm(hanyaPerBerkas, (f) => f));
  const l = gateCrap(fungsi);
  assert.match(l.status, /^tertahan: CRAP tak terukur/);
  assert.equal(l.rinci[0].crap, undefined);
});

test("closure: baris milik fungsi terdalam, tidak ganda", () => {
  const rentang = (a, ak, b, bk) => ({ start: { line: a, column: ak }, end: { line: b, column: bk } });
  const { fungsi, baris } = ukurBerkas({
    fnMap: { 0: { loc: rentang(1, 0, 6, null) }, 1: { loc: rentang(2, 20, 4, 3) } },
    statementMap: { 0: rentang(2, 2, 4, 3), 1: rentang(3, 4, 3, 10), 2: rentang(5, 2, 5, 9) },
    s: { 0: 1, 1: 0, 2: 1 },
  });
  assert.deepEqual([...fungsi[0].baris.keys()], [2, 5]);
  assert.deepEqual([...fungsi[1].baris], [[3, false]]);
  assert.equal(baris.size, 3);
});

test("05-J asersi dihapus membuat bukti lama usang", () => {
  const sumber = fileURLToPath(new URL("../../calibration/s0-05/ts", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "s0-05-"));
  try {
    cpSync(join(sumber, "src"), join(dir, "src"), { recursive: true });
    cpSync(join(sumber, "test"), join(dir, "test"), { recursive: true });
    const laporan = { hashPohon: hashPohon(dir) };
    assert.equal(periksaBukti(laporan, dir), "sah");
    const tes = join(dir, "test", "penuh.test.ts");
    writeFileSync(tes, readFileSync(tes, "utf8").replace(/^ *expect\(.*\n/m, ""));
    assert.equal(periksaBukti(laporan, dir), "bukti usang");
    assert.equal(periksaBukti({}, dir), "bukti tidak lengkap");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

for (const nama of ["ignore", "skip", "xit", "only", "pragma-rust", "pragma-ts", "snapshot"]) {
  test(`05-K diff ${nama} gagal tanpa label, lulus dengan label`, () => {
    const diff = readFileSync(new URL(`diffs/${nama}.diff`, import.meta.url), "utf8");
    assert.equal(periksaDiff(diff).lulus, false);
    assert.equal(periksaDiff(diff, [LABEL_REVIEWER]).lulus, true);
  });
}
test("05-K diff bersih lulus", () => {
  const diff = readFileSync(new URL("diffs/bersih.diff", import.meta.url), "utf8");
  assert.deepEqual(periksaDiff(diff), { temuan: [], lulus: true });
});

test("pencocokan CC ke fnMap: nama, arrow berbadan kurung, arrow bersarang", () => {
  const r = (a, ak, b, bk) => ({ start: { line: a, column: ak }, end: { line: b, column: bk } });
  const fungsi = [
    { decl: r(1, 16, 1, 17), loc: r(1, 30, 3, null), baris: "nama" },
    { decl: r(5, 13, 5, 24), loc: r(5, 24, 5, null), baris: "kurung" },
    { decl: r(5, 50, 5, 54), loc: r(5, 60, 5, 70), baris: "dalam" },
  ];
  const pesan = (line, column, awal) => ({ line, column, message: `${awal} has a complexity of 1. Maximum allowed is 0.` });
  const hasil = padukanTs([pesan(1, 8, "Function 'f'"), pesan(5, 39, "Arrow function"), pesan(5, 58, "Arrow function")], fungsi, "a.ts");
  assert.deepEqual(hasil.map((h) => h.baris), ["nama", "kurung", "dalam"]);
});

test("modul tes inline dikeluarkan; kode produksi di sekitarnya tidak", () => {
  const sumber = [
    "fn a() {}", "#[cfg(test)]", "mod tests {", "    fn t() {", "        if true {}", "    }", "}", "fn b() {}",
    "#[cfg(test)]", "fn pembantu() {}", "mod biasa {", "}",
  ].join("\n");
  assert.deepEqual(rentangTes(sumber), [[2, 7]]);
});

test("async fn: rekaman cangkang dan badan llvm-cov digabung menjadi satu fungsi", () => {
  const rekaman = (awal, akhir, baris) => ({ file: "a.rs", awal, akhir, baris: new Map(baris) });
  const cov = [rekaman(10, 12, [[10, true], [12, true]]), rekaman(12, 15, [[12, false], [13, false], [15, false]])];
  const [f] = padukanRust([{ file: "a.rs", nama: "f", awal: 10, akhir: 15, cc: 1 }], cov);
  assert.deepEqual([...f.baris], [[10, true], [12, true], [13, false], [15, false]]);
});

test("dua closure sebaris dipasangkan menurut kolom; jumlah tak sama = tak terukur", () => {
  const rekaman = (kolom, hit) => ({ file: "a.rs", awal: 9, akhir: 9, kolom, baris: new Map([[9, hit]]) });
  const cc = (n) => ({ file: "a.rs", nama: n, awal: 9, akhir: 9, cc: 1 });
  const pas = padukanRust([cc("luar"), cc("dalam")], [rekaman(78, false), rekaman(36, true)]);
  assert.deepEqual(pas.map((f) => f.baris.get(9)), [true, false]);
  assert.deepEqual(padukanRust([cc("luar"), cc("dalam")], [rekaman(36, true)]).map((f) => f.baris), [null, null]);
});

test("batas atas: hanya closure tanpa rekaman, CC 1-2, berkas terukur, paling banyak 10% fungsi", () => {
  const berkas = new Map([["a.rs", new Map([[1, false]])]]);
  const tanpa = (cc) => ({ file: "a.rs", nama: "<anonymous>", awal: 1, cc, baris: null, tanpaRekaman: true });
  const biasa = (n) => Array.from({ length: n }, () => ({ file: "a.rs", nama: "f", awal: 1, cc: 1, baris: new Map([[1, true]]) }));
  const satu = gateCrap([...biasa(9), tanpa(2)], berkas);
  assert.deepEqual([satu.status, satu.batasAtas, satu.maksimumTerukur, satu.maksimumBatasAtas], ["lulus", 1, 1, 6]);
  assert.deepEqual([satu.rinci[9].crap, satu.rinci[9].tercakup], [null, null]);
  assert.match(gateCrap([...biasa(8), tanpa(2)], berkas).status, /perlu tinjauan manusia/);
  for (const f of [tanpa(3), tanpa(0), tanpa(undefined), { ...tanpa(1), tanpaRekaman: false }]) {
    assert.match(gateCrap([...biasa(9), f], berkas).status, /tak terukur/);
  }
  assert.match(gateCrap([...biasa(9), tanpa(1)], new Map()).status, /tak terukur/);
});

test("pemetaan gagal atau inventaris tidak lengkap tidak lolos lewat batas atas", () => {
  const cc = [
    { file: "a.rs", nama: "f", awal: 1, akhir: 9, cc: 1 },
    { file: "a.rs", nama: "<anonymous>", awal: 4, akhir: 5, cc: 1 },
  ];
  const rekaman = (awal, akhir) => ({ file: "a.rs", awal, akhir, kolom: 1, baris: new Map([[awal, true]]) });
  assert.equal(padukanRust(cc, [rekaman(1, 9)])[1].tanpaRekaman, true);
  // Rekaman bergeser di rentang closure = pemetaan gagal.
  assert.equal(padukanRust(cc, [rekaman(1, 9), rekaman(4, 4)])[1].tanpaRekaman, false);
  // Fungsi induk tak terpetakan.
  assert.equal(padukanRust(cc, [rekaman(2, 9)])[1].tanpaRekaman, false);
  const luar = padukanRust(cc, [rekaman(1, 9), rekaman(20, 21)]);
  assert.equal(luar.tanpaPasangan.length, 1);
  assert.match(gateCrap([], new Map(), luar.tanpaPasangan).status, /inventaris/);
});
