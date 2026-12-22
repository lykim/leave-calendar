// Pemicu CI. Workflow GitHub hanya memanggil skrip ini, sehingga bisa ditiru lokal.
// Pemakaian: node ci/pipeline.mjs --pemicu <push|pull_request> [--ref <ref>] [--rencana]
// Tag kandidat: refs/tags/kandidat-*
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { duplikasi } from "./duplication.mjs";
import { PRODUKSI } from "./groups.mjs";
import { periksaBukti } from "./lib/bukti.mjs";
import { composeDb, denganDatabase, fiturDb, URL_SERVER } from "./lib/db.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";
import { ringkas, simpan, ukur } from "./measure.mjs";
import { mutasi, ringkasTriase } from "./mutation.mjs";

const repo = fileURLToPath(REPO);
const COMPOSE_DB = "backend/calibration-db/compose.yml";
// Crate yang mengaktifkan feature `test-fixture` (S0-07). Tidak boleh dibangun satu invocation dengan
// `launcher-api`: penyatuan feature Cargo akan memasukkan kode fixture ke biner produksi.
const CRATE_FIXTURE = "launcher-api-test";

export function jenisPemicu(pemicu, ref = "") {
  if (pemicu === "push" && /^refs\/tags\/kandidat-/.test(ref)) return "kandidat";
  if (pemicu === "push" || pemicu === "pull_request") return "rutin";
  throw new Error(`Pemicu tidak dikenal: ${pemicu}`);
}

const perintah = (nama, dir, ...cmd) => ({
  nama,
  jalankan: () => {
    const r = jalan(cmd[0], cmd.slice(1), { cwd: join(repo, dir), bolehGagal: true });
    process.stdout.write(r.stdout ?? "");
    return r.status === 0 ? "lulus" : "gagal";
  },
});

/** `cargo <sub>` atas workspace tanpa crate fixture, lalu crate fixture sendiri bila ada. */
function cargoTerpisah(nama, sub, opsi = [], sesudah = []) {
  const ada = existsSync(join(repo, "backend", "launchers", "api-test", "Cargo.toml"));
  // Kode di balik db-tests ikut dikompilasi dan di-lint di semua pemicu; hanya `test` yang butuh server.
  const fitur = sub === "test" ? [] : fiturDb(join(repo, "backend")).filter((f) => !f.startsWith(`${CRATE_FIXTURE}/`));
  const denganFitur = fitur.length ? ["--features", fitur.join(",")] : [];
  return [
    perintah(nama, "backend", "cargo", sub, "--workspace", "--exclude", CRATE_FIXTURE, ...opsi, ...denganFitur, "--locked", ...sesudah),
    ...(ada ? [perintah(`${nama} fixture`, "backend", "cargo", sub, "-p", CRATE_FIXTURE, ...opsi, "--locked", ...sesudah)] : []),
  ];
}

function rutin(pemicu) {
  return [
    ...cargoTerpisah("build backend", "build", ["--all-targets"]),
    perintah("build frontend", "frontend", "npm", "run", "build"),
    perintah("fmt", "backend", "cargo", "fmt", "--all", "--check"),
    ...cargoTerpisah("clippy", "clippy", ["--all-targets"], ["--", "-D", "warnings"]),
    ...(pemicu === "pull_request" ? [perintah("lint diff", ".", "node", "ci/lint-diff.mjs")] : []),
    perintah("arch-check backend", "backend", "node", "scripts/arch-check.mjs"),
    perintah("arah impor frontend", "frontend", "npm", "run", "lint:deps"),
    ...["contract:lint", "contract:diff", "contract:generate:check", "contract:typecheck", "contract:privacy"].map((s) =>
      perintah(s, "contracts", "npm", "run", s),
    ),
    ...cargoTerpisah("tes backend", "test"),
    perintah("tes frontend", "frontend", "npm", "test"),
    perintah("tes kontrak", "contracts", "npm", "test"),
    perintah("tes skrip gate", "ci", "npm", "test"),
  ];
}

function ukurLangkah(g) {
  return {
    nama: `coverage+CRAP ${g.nama}`,
    jalankan: () => {
      const l = ukur(g);
      simpan(l);
      ringkas(l);
      return l.status === "lulus" ? "lulus" : l.status === "bukti tidak lengkap" ? l.status : "gagal";
    },
  };
}

/**
 * Tes PostgreSQL S0-04 berada di luar workspace Cargo, jadi dipanggil eksplisit.
 * arch-check utama tidak berlaku (crate tiruan tanpa core/flows), jadi diganti fmt dan clippy.
 */
const tesDatabase = {
  nama: "tes kalibrasi PostgreSQL (backend/calibration)",
  jalankan: () => {
    if (!existsSync(join(repo, COMPOSE_DB))) return "bukti tidak lengkap";
    const dir = join(repo, "backend", "calibration");
    process.env.CALIBRATION_DB_URL = URL_SERVER;
    const log = [];
    let ok = true;
    const catat = (cmd, args) => {
      const r = jalan(cmd, args, { cwd: dir, bolehGagal: true, diam: true });
      log.push(`$ ${cmd} ${args.join(" ")}\n${r.stdout}${r.stderr}exit=${r.status}\n`);
      ok &&= r.status === 0;
      return r.status === 0;
    };
    try {
      if (catat("docker", [...composeDb, "up", "-d", "--wait"])) {
        catat("cargo", ["test", "--locked", "--", "--nocapture"]);
        catat("cargo", ["fmt", "--check"]);
        catat("cargo", ["clippy", "--all-targets", "--locked", "--", "-D", "warnings"]);
      }
    } finally {
      catat("docker", [...composeDb, "down"]);
      writeFileSync(join(repo, "reports", "db-kalibrasi.log"), log.join("\n"));
    }
    return ok ? "lulus" : "gagal";
  },
};

const tesIntegrasiDb = {
  nama: "tes integrasi database (feature db-tests)",
  jalankan: () => {
    const fitur = fiturDb(join(repo, "backend"));
    if (!fitur.length) return "bukti tidak lengkap (feature db-tests tidak ada)";
    return denganDatabase(() => {
      const paket = fitur.flatMap((f) => ["-p", f.split("/")[0]]);
      const r = jalan("cargo", ["test", "--locked", ...paket, "--features", fitur.join(",")], { cwd: join(repo, "backend"), bolehGagal: true });
      process.stdout.write(r.stdout ?? "");
      return r.status === 0 ? "lulus" : "gagal";
    });
  },
};

/** Smoke dengan biner terinstrumentasi; profilnya dipakai langkah coverage sesudahnya. */
const profilSmoke = {
  nama: "profil coverage smoke (instrumentasi)",
  jalankan: () => {
    if (!existsSync(join(repo, "e2e", "package.json"))) return "bukti tidak lengkap (e2e tidak ada)";
    const r = jalan("node", ["ci/coverage-smoke.mjs"], { cwd: repo, bolehGagal: true });
    process.stdout.write(r.stdout ?? "");
    return r.status === 0 ? "lulus" : r.status === 2 ? "prasyarat tidak terpenuhi" : "gagal";
  },
};

/** Antarmuka S0-07: exit 0 lulus, 1 gagal, 2 prasyarat; artefak di CALENDAR_SMOKE_OUT. */
const smokeE2e = {
  nama: "smoke E2E",
  jalankan: () => {
    const dir = join(repo, "e2e");
    if (!existsSync(join(dir, "package.json"))) return "bukti tidak lengkap (e2e tidak ada)";
    process.env.CALENDAR_SMOKE_OUT = join(repo, "reports", "smoke");
    for (const args of [["ci"], ["run", "smoke"]]) {
      const r = jalan("npm", args, { cwd: dir, bolehGagal: true });
      process.stdout.write(r.stdout ?? "");
      if (r.status === 2 && args[0] === "run") return "prasyarat tidak terpenuhi";
      if (r.status !== 0) return "gagal";
    }
    return "lulus";
  },
};

function kandidat() {
  return [
    ...rutin("push"),
    perintah("kalibrasi alat", ".", "node", "calibration/s0-05/jalankan.mjs"),
    tesIntegrasiDb,
    profilSmoke,
    ...PRODUKSI.map(ukurLangkah),
    ...PRODUKSI.filter((g) => g.mutasi !== false).map((g) => ({
      nama: `mutation ${g.nama}`,
      jalankan: () => {
        const l = mutasi(g);
        simpan(l);
        ringkasTriase(l);
        return l.status === "tanpa baris produksi" ? "lulus" : l.status;
      },
    })),
    {
      nama: "duplikasi",
      jalankan: () => {
        const l = duplikasi(DIPINDAI_DUPLIKASI);
        writeFileSync(join(repo, "reports", "duplikasi.json"), `${JSON.stringify(l, null, 2)}\n`);
        l.temuan.forEach((t) => console.log(`  ${t.a} <-> ${t.b}`));
        return l.status;
      },
    },
    tesDatabase,
    {
      // 05-J: laporan hanya sah bila sumber dan tes tidak berubah sejak diukur.
      nama: "identitas bukti",
      jalankan: () => {
        const basi = buktiTidakSah();
        basi.forEach((b) => console.log(`  ${b}`));
        return basi.length ? "gagal" : "lulus";
      },
    },
    perintah("build produksi api", "backend", "cargo", "build", "-p", "launcher-api", "--locked"),
    smokeE2e,
  ];
}

export const DIPINDAI_DUPLIKASI = ["backend", "frontend/src"];

/** Laporan yang wajib sah: coverage, mutation dan duplikasi. Mengembalikan nama yang tidak sah. */
export function buktiTidakSah(dir = join(repo, "reports")) {
  const wajib = [
    ...PRODUKSI.map((g) => [g.nama, join(repo, g.akar)]),
    ...PRODUKSI.filter((g) => g.mutasi !== false).map((g) => [`${g.nama}-mutasi`, join(repo, g.akar)]),
    ["duplikasi", DIPINDAI_DUPLIKASI.map((d) => join(repo, d))],
  ];
  return wajib.flatMap(([nama, akar]) => {
    const f = join(dir, `${nama}.json`);
    const status = existsSync(f) ? periksaBukti(JSON.parse(readFileSync(f, "utf8")), akar) : "bukti tidak lengkap";
    return status === "sah" ? [] : [`${nama}: ${status}`];
  });
}

export function rencana(pemicu, ref) {
  return jenisPemicu(pemicu, ref) === "kandidat" ? kandidat() : rutin(pemicu);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const ambil = (n) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : undefined);
  const pemicu = ambil("--pemicu") ?? "";
  const ref = ambil("--ref") ?? "";
  const langkah = rencana(pemicu, ref);
  console.log(`pemicu=${pemicu} ref=${ref || "-"} jenis=${jenisPemicu(pemicu, ref)}`);
  if (process.argv.includes("--rencana")) {
    langkah.forEach((l) => console.log(`- ${l.nama}`));
    process.exit(0);
  }
  mkdirSync(join(repo, "reports"), { recursive: true });
  const hasil = langkah.map((l) => {
    console.log(`\n=== ${l.nama}`);
    const mulai = Date.now();
    let status;
    try {
      status = l.jalankan();
    } catch (e) {
      console.log(e.message);
      status = "gagal";
    }
    return { nama: l.nama, status, detik: Math.round((Date.now() - mulai) / 100) / 10 };
  });
  console.log("\n=== ringkasan");
  hasil.forEach((h) => console.log(`${h.status.padEnd(24)} ${String(h.detik).padStart(7)} s  ${h.nama}`));
  writeFileSync(join(repo, "reports", `ringkasan-${jenisPemicu(pemicu, ref)}.json`), `${JSON.stringify({ pemicu, ref, hasil }, null, 2)}\n`);
  process.exit(hasil.every((h) => h.status === "lulus") ? 0 : 1);
}
