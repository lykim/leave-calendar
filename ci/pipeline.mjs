// Pemicu CI. Workflow GitHub hanya memanggil skrip ini, sehingga bisa ditiru lokal.
// Pemakaian: node ci/pipeline.mjs --pemicu <push|pull_request> [--ref <ref>] [--rencana]
// Tag kandidat: refs/tags/kandidat-*
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { duplikasi } from "./duplication.mjs";
import { PRODUKSI } from "./groups.mjs";
import { periksaBukti } from "./lib/bukti.mjs";
import { jalan, REPO } from "./lib/jalan.mjs";
import { ringkas, simpan, ukur } from "./measure.mjs";
import { mutasi } from "./mutation.mjs";

const repo = fileURLToPath(REPO);
const COMPOSE_DB = "backend/calibration-db/compose.yml";
// Placeholder sampai S0-07 menerbitkan perintah smoke-nya (calibration/s0-07/RENCANA-UJI.md).
const SMOKE_E2E = { berkas: "e2e/smoke.mjs", perintah: ["node", "e2e/smoke.mjs"] };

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

function rutin(pemicu) {
  return [
    perintah("build backend", "backend", "cargo", "build", "--workspace", "--all-targets", "--locked"),
    perintah("build frontend", "frontend", "npm", "run", "build"),
    perintah("fmt", "backend", "cargo", "fmt", "--all", "--check"),
    perintah("clippy", "backend", "cargo", "clippy", "--workspace", "--all-targets", "--locked", "--", "-D", "warnings"),
    ...(pemicu === "pull_request" ? [perintah("lint diff", ".", "node", "ci/lint-diff.mjs")] : []),
    perintah("arch-check backend", "backend", "node", "scripts/arch-check.mjs"),
    perintah("arah impor frontend", "frontend", "npm", "run", "lint:deps"),
    ...["contract:lint", "contract:diff", "contract:generate:check", "contract:typecheck", "contract:privacy"].map((s) =>
      perintah(s, "contracts", "npm", "run", s),
    ),
    perintah("tes backend", "backend", "cargo", "test", "--workspace", "--locked"),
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
    const compose = ["compose", "-p", "calendar-gate", "-f", join(repo, COMPOSE_DB)];
    const log = [];
    let ok = true;
    const catat = (cmd, args) => {
      const r = jalan(cmd, args, { cwd: dir, bolehGagal: true, diam: true });
      log.push(`$ ${cmd} ${args.join(" ")}\n${r.stdout}${r.stderr}exit=${r.status}\n`);
      ok &&= r.status === 0;
      return r.status === 0;
    };
    try {
      if (catat("docker", [...compose, "up", "-d", "--wait"])) {
        catat("cargo", ["test", "--locked", "--", "--nocapture"]);
        catat("cargo", ["fmt", "--check"]);
        catat("cargo", ["clippy", "--all-targets", "--locked", "--", "-D", "warnings"]);
      }
    } finally {
      catat("docker", [...compose, "down"]);
      writeFileSync(join(repo, "reports", "db-kalibrasi.log"), log.join("\n"));
    }
    return ok ? "lulus" : "gagal";
  },
};

function kandidat() {
  return [
    ...rutin("push"),
    perintah("kalibrasi alat", ".", "node", "calibration/s0-05/jalankan.mjs"),
    ...PRODUKSI.map(ukurLangkah),
    ...PRODUKSI.map((g) => ({
      nama: `mutation ${g.nama}`,
      jalankan: () => {
        const l = mutasi(g);
        simpan(l);
        console.log(`  ${l.tertangkap}/${l.total} tertangkap, ${l.lolos.length} lolos`);
        l.lolos.forEach((m) => console.log(`  lolos: ${m}`));
        return l.status === "tanpa baris produksi" ? "lulus" : l.status;
      },
    })),
    {
      nama: "duplikasi",
      jalankan: () => {
        const l = duplikasi(["backend", "frontend/src"]);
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
        const basi = PRODUKSI.filter((g) => {
          const f = join(repo, "reports", `${g.nama}.json`);
          return !existsSync(f) || periksaBukti(JSON.parse(readFileSync(f, "utf8")), join(repo, g.akar)) !== "sah";
        });
        basi.forEach((g) => console.log(`  bukti tidak sah: ${g.nama}`));
        return basi.length ? "gagal" : "lulus";
      },
    },
    {
      nama: "smoke E2E",
      jalankan: () =>
        existsSync(join(repo, SMOKE_E2E.berkas))
          ? perintah("smoke E2E", ".", ...SMOKE_E2E.perintah).jalankan()
          : "belum didukung (S0-07)",
    },
  ];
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
  process.exit(hasil.every((h) => h.status === "lulus" || h.status.startsWith("belum didukung")) ? 0 : 1);
}
