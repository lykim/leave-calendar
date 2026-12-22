import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { BERKAS_GATE_LUAR, daftarBerkas, hashGate, hashPohon, periksaBukti } from "../lib/bukti.mjs";
import { crap, gateCoverage, gateCrap, nilaiKelompok } from "../lib/gate.mjs";
import { fungsiLlvm, padukan as padukanRust, rentangTes, gabungLlvm } from "../lib/rust.mjs";
import { padukan as padukanTs, ukurBerkas } from "../lib/ts.mjs";
import { bacaProfil } from "../lib/profil.mjs";
import { statusMutasi } from "../mutation.mjs";
import { nilaiTriase } from "../lib/triase.mjs";
import { ambilDiff, LABEL_REVIEWER, periksaDiff } from "../lint-diff.mjs";
import { ABAIKAN_DUPLIKASI, MIN_TOKEN } from "../duplication.mjs";
import { PRODUKSI } from "../groups.mjs";
import { BATAS_COVERAGE, BATAS_CRAP, CC_BATAS_ATAS, PERSEN_BATAS_ATAS } from "../lib/gate.mjs";
import { jalan } from "../lib/jalan.mjs";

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
    const laporan = { hashPohon: hashPohon(dir), hashGate: hashGate() };
    assert.equal(periksaBukti(laporan, dir, "konfigurasi-lain"), "bukti usang");
    assert.equal(periksaBukti({ hashPohon: laporan.hashPohon }, dir), "bukti tidak lengkap");
    assert.equal(periksaBukti(laporan, dir), "sah");
    const tes = join(dir, "test", "penuh.test.ts");
    writeFileSync(tes, readFileSync(tes, "utf8").replace(/^ *expect\(.*\n/m, ""));
    assert.equal(periksaBukti(laporan, dir), "bukti usang");
    assert.equal(periksaBukti({}, dir), "bukti tidak lengkap");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

for (const nama of ["ignore", "skip", "xit", "only", "pragma-rust", "pragma-ts", "snapshot", "triase", "fixme", "skip-konteks", "skip-baris-baru", "cfg-mati"]) {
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

test("gabungan sumber: baris dari proses lain menambah coverage dan sumbernya tercatat", () => {
  const cov = (hit) => ({ data: [{ functions: [{ filenames: ["a.rs"], regions: [[1, 1, 3, 2, hit, 0, 0, 0]] }] }] });
  const sumber = (label, hit) => ({ label, cov: cov(hit), keRelatif: (f) => f });
  const [f] = gabungLlvm([sumber("tes", 0), sumber("smoke:api", 5)]);
  assert.deepEqual([[...f.baris.values()], f.sumber], [[true, true, true], ["smoke:api"]]);
});

test("profil dari revisi atau isi pohon lain ditolak", () => {
  const dir = mkdtempSync(join(tmpdir(), "profil-"));
  try {
    writeFileSync(join(dir, "produksi.json"), JSON.stringify({ revisi: "a", hashPohon: "h", biner: "x", awalan: "/src/", data: [] }));
    assert.equal(bacaProfil(dir, "produksi", { revisi: "a", hashPohon: "h" }).keRelatif("/src/b.rs"), "b.rs");
    assert.equal(bacaProfil(dir, "fixture", { revisi: "a", hashPohon: "h" }), null);
    for (const kini of [{ revisi: "b", hashPohon: "h" }, { revisi: "a", hashPohon: "i" }]) {
      assert.throws(() => bacaProfil(dir, "produksi", kini), /bukti usang/);
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const mut = (baris, hasil, isi = {}) => ({ berkas: "a.ts", baris, kolom: 1, barisAkhir: baris, kolomAkhir: 5, mutator: "X", mutan: "", sha256Sumber: "h", hasil, ...isi });
const ent = (baris, status, isi = {}) => ({ ...mut(baris), hasil: undefined, kelompok: "g", status, alasan: "sebab", ...isi });
const LOOP = { bukti: "Hit limit reached (101/100)" };

test("triase: kategori terpisah; setara hanya survivor, timeout-loop hanya Hit limit reached", () => {
  const mutan = [mut(1, "lolos"), mut(2, "timeout", LOOP), mut(3, "tertangkap"), mut(4, "tak-valid")];
  const r = nilaiTriase("g", mutan, [ent(1, "setara"), ent(2, "timeout-loop")]);
  assert.deepEqual(r.kategori, { total: 4, terbunuh: 1, setara: 1, timeoutLoop: 1, takValid: 1, terbuka: 0 });
  assert.equal(statusMutasi(r), "lulus");
});

test("triase negatif: identitas berubah, timeout biasa, survivor baru, error, ganda, ambigu", () => {
  const tertahan = (mutan, entri) => statusMutasi(nilaiTriase("g", [mut(9, "tertangkap"), ...mutan], entri));
  for (const isi of [{ kolomAkhir: 6 }, { mutan: "x" }, { mutator: "Y" }, { sha256Sumber: "i" }]) {
    const r = nilaiTriase("g", [mut(1, "lolos", isi)], [ent(1, "setara")]);
    assert.deepEqual([r.kategori.terbuka, r.kategori.setara, r.usang.length], [1, 0, 1], JSON.stringify(isi));
  }
  assert.equal(tertahan([mut(2, "timeout")], [ent(2, "timeout-loop")]), "tertahan");
  assert.equal(tertahan([mut(2, "timeout", LOOP)], [ent(2, "setara")]), "tertahan");
  assert.equal(tertahan([mut(1, "lolos")], []), "tertahan");
  assert.equal(tertahan([mut(1, "tanpa-tes")], [ent(1, "setara")]), "tertahan");
  assert.equal(tertahan([mut(1, "error")], []), "tertahan");
  assert.equal(tertahan([mut(1, "lolos")], [ent(1, "setara"), ent(1, "setara")]), "tertahan");
  assert.equal(tertahan([mut(1, "lolos"), mut(1, "tertangkap")], [ent(1, "setara")]), "tertahan");
});

test("triase: entri pada mutant tertangkap atau tak terpakai hanya peringatan, tanpa kredit", () => {
  const r = nilaiTriase("g", [mut(1, "tertangkap")], [ent(1, "setara"), ent(7, "timeout-loop")]);
  assert.deepEqual([r.kategori.setara, r.usang.length, statusMutasi(r)], [0, 2, "lulus"]);
});

test("triase cacat gagal; semua mutant tak valid bukan lulus", () => {
  for (const buruk of [ent(1, "setara", { alasan: "" }), ent(1, "diabaikan"), ent(1, "setara", { sha256Sumber: undefined })]) {
    assert.equal(statusMutasi(nilaiTriase("g", [mut(1, "lolos")], [buruk])), "gagal", JSON.stringify(buruk));
  }
  assert.equal(statusMutasi(nilaiTriase("g", [mut(1, "tak-valid")], [])), "bukti tidak lengkap");
  assert.equal(statusMutasi(nilaiTriase("g", [], [])), "tanpa baris produksi");
});

test("05-K .gitattributes `-diff` tidak menyembunyikan .skip", () => {
  const dir = mkdtempSync(join(tmpdir(), "atribut-"));
  const git = (...a) => jalan("git", ["-c", "user.name=uji", "-c", "user.email=uji@uji", ...a], { cwd: dir, diam: true });
  try {
    git("init", "-q", "-b", "main");
    writeFileSync(join(dir, "a.test.ts"), "it('a', f);\n");
    git("add", "-A");
    git("commit", "-qm", "awal");
    git("checkout", "-qb", "ubah");
    writeFileSync(join(dir, ".gitattributes"), "*.test.ts -diff\n");
    writeFileSync(join(dir, "a.test.ts"), `it.${"skip"}('a', f);\n`);
    git("add", "-A");
    git("commit", "-qm", "ubah");
    assert.deepEqual(periksaDiff(ambilDiff("main", dir)).temuan.map((t) => t.jenis), ["skip"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Konfigurasi gate dipatok: melonggarkannya harus mengubah tes ini juga, sehingga terlihat di diff.
test("pengecualian kelompok produksi tidak bertambah diam-diam", () => {
  assert.deepEqual(
    PRODUKSI.map((g) => [g.nama, g.akar, g.sumber.source, g.kecuali?.source, g.tanpaPaket, g.mutasi]),
    [
      ["rust", "backend", String.raw`^(adapters|core|launchers)\/.*\/src\/.*\.rs$`, String.raw`\/tests(\.rs$|\/)|^adapters\/persistence\/src\/fixture\.rs$|^launchers\/api-test\/`, ["launcher-api-test"], undefined],
      ["rust-fixture", "backend", String.raw`^(adapters\/persistence\/src\/fixture\.rs|launchers\/api-test\/src\/.*\.rs)$`, undefined, undefined, false],
      ["typescript", "frontend", String.raw`^src\/.*\.tsx?$`, String.raw`(\.d\.ts|\.test\.tsx?)$`, undefined, undefined],
    ],
  );
});

test("ambang gate dan duplikasi tidak dilonggarkan", () => {
  assert.deepEqual([BATAS_CRAP, BATAS_COVERAGE, CC_BATAS_ATAS, PERSEN_BATAS_ATAS, MIN_TOKEN], [10n, 95, 2, 10, 50]);
  assert.equal(ABAIKAN_DUPLIKASI, "**/node_modules/**,**/target/**,**/*.d.ts,**/*.test.*,**/tests/**");
});

test("coverage rendah tidak bisa berstatus lulus walau CRAP lulus", () => {
  const berkas = new Map([["a.rs", new Map([[1, true], [2, false]])]]);
  const l = nilaiKelompok({ fungsi: [{ file: "a.rs", nama: "f", awal: 1, cc: 1, baris: berkas.get("a.rs") }], berkas }, ["a.rs"]);
  assert.deepEqual([l.coverage.status, l.crap.status, l.status], ["gagal", "lulus", "tidak lulus"]);
});

test("#[cfg(test)] di komentar atau string tidak membuang fungsi produksi", () => {
  for (const [buka, tutup] of [["/*", "*/"], ["/* /* */", "*/"], ['const S: &str = r#"', '"#;'], ['const S: &str = "', '";']]) {
    const sumber = [buka, "#[cfg(test)]", "mod x {", tutup, "fn produksi() {}", "}"].join("\n");
    assert.deepEqual(rentangTes(sumber), [], buka);
  }
  assert.deepEqual(rentangTes('// "\n#[cfg(test)]\nmod tests {\n    const C: char = \'"\';\n}'), [[2, 5]]);
});

// `.gitignore` pernah menelan folder gate (`coverage/`): lolos lokal, hilang di CI.
test("tidak ada berkas gate yang diabaikan git", () => {
  const akar = fileURLToPath(new URL("../../", import.meta.url));
  const r = jalan("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "--", "ci", ":!ci/node_modules"], { cwd: akar, diam: true });
  assert.equal(r.stdout.trim(), "");
});

test("berkas instrumentasi ada dan ikut hashGate", () => {
  const ci = fileURLToPath(new URL("../", import.meta.url));
  const masuk = daftarBerkas(ci).map((f) => f.replaceAll("\\", "/"));
  assert.ok(masuk.some((f) => f.endsWith("instrumentasi/compose.yml")), "compose.yml");
  // Dockerfile-nya di e2e/ (syarat bake Compose), jadi dijamin lewat BERKAS_GATE_LUAR, bukan lewat pohon ci/.
  for (const f of BERKAS_GATE_LUAR) {
    assert.ok(existsSync(f), f);
    assert.ok(f.replaceAll("\\", "/").endsWith("e2e/launchers-instrumentasi.Dockerfile"), f);
  }
  assert.notEqual(hashGate(), hashGate(ci, []), "Dockerfile instrumentasi harus mengubah hashGate");
  // Berkas gate di luar ci/ juga tidak boleh diabaikan git.
  const akar = fileURLToPath(new URL("../../", import.meta.url));
  const r = jalan("git", ["check-ignore", "-q", "--no-index", ...BERKAS_GATE_LUAR], { cwd: akar, diam: true, bolehGagal: true });
  assert.equal(r.status, 1, "berkas gate luar diabaikan git");
});
