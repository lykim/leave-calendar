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
// (e) tanda tangan publik modul pemilik tidak menyebut domain/outport kecuali di `wiring` (hanya menerima);
//     persistence dan messaging tidak mengeluarkan port; crate lain tidak boleh use/type/trait atasnya;
//     pemakai nama yang terlanjur bocor juga ditolak (d). Akar modul hanya membuka modul yang dikenal
//
// (f) `pub fn` di application hanya memakai tipe `contracts` serta std/primitif
// (d) juga: `<modul>::wiring` hanya untuk launchers
//
// Batas: pemeriksaan teks, bukan resolusi nama. Lintasan yang dibentuk `macro_rules` tidak terlihat.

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
  if (dir.startsWith("launchers/")) continue;
  const implementsPorts = mayUsePorts(dir);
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
    // `use modul as m;` memberi nama lain; `m::wiring` tetap harus terlihat.
    const names = new Map(aliases);
    for (const m of text.matchAll(useStatement)) {
      for (const s of expandUse(m[1])) if (s.length === 1 && s.as && aliases.has(s[0])) names.set(s.as, aliases.get(s[0]));
    }
    const check = (segments, index) => {
      const [module, item] = segments;
      if (!names.has(module)) return;
      if (implementsPorts ? item !== "wiring" && item !== "*" : allowed.includes(item)) return;
      const what = item && item !== "self" ? `\`${segments.join("::")}\`` : `seluruh crate \`${module}\``;
      const rule = isFlows && !["domain", "outport", "wiring"].includes(item) ? "c" : "d";
      const limit = implementsPorts
        ? "`wiring` hanya untuk launchers"
        : allowed.map((a) => `\`${module}::${a}\``).join(" dan ");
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

// Field `pub` pada struct. Kepala (generik berbatas port) tidak mengeluarkan nilai, jadi tidak ikut.
function publicFields(item) {
  const open = item.search(/[({]/);
  if (open < 0) return "";
  const parts = [""];
  let depth = 0;
  for (const c of item.slice(open + 1, item.lastIndexOf(item[open] === "(" ? ")" : "}")).replaceAll("->", "  ")) {
    if ("([{<".includes(c)) depth++;
    else if (")]}>".includes(c)) depth--;
    if (c === "," && depth === 0) parts.push("");
    else parts[parts.length - 1] += c;
  }
  const visible = parts.filter((p) => /^\s*(#\[[^\]]*\]\s*)*pub(?!\s*\()/.test(p));
  return visible.join(" ");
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
    const body = text.slice(after, end);
    const name = body.match(/^\s*(?:mut\s+)?([A-Za-z_]\w*)/)?.[1];
    return { kind, restricted: Boolean(m[1]), name, body, index: m.index };
  });
}

// Tipe hasil pada tanda tangan `nama<generik>(parameter) -> Hasil where ...`; parameter boleh menerima port.
function returnType(signature) {
  const flat = signature.replaceAll("->", "\u2192 ");
  let angle = 0;
  let paren = 0;
  for (let i = 0; i < flat.length; i++) {
    const c = flat[i];
    if (c === "<") angle++;
    else if (c === ">") angle--;
    else if (c === "(") paren++;
    else if (c === ")" && --paren === 0 && angle === 0) {
      return flat.slice(i + 1).split(/\bwhere\b/)[0].replaceAll("\u2192 ", "->");
    }
  }
  return "";
}

// Argumen generik tipe milik crate ini dibuang: `Layanan<R>` menyerahkan layanan, bukan port `R`.
function withoutLocalArguments(text, local) {
  let out = text.replaceAll("->", "\u2192 ");
  for (const name of local) {
    let match;
    const start = new RegExp(`\\b${name}(?:::)?<`);
    while ((match = start.exec(out))) {
      let depth = 1;
      let i = match.index + match[0].length;
      for (; i < out.length && depth; i++) depth += (out[i] === "<") - (out[i] === ">");
      out = out.slice(0, match.index) + name + out.slice(i);
    }
  }
  return out.replaceAll("\u2192 ", "->");
}

// Bagian item yang menyerahkan nilai atau tipe ke pemakai.
function outward({ kind, body }) {
  if (kind === "fn") return returnType(body);
  if (kind === "struct") return publicFields(body);
  if (kind === "enum") return body.slice(body.indexOf("{") + 1);
  if (kind !== "trait") return body;
  const supertraits = body.split("{")[0].split(/\bwhere\b/)[0].match(/^\s*\w+(?:<[^{]*?>)?\s*:(.*)$/s)?.[1] ?? "";
  const methods = [...body.matchAll(/\bfn\b/g)].map((m) =>
    returnType(body.slice(m.index + 2, itemEnd(body, m.index + 2, "", false))),
  );
  const associated = [...body.matchAll(/\btype\s[^;]*/g)].map((m) => m[0]);
  return [supertraits, ...methods, ...associated].join(" ; ");
}

// Parameter generik berbatas port, dari kepala item itu sendiri dan `impl` yang melingkupinya.
function boundedByPort(text, item, isPort, names) {
  const impls = [...text.matchAll(/\bimpl\b[^;{]*\{/g)].filter(
    (m) => m.index < item.index && itemEnd(text, m.index, "", true) > item.index,
  );
  const header = item.kind === "fn" ? item.body : item.body.split(/[({]/)[0];
  const bounded = new Set();
  for (const source of [header, ...impls.map((m) => m[0])]) {
    for (const m of source.matchAll(/(?:<|,|\bwhere\b)\s*([A-Za-z_]\w*)\s*:(?!:)((?:[^,{()<>]|<[^<>]*>)*)/g)) {
      if (pathsIn(m[2]).some((p) => isPort(p.segments, names))) bounded.add(m[1]);
    }
  }
  return bounded;
}

// Apakah item membawa port. `signature` memeriksa seluruh tanda tangan publik (termasuk parameter dan
// batas generik); tanpanya hanya nilai yang keluar (hasil fungsi dan field `pub`).
function leaksPort(text, item, isPort, names, { signature = false, local = [] } = {}) {
  if (item.kind === "use") return exposed(item, isPort, names).length > 0;
  const tainted = new Set([...names, ...boundedByPort(text, item, isPort, names)]);
  let part = outward(item);
  if (signature && item.kind === "fn") part = item.body;
  else if (signature && item.kind === "struct") part = `${item.body.split(/[({]/)[0]} ${part}`;
  else if (signature && item.kind === "trait") part = item.body;
  else part = withoutLocalArguments(part, local);
  return pathsIn(part).some((p) => isPort(p.segments, tainted));
}

const declaredTypes = (files) =>
  files.flatMap(({ text }) => [...text.matchAll(/\b(?:struct|enum|union)\s+([A-Za-z_]\w*)/g)].map((m) => m[1]));

// Aturan (f): tanda tangan publik di `application` hanya memakai tipe `contracts` serta std/primitif.
const stdNames = new Set(
  (
    "bool char str u8 u16 u32 u64 u128 usize i8 i16 i32 i64 i128 isize f32 f64 Self String Vec Option Result Box Arc Rc " +
    "Send Sync Clone Copy Debug Display Default Sized Unpin Fn FnMut FnOnce Into From TryInto TryFrom AsRef AsMut " +
    "Iterator IntoIterator Extend Future Pin PartialEq Eq PartialOrd Ord Hash ToString " +
    "dyn impl mut const where for async unsafe static"
  ).split(" "),
);
const isContractPath = (segments, deps) =>
  ["std", "core", "alloc"].includes(segments[0]) ||
  (segments.includes("contracts") && (["crate", "self", "super", "contracts"].includes(segments[0]) || deps.has(segments[0])));

function allowedImports(files, deps) {
  const names = new Set();
  for (const { text } of files) {
    for (const m of text.matchAll(useStatement)) {
      for (const segments of expandUse(m[1])) {
        if (!isContractPath(segments, deps)) continue;
        if (segments.at(-1) !== "*") names.add(boundName(segments));
        else if (segments.includes("contracts")) {
          const owner = deps.get(segments[0]);
          const source = owner ? sources.get(owner) : files.owner;
          declaredTypes(source.filter(({ file }) => /\/src\/contracts(\.rs$|\/)/.test(`/${rel(file)}`))).forEach((n) =>
            names.add(n),
          );
        }
      }
    }
  }
  return names;
}

function foreignTypes(text, item, deps, imported) {
  const impls = [...text.matchAll(/\bimpl\b[^;{]*\{/g)].filter(
    (m) => m.index < item.index && itemEnd(text, m.index, "", true) > item.index,
  );
  const headers = [item.body, ...impls.map((m) => m[0])];
  const generics = new Set(
    headers.flatMap((h) => {
      const list = h.match(/^\s*(?:impl|\w+)\s*<((?:[^<>]|<(?:[^<>]|<[^<>]*>)*>)*)>/)?.[1] ?? "";
      return [...list.matchAll(/(?:^|,)\s*(?:const\s+)?([A-Za-z_]\w*)/g)].map((m) => m[1]);
    }),
  );
  const signature = item.body
    .replace(/^\s*\w+/, " ") // nama fungsi
    .replace(/'\w+/g, " ") // lifetime
    .replace(/&\s*(?:mut\s+)?self\b|\b(?:mut\s+)?self\b(?!::)/g, " ")
    .replace(/\b\w+\s*:(?!:)(?=[^,()]*[,)])/g, (m, offset, all) => (/[(,]\s*(?:mut\s+)?$/.test(all.slice(0, offset)) ? " " : m))
    .replace(/\b\w+\s*=(?!=)/g, " "); // `Item = T`
  return pathsIn(signature)
    .map((p) => p.segments)
    .filter((s) => !isContractPath(s, deps))
    .filter((s) => !(stdNames.has(s[0]) || generics.has(s[0]) || imported.has(s[0])))
    .map((s) => s.join("::"));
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

// Blok `impl` pada posisi item (bukan `impl Trait` di tanda tangan), dengan trait dan tipe sasarannya.
function implBlocks(text) {
  return [...text.matchAll(/(?<=(?:^|[;{}\]])\s*(?:unsafe\s+)?)impl\b/g)].map((m) => {
    const end = itemEnd(text, m.index, "", true);
    const header = text.slice(m.index, itemEnd(text, m.index, "", false));
    let rest = header.slice(4).replaceAll("->", "\u2192 ").trim();
    let generics = "";
    if (rest.startsWith("<")) {
      let depth = 0;
      let i = 0;
      do depth += (rest[i] === "<") - (rest[i] === ">");
      while (++i < rest.length && depth);
      generics = rest.slice(1, i - 1);
      rest = rest.slice(i);
    }
    const parts = rest.split(/\bwhere\b/)[0].split(/\bfor\b(?!\s*<)/);
    return {
      start: m.index,
      end,
      header,
      body: text.slice(m.index + header.length, end),
      generics: [...generics.matchAll(/(?:^|,)\s*(?:const\s+)?([A-Za-z_]\w*)/g)].map((g) => g[1]),
      trait: parts.length > 1 ? parts[0] : null,
      self: parts.at(-1),
    };
  });
}

const typePaths = (type) =>
  pathsIn(type.replace(/'\w+/g, " "))
    .map((p) => p.segments)
    .filter((s) => !["dyn", "mut", "impl"].includes(s[0]));

// Alias tipe (di luar blok `impl`) beserta targetnya. Nama yang dipakai dua kali dicatat sebagai ambigu (null).
function typeAliases(files) {
  const aliases = new Map();
  for (const { text } of files) {
    const blocks = implBlocks(text);
    for (const m of text.matchAll(/\btype\s+([A-Za-z_]\w*)\s*(?:<[^=;]*>)?\s*=([^;]*);/g)) {
      if (blocks.some((b) => b.start < m.index && b.end > m.index)) continue;
      aliases.set(m[1], aliases.has(m[1]) ? null : m[2].trim());
    }
  }
  return aliases;
}

// Lintasan tipe setelah alias diurai; undefined bila tidak bisa dipastikan.
function resolveType(type, aliases) {
  const seen = new Set();
  let [head] = typePaths(type);
  while (head && aliases.has(head.at(-1))) {
    const name = head.at(-1);
    const target = aliases.get(name);
    if (seen.has(name) || !target || target.startsWith("<")) return undefined;
    seen.add(name);
    [head] = typePaths(target);
  }
  return head;
}

// Apakah tipe ini bisa dipegang pemakai luar. Ragu berarti ya; hanya tipe milik domain/outport yang tidak.
function reachable(type, block, portOnly, aliases) {
  const head = resolveType(type, aliases);
  if (!head) return true;
  if (head.some(isPortSegment)) return false;
  if (block.generics.includes(head[0])) return true;
  return !portOnly.has(head.at(-1));
}

// Trait std: tujuan konversi atau deref yang membawa port menyerahkannya tanpa pemakai menyebut tipenya.
// `impl` trait selain port diperiksa pada tipe asosiasi dan hasil method-nya.
function checkTraitImpls(file, text, isPort, names, portOnly, local, aliases) {
  for (const block of implBlocks(text)) {
    if (!block.trait) continue;
    const [trait] = typePaths(block.trait);
    if (!trait || isPort(trait, names)) continue;
    const bounded = boundedByPort(text, { kind: "fn", body: block.header, index: block.start }, isPort, names);
    const tainted = new Set([...names, ...bounded]);
    const carriesPort = (type) => typePaths(type).some((segments) => isPort(segments, tainted));
    const name = trait.at(-1);
    const argument = block.trait.match(/<(.*)>/s)?.[1] ?? "";
    let leaks = false;
    if (name === "From" || name === "TryFrom") {
      // Sumber std/primitif (`From<u64> for DomainId`) sah; yang ditolak: jalan dari tipe crate ke port.
      const fromOwnType = typePaths(argument).some(
        (s) => block.generics.includes(s[0]) || local.includes(s.at(-1)) || s.includes("contracts"),
      );
      leaks = carriesPort(block.self) && fromOwnType;
    }
    if (reachable(block.self, block, portOnly, aliases)) {
      const outputs = [
        ...[...block.body.matchAll(/\btype\s+\w+(?:<[^=]*>)?\s*=([^;]*);/g)].map((m) => m[1]),
        ...[...block.body.matchAll(/\bfn\b/g)].map((m) =>
          returnType(block.body.slice(m.index + 2, itemEnd(block.body, m.index + 2, "", false))),
        ),
      ];
      if (["AsRef", "AsMut", "Borrow", "BorrowMut", "Into", "TryInto"].includes(name)) outputs.push(argument);
      leaks ||= outputs.some(carriesPort);
    }
    if (leaks) {
      reportOnce("e", file, text, block.start, `\`${block.header.trim()}\` mengeluarkan domain atau outport lewat trait`);
    }
  }
}

// Pemilik. Yang dinilai adalah siapa yang bisa memakai item, bukan file tempatnya ditulis:
// - item di luar domain/outport: tanda tangan publik tidak menyebut port, kecuali fungsi bebas di `wiring`;
// - method `impl` untuk tipe yang dapat dicapai dari luar: diperiksa di file mana pun, termasuk domain/outport;
// - tidak ada yang mengeluarkan port, termasuk `wiring`.
for (const pkg of modules) {
  const files = sources.get(pkg);
  const outside = files.filter(({ file }) => !insidePorts(file));
  const isPort = (segments, names) =>
    (segments.length > 1 && segments.some(isPortSegment)) || segments.some((s) => names.has(s));
  const local = declaredTypes(outside);
  // Alias bukan tipe milik port: `type Isi = application::Layanan` di domain.rs tetap menunjuk Layanan.
  const aliases = typeAliases(files);
  const portOnly = new Set(portTypes(pkg).filter((n) => !local.includes(n) && !aliases.has(n)));
  const outsideNames = taintedNames(outside, isPort, () => portTypes(pkg));
  // Di dalam domain/outport, tipe port disebut tanpa lintasan.
  const allNames = new Set([...taintedNames(files, isPort, () => portTypes(pkg)), ...portOnly]);
  const declaredIn = (folder) =>
    new Set(declaredTypes(files.filter(({ file }) => new RegExp(`/src/${folder}(\\.rs$|/)`).test(`/${rel(file)}`))));
  const applicationTypes = declaredIn("application");
  const wiringTypes = declaredIn("wiring");
  const deps = dependencies(pkg);
  const imported = allowedImports(Object.assign([...outside], { owner: files }), deps);

  for (const { file, text } of files) {
    const inPorts = insidePorts(file);
    const names = inPorts ? allNames : outsideNames;
    checkTraitImpls(file, text, isPort, allNames, portOnly, local, aliases);
    const blocks = implBlocks(text);
    const items = publicItems(text).filter((item) => !item.restricted);
    for (const item of items) {
      const block = blocks.findLast((b) => b.start < item.index && b.end > item.index);
      const method = block && !block.trait && reachable(block.self, block, portOnly, aliases);
      // Definisi port dan domain sendiri sah; hanya method pada tipe luar yang diperiksa di sana.
      if (inPorts && !method) continue;
      const target = method ? resolveType(block.self, aliases)?.at(-1) : undefined;
      const inWiring = /\/src\/wiring(\.rs$|\/)/.test(`/${rel(file)}`) && (!method || wiringTypes.has(target));
      if (leaksPort(text, item, isPort, names, { signature: !inWiring, local })) {
        const what = inWiring ? "mengeluarkan" : "menyebut atau mengeluarkan";
        reportOnce("e", file, text, item.index, `\`${excerpt(text, item.index)}\` ${what} domain atau outport`);
      }
      const reexportsWiring = ["use", "type"].includes(item.kind) && /\bwiring\b/.test(item.body);
      if (!inWiring && reexportsWiring) {
        reportOnce("e", file, text, item.index, `\`${excerpt(text, item.index)}\` mengekspor ulang wiring`);
      }

      const inApplication = /\/src\/application(\.rs$|\/)/.test(`/${rel(file)}`) || applicationTypes.has(target);
      if (!inApplication) continue;
      // Method trait publik ikut: tanda tangannya sama publiknya dengan `pub fn`.
      let signatures = [];
      if (item.kind === "fn") signatures = [item];
      else if (item.kind === "trait") {
        signatures = [...item.body.matchAll(/\bfn\b/g)].map((m) => ({
          ...item,
          body: item.body.slice(m.index + 2, itemEnd(item.body, m.index + 2, "", false)),
        }));
      }
      for (const signature of signatures) {
        const foreign = foreignTypes(text, signature, deps, imported);
        if (foreign.length) {
          reportOnce("f", file, text, item.index, `tanda tangan publik \`${signature.name}\` memakai \`${foreign.join("`, `")}\`; hanya contracts dan std`);
        }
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

// Adapter pelaksana port: hanya konstruktor dan tipe implementasi yang keluar, bukan port. Launcher yang merakit.
for (const pkg of packages.filter((p) => ["adapters/persistence", "adapters/messaging"].includes(rel(p.dir)))) {
  const isPort = foreignCheck(pkg);
  const files = sources.get(pkg);
  const names = taintedNames(files, isPort, globTypesFor(pkg));
  for (const { file, text } of files) {
    checkTraitImpls(file, text, isPort, names, new Set(), declaredTypes(files), typeAliases(files));
    for (const item of publicItems(text)) {
      if (item.restricted || ["use", "type", "trait"].includes(item.kind)) continue;
      if (leaksPort(text, item, isPort, names, { local: declaredTypes(files) })) {
        reportOnce("e", file, text, item.index, `\`${excerpt(text, item.index)}\` mengeluarkan port dari adapter`);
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
    if (/^\s*pub (mod (application|contracts|domain|outport|wiring)\s*[;{]|use\b)/.test(m[0])) continue;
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
