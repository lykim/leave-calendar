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
// (e) domain atau outport tidak diekspor: tanda tangan publik modul pemilik, serta use/type/trait di crate lain;
//     pemakai nama yang terlanjur bocor juga ditolak (d). Akar modul hanya membuka modul yang dikenal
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

// Ganti komentar dan literal dengan spasi (nomor baris tetap), lalu samakan penulisan lintasan.
function code(path) {
  return (
    readFileSync(path, "utf8")
      .replace(
        /\/\/[^\n]*|\/\*[\s\S]*?\*\/|\br(#*)"[\s\S]*?"\1|"(?:\\[\s\S]|[^"\\])*"|'(?:\\.[^'\n]*|[^'\\\n])'/g,
        (match) => match.replace(/[^\n]/g, " "),
      )
      // r#outport sama dengan outport.
      .replace(/\br#(?=[A-Za-z_])/g, "")
      // `a :: b` menjadi `a::b`, lalu `dyn::a` (leading `::` setelah kata kunci) dipisah lagi.
      .replace(/(?<=\w)[ \t]*::[ \t]*/g, "::")
      .replace(/\b(dyn|impl|as|in|return|break|mut|ref|else|move|where|for|use|pub|const|static|yield)::/g, "$1 ::")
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
    if (tokens[at] === "as") {
      segments.as = tokens[at + 1];
      at += 2;
    }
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

// (e) dan tingkat kedua (d): item yang membawa domain atau outport tidak boleh diekspor lewat jalur lain.
const insidePorts = (file) => /\/src\/(domain|outport)(\.rs$|\/)/.test(`/${rel(file)}`);
const isPortSegment = (s) => s === "domain" || s === "outport";
const boundName = (s) => s.as ?? (s.at(-1) === "self" ? s.at(-2) : s.at(-1));
const pathsIn = (text) =>
  [...text.matchAll(/(?<![\w]|\w::)[A-Za-z_]\w*(?:\s*::\s*(?:[A-Za-z_]\w*|\*))*/g)].map((m) => ({
    segments: m[0].split(/\s*::\s*/),
    index: m.index,
  }));

// Akhir item: `;` atau blok `{...}` di luar kurung. `stops` menambah karakter penghenti.
function itemEnd(text, start, stops, withBlock) {
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "{") {
      if (depth === 0 && !withBlock) return i;
      depth++;
    } else if (c === "}") {
      depth--;
      if (depth === 0 && withBlock) return i + 1;
    } else if (depth === 0 && (c === ";" || stops.includes(c))) return i;
  }
  return text.length;
}

// Dari struct, hanya kepala dan field `pub` yang menjadi bagian tanda tangan publik.
function publicFields(item) {
  const open = item.search(/[({]/);
  if (open < 0) return item;
  const parts = [""];
  let depth = 0;
  for (const c of item.slice(open + 1, item.lastIndexOf(item[open] === "(" ? ")" : "}")).replaceAll("->", "  ")) {
    if ("([{<".includes(c)) depth++;
    else if (")]}>".includes(c)) depth--;
    if (c === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += c;
  }
  const visible = parts.filter((p) => /^\s*(#\[[^\]]*\]\s*)*pub(?!\s*\()/.test(p));
  return [item.slice(0, open), ...visible].join(" ");
}

const itemStart =
  /\bpub(\s*\([^)]*\))?\s+((?:(?:const|async|unsafe|extern)\s+)*fn|use|type|struct|enum|trait|const|static)\b/g;

function publicItems(text) {
  return [...text.matchAll(itemStart)].map((m) => {
    const kind = m[2].endsWith("fn") ? "fn" : m[2];
    const after = m.index + m[0].length;
    const block = ["struct", "enum", "trait"].includes(kind);
    const end =
      kind === "use" ? text.indexOf(";", after) : itemEnd(text, after, kind === "const" || kind === "static" ? "=" : "", block);
    let body = text.slice(after, end);
    if (kind === "struct") body = publicFields(text.slice(after, end));
    const name = body.match(/^\s*(?:mut\s+)?([A-Za-z_]\w*)/)?.[1];
    return { kind, restricted: Boolean(m[1]), name, body, index: m.index };
  });
}

const sources = new Map(packages.map((pkg) => [pkg, rustFiles(pkg.dir).map((file) => ({ file, text: code(file) }))]));
const byDir = new Map(packages.map((p) => [resolve(p.dir), p]));
const dependencies = (pkg) =>
  new Map(
    pkg.dependencies.flatMap((dep) => {
      const target = dep.path ? byDir.get(resolve(dep.path)) : undefined;
      return target && target !== pkg ? [[crateName(dep.rename ?? dep.name), target]] : [];
    }),
  );
const portTypes = (pkg) =>
  sources
    .get(pkg)
    .filter(({ file }) => insidePorts(file))
    .flatMap(({ text }) => [...text.matchAll(/\b(?:struct|enum|trait|type|union)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]));

// Kumpulkan nama lokal yang membawa port, lewat `use` atau alias tipe, sampai tidak bertambah.
function taintedNames(files, isPort, globTypes) {
  const names = new Set();
  let size = -1;
  while (size !== names.size) {
    size = names.size;
    for (const { text } of files) {
      for (const m of text.matchAll(useStatement)) {
        for (const segments of expandUse(m[1])) {
          if (!isPort(segments, names)) continue;
          if (segments.at(-1) === "*") globTypes(segments).forEach((n) => names.add(n));
          else names.add(boundName(segments));
        }
      }
      for (const m of text.matchAll(/\btype\s+([A-Za-z_]\w*)[^;=]*=([^;]*);/g)) {
        if (pathsIn(m[2]).some((p) => isPort(p.segments, names))) names.add(m[1]);
      }
    }
  }
  return names;
}

const exposed = (item, isPort, names) =>
  item.kind === "use"
    ? expandUse(item.body).filter((segments) => isPort(segments, names))
    : pathsIn(item.body).some((p) => isPort(p.segments, names))
      ? [[item.name]]
      : [];

const found = new Set();
const reportOnce = (rule, file, text, index, message) => {
  const location = `${rel(file)}:${lineAt(text, index)}`;
  if (!found.has(`${rule} ${location}`)) report(rule, location, message);
  found.add(`${rule} ${location}`);
};
const excerpt = (text, index) => text.slice(index, text.indexOf("\n", index)).trim();

// Pemilik: tanda tangan publik di luar folder domain/outport tidak boleh membawa tipenya.
for (const pkg of modules) {
  const files = sources.get(pkg).filter(({ file }) => !insidePorts(file));
  const isPort = (segments, names) =>
    (segments.length > 1 && segments.some(isPortSegment)) || segments.some((s) => names.has(s));
  const names = taintedNames(files, isPort, () => portTypes(pkg));
  for (const { file, text } of files) {
    for (const item of publicItems(text)) {
      if (!item.restricted && exposed(item, isPort, names).length) {
        reportOnce("e", file, text, item.index, `\`${excerpt(text, item.index)}\` mengekspor domain atau outport`);
      }
    }
  }
}

// Crate lain: tidak boleh mengekspor ulang port milik modul. Nama yang bocor dicatat agar pemakainya ikut ditolak.
const leaks = new Map(packages.map((p) => [p, new Set()]));
const foreignCheck = (pkg) => {
  const deps = dependencies(pkg);
  return (segments, names) => {
    const [head, ...rest] = segments;
    if (names.has(head)) return true;
    const target = deps.get(head);
    if (!target) return false;
    if (modules.includes(target)) return rest.length === 0 || rest[0] === "*" || isPortSegment(rest[0]);
    const leaked = leaks.get(target);
    return leaked.has("*") ? rest.length > 0 : rest.some((s) => leaked.has(s));
  };
};
const globTypesFor = (pkg) => (segments) => {
  const target = dependencies(pkg).get(segments[0]);
  if (!target) return [];
  return modules.includes(target) ? portTypes(target) : [...leaks.get(target)].filter((n) => n !== "*");
};

let total = -1;
while (total !== [...leaks.values()].reduce((n, s) => n + s.size, 0)) {
  total = [...leaks.values()].reduce((n, s) => n + s.size, 0);
  for (const pkg of packages) {
    const isPort = foreignCheck(pkg);
    const files = sources.get(pkg);
    // `use modul;` atau `use modul as m;` hanya memberi nama lain pada crate; bukan ekspor sampai dipakai `pub`.
    const names = taintedNames(files, isPort, globTypesFor(pkg));
    for (const { file, text } of files) {
      for (const item of publicItems(text)) {
        if (!["use", "type", "trait"].includes(item.kind)) continue;
        for (const segments of exposed(item, isPort, names)) {
          if (!item.restricted) {
            leaks.get(pkg).add(segments.at(-1) === "*" ? "*" : item.kind === "use" ? boundName(segments) : item.name);
          }
          reportOnce("e", file, text, item.index, `\`${excerpt(text, item.index)}\` mengekspor ulang domain atau outport`);
        }
      }
    }
  }
}

// Tingkat kedua: crate yang tidak boleh memakai port juga tidak boleh memakai nama yang bocor.
for (const pkg of packages) {
  if (mayUsePorts(rel(pkg.dir))) continue;
  const deps = dependencies(pkg);
  for (const { file, text } of sources.get(pkg)) {
    const uses = [...text.matchAll(useStatement)].flatMap((m) => expandUse(m[1]).map((segments) => ({ segments, index: m.index })));
    const body = text.replace(useStatement, (m) => m.replace(/[^\n]/g, " "));
    for (const { segments, index } of [...uses, ...pathsIn(body)]) {
      const [head, ...rest] = segments;
      const target = deps.get(head);
      if (!target || modules.includes(target)) continue;
      const leaked = leaks.get(target);
      const hit = leaked.has("*") ? rest.length > 0 : rest.some((s) => leaked.has(s));
      if (hit) {
        reportOnce("d", file, text, index, `\`${pkg.name}\` memakai \`${segments.join("::")}\`, port yang diekspor ulang \`${target.name}\``);
      }
    }
  }
}

// Akar modul hanya membuka modul yang dikenal.
for (const pkg of modules) {
  const lib = pkg.targets.find((t) => t.kind.includes("lib"))?.src_path;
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
