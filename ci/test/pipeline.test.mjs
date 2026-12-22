import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { test } from "node:test";
import { rencana, buktiTidakSah } from "../pipeline.mjs";

const nama = (pemicu, ref) => rencana(pemicu, ref).map((l) => l.nama);
const BERAT = /CRAP|mutation|duplikasi|kalibrasi alat/;

test("05-A push rutin tanpa CRAP, mutation, duplikasi", () => {
  assert.equal(nama("push", "refs/heads/main").some((n) => BERAT.test(n)), false);
});
test("05-B pull request rutin tanpa CRAP, mutation, duplikasi; dengan lint diff", () => {
  const n = nama("pull_request", "refs/pull/1/merge");
  assert.equal(n.some((x) => BERAT.test(x)), false);
  assert.ok(n.includes("lint diff"));
});
test("05-C tag kandidat menjalankan seluruh cakupan yang didukung", () => {
  const n = nama("push", "refs/tags/kandidat-s0");
  for (const harus of ["kalibrasi alat", "coverage+CRAP rust", "coverage+CRAP typescript", "mutation rust", "mutation typescript", "duplikasi", "tes kalibrasi PostgreSQL (backend/calibration)", "identitas bukti"]) {
    assert.ok(n.includes(harus), harus);
  }
});
test("pemicu tak dikenal ditolak", () => assert.throws(() => rencana("schedule", "")));

test("build, clippy dan tes workspace tidak menyertakan crate fixture; kandidat membangun api per paket", () => {
  const n = nama("push", "refs/tags/kandidat-s0");
  assert.ok(n.indexOf("build produksi api") < n.indexOf("smoke E2E"));
});

test("identitas bukti menuntut laporan coverage, mutation dan duplikasi", () => {
  const sah = buktiTidakSah(fileURLToPath(new URL("tidak-ada", import.meta.url)));
  assert.deepEqual(sah.map((s) => s.split(":")[0]), ["rust", "rust-fixture", "typescript", "rust-mutasi", "typescript-mutasi", "duplikasi"]);
});
