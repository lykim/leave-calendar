// Pasang dependensi dan alat berversi tetap. Pemakaian: node ci/setup.mjs <rutin|kandidat>
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { jalan, REPO } from "./lib/jalan.mjs";

const repo = fileURLToPath(REPO);
const jenis = process.argv[2] === "kandidat" ? "kandidat" : "rutin";
const run = (dir, cmd, ...args) => process.stdout.write(jalan(cmd, args, { cwd: join(repo, dir) }).stdout ?? "");

for (const dir of ["frontend", "contracts", "ci"]) run(dir, "npm", "ci");
if (jenis === "kandidat") {
  run("calibration/s0-05/ts", "npm", "ci");
  for (const [crate, versi] of [["cargo-llvm-cov", "0.9.4"], ["cargo-mutants", "27.1.0"], ["rust-code-analysis-cli", "0.0.25"]]) {
    run(".", "cargo", "install", crate, "--version", versi, "--locked");
  }
  // Komponen dipasang pada toolchain yang dipakai tiap workspace.
  for (const dir of ["backend", "calibration/s0-05/rust"]) run(dir, "rustup", "component", "add", "llvm-tools-preview");
}
