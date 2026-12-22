#!/usr/bin/env node
// Uji arsitektur backend (ADR-001, ADR-002). Hanya Node dan cargo, tanpa paket pihak ketiga.
// Pakai: node arch-check.mjs [direktori-workspace]
// Keluar 0 = lulus, 1 = ada pelanggaran, 2 = pemeriksaan tidak bisa dijalankan.
//
// (a) crate core hanya boleh bergantung pada crate core (daftar izin, jadi adapter dan framework ditolak)
// (b) tidak ada siklus antar-crate core, termasuk lewat dev-dependency
// (c) core/flows hanya memakai `<modul>::application`
// (d) `<modul lain>::domain` dan `::outport` hanya untuk adapters/persistence, adapters/messaging dan launchers;
//     core, flows dan adapters/http hanya memakai application (dan contracts, kecuali flows)
// (e) modul core tidak mengekspor ulang domain atau outport, dan akarnya hanya membuka modul yang dikenal
//
// Batas: pemeriksaan teks, bukan resolusi nama. Lintasan yang dibentuk makro tidak terlihat.

import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// Dependensi luar yang boleh dipakai core. Sengaja kosong: menambahnya adalah keputusan yang direview.
const ALLOWED_EXTERNAL = new Set();

const root = resolve(process.argv[2] ?? join(dirname(fileURLToPath(import.meta.url)), ".."));

// --no-deps: graf dibaca dari manifest tanpa resolusi, sehingga siklus sampai ke pemeriksaan (b)
// (cargo sendiri menolaknya saat resolusi) dan pemeriksaan tidak butuh jaringan.
const meta = spawnSync(
  "cargo",
  ["metadata", "--format-version", "1", "--no-deps", "--offline", "--manifest-path", join(root, "Cargo.toml")],
  { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
);
if (meta.status !== 0) {
  console.error(`arch-check: cargo metadata gagal\n${meta.stderr ?? meta.error}`);
  process.exit(2);
}

const rel = (path) => relative(root, path).split(sep).join("/");
const packages = JSON.parse(meta.stdout).packages.map((p) => ({ ...p, dir: dirname(p.manifest_path) }));
const core = packages.filter((p) => rel(p.dir).startsWith("core/"));
const flows = core.find((p) => rel(p.dir) === "core/flows");
const modules = core.filter((p) => p !== flows);
if (!flows || modules.length === 0) {
  console.error(`arch-check: core/flows atau modul core tidak ditemukan di ${root}`);
  process.exit(2);
}

const violations = [];
const report = (rule, location, message) => violations.push(`PELANGGARAN [${rule}] ${location}: ${message}`);

const crateName = (name) => name.replaceAll("-", "_");
const coreByDir = new Map(core.map((p) => [resolve(p.dir), p]));
const coreTarget = (dep) => (dep.path ? coreByDir.get(resolve(dep.path)) : undefined);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function rustFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "target" ? [] : rustFiles(path);
    return entry.name.endsWith(".rs") ? [path] : [];
  });
}

// Ganti komentar dan literal dengan spasi; nomor baris tetap.
function code(path) {
  return readFileSync(path, "utf8").replace(
    /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\br(#*)"[\s\S]*?"\1|"(?:\\[\s\S]|[^"\\])*"|'(?:\\.[^'\n]*|[^'\\\n])'/g,
    (match) => match.replace(/[^\n]/g, " "),
  );
}
const lineAt = (text, index) => text.slice(0, index).split("\n").length;

function manifestLine(pkg, dep) {
  const name = escapeRegex(dep.rename ?? dep.name);
  const lines = readFileSync(pkg.manifest_path, "utf8").split("\n");
  const at = lines.findIndex((l) => new RegExp(`^\\s*(${name}\\s*[=.]|\\[.*dependencies\\.${name}\\])`).test(l));
  return `${rel(pkg.manifest_path)}:${at + 1 || 1}`;
}

function sourceUses(pkg, alias) {
  const pattern = new RegExp(`\\b${alias}\\s*::|\\b(use|extern\\s+crate)\\s+(::)?${alias}\\b`, "g");
  return rustFiles(pkg.dir).flatMap((file) => {
    const text = code(file);
    return [...text.matchAll(pattern)].map((m) => `${rel(file)}:${lineAt(text, m.index)}`);
  });
}

// (a)
for (const pkg of core) {
  for (const dep of pkg.dependencies) {
    if (coreTarget(dep) || ALLOWED_EXTERNAL.has(dep.name)) continue;
    const uses = sourceUses(pkg, crateName(dep.rename ?? dep.name));
    report(
      "a",
      manifestLine(pkg, dep),
      `crate core \`${pkg.name}\` bergantung pada \`${dep.name}\` di luar core (adapter atau framework)` +
        (uses.length ? `; diimpor di ${uses.join(", ")}` : ""),
    );
  }
}

// (b)
const state = new Map();
const path = [];
function visit(pkg) {
  state.set(pkg, "aktif");
  path.push(pkg);
  for (const dep of pkg.dependencies) {
    const next = coreTarget(dep);
    if (!next) continue;
    if (state.get(next) === "aktif") {
      const cycle = [...path.slice(path.indexOf(next)), next];
      const edges = cycle.slice(0, -1).map((from, i) => {
        const edge = from.dependencies.find((d) => coreTarget(d) === cycle[i + 1]);
        return manifestLine(from, edge);
      });
      report("b", edges.join(", "), `siklus antar-crate core: ${cycle.map((p) => p.name).join(" -> ")}`);
    } else if (!state.has(next)) {
      visit(next);
    }
  }
  path.pop();
  state.set(pkg, "selesai");
}
for (const pkg of core) if (!state.has(pkg)) visit(pkg);

// Uraikan pohon `use a::{b, c::{d as e}}` menjadi daftar lintasan.
function expandUse(tree) {
  const tokens = tree.match(/::|[{},*]|\bas\b|[A-Za-z_]\w*/g) ?? [];
  let at = 0;
  const parse = (prefix) => {
    if (tokens[at] === "::") at++;
    if (tokens[at] === "{") {
      at++;
      const out = [];
      while (at < tokens.length && tokens[at] !== "}") {
        out.push(...parse(prefix));
        if (tokens[at] === ",") at++;
      }
      at++;
      return out;
    }
    const segments = [...prefix, tokens[at++]];
    if (tokens[at] === "::") return parse(segments);
    if (tokens[at] === "as") at += 2;
    return [segments];
  };
  return parse([]);
}

// (c) dan (d): lintasan `<modul>::<bagian>` dari luar modul pemilik, lewat `use` maupun ditulis lengkap.
const useStatement = /\b(?:use|extern\s+crate)\s+([^;]+);/g;
// Implementasi port dan perakitan (ADR-001-C, ADR-002 butir 5). Selain ini, termasuk adapters/http, ditolak.
const mayUsePorts = (dir) => ["adapters/persistence", "adapters/messaging"].includes(dir) || dir.startsWith("launchers/");

for (const pkg of packages) {
  const dir = rel(pkg.dir);
  if (mayUsePorts(dir)) continue;
  const isFlows = pkg === flows;
  const allowed = isFlows ? ["application"] : ["application", "contracts"];
  // Nama yang dipakai crate ini untuk menyebut modul core lain (termasuk rename di manifest).
  const aliases = new Map(
    pkg.dependencies.flatMap((dep) => {
      const target = coreTarget(dep);
      return target && target !== flows && target !== pkg ? [[crateName(dep.rename ?? dep.name), target]] : [];
    }),
  );
  if (aliases.size === 0) continue;

  for (const file of rustFiles(pkg.dir)) {
    const text = code(file);
    const check = (segments, index) => {
      const [module, item] = segments;
      if (!aliases.has(module) || allowed.includes(item)) return;
      const what = item && item !== "self" ? `\`${segments.join("::")}\`` : `seluruh crate \`${module}\``;
      const rule = isFlows && item !== "domain" && item !== "outport" ? "c" : "d";
      const limit = allowed.map((a) => `\`${module}::${a}\``).join(" dan ");
      report(rule, `${rel(file)}:${lineAt(text, index)}`, `\`${pkg.name}\` memakai ${what}; batasnya ${limit}`);
    };
    for (const m of text.matchAll(useStatement)) {
      for (const segments of expandUse(m[1])) check(segments, m.index);
    }
    const body = text.replace(useStatement, (m) => m.replace(/[^\n]/g, " "));
    for (const m of body.matchAll(/(?<![\w]|\w::)([A-Za-z_]\w*)(?=\s*::\s*([A-Za-z_]\w*|[*{]))/g)) {
      check([m[1], m[2]], m.index);
    }
  }
}

// (e) Modul tidak boleh membocorkan domain atau outport lewat jalur yang sah bagi crate lain.
for (const pkg of modules) {
  const lib = pkg.targets.find((t) => t.kind.includes("lib"))?.src_path;
  for (const file of rustFiles(pkg.dir)) {
    const text = code(file);
    for (const m of text.matchAll(/^[ \t]*pub\s+use\s+([^;]+);/gm)) {
      const leaks = expandUse(m[1]).some((segments) => segments.includes("domain") || segments.includes("outport"));
      const inside = /\/src\/(domain|outport)(\.rs$|\/)/.test(`/${rel(file)}`);
      if (leaks && !inside) {
        report("e", `${rel(file)}:${lineAt(text, m.index)}`, `\`${m[0].trim()}\` mengekspor ulang domain atau outport`);
      }
    }
  }
  if (!lib) continue;
  const text = code(lib);
  for (const m of text.matchAll(/^[ \t]*pub(?![\w(])[^\n]*/gm)) {
    if (/^\s*pub (mod (application|contracts|domain|outport)\s*[;{]|use\b)/.test(m[0])) continue;
    const depth = [...text.slice(0, m.index)].reduce((d, c) => d + (c === "{") - (c === "}"), 0);
    if (depth === 0) {
      report("e", `${rel(lib)}:${lineAt(text, m.index)}`, `\`${m[0].trim()}\` diekspor dari akar modul`);
    }
  }
}

if (violations.length) {
  console.error(violations.join("\n"));
  console.error(`arch-check: GAGAL, ${violations.length} pelanggaran`);
  process.exit(1);
}
console.log(`arch-check: lulus (${modules.length} modul core + flows)`);
