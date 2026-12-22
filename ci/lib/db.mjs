// Tes integrasi database: crate yang punya Cargo feature `db-tests` dan PostgreSQL sementara untuknya.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { daftarBerkas } from "./bukti.mjs";
import { jalan, REPO } from "./jalan.mjs";

// Server yang sama dengan kalibrasi S0-04; tiap tes membuat database sendiri.
const PORT = process.env.CALIBRATION_DB_PORT || "55433";
export const URL_SERVER = `postgres://postgres@127.0.0.1:${PORT}`;
export const composeDb = ["compose", "-p", `calendar-gate-${PORT}`, "-f", join(fileURLToPath(REPO), "backend", "calibration-db", "compose.yml")];

/** `paket/db-tests` untuk tiap crate di workspace `akar` yang mendeklarasikan feature itu. */
export function fiturDb(akar) {
  if (!existsSync(akar)) return [];
  return daftarBerkas(akar)
    .filter((f) => f.replaceAll("\\", "/").endsWith("/Cargo.toml"))
    .flatMap((f) => {
      const toml = readFileSync(f, "utf8");
      const fitur = /^\[features\]\s*$([\s\S]*?)(?=^\[|(?![\s\S]))/m.exec(toml)?.[1] ?? "";
      const nama = /^name\s*=\s*"([^"]+)"/m.exec(toml)?.[1];
      return nama && /^db-tests\s*=/m.test(fitur) ? [`${nama}/db-tests`] : [];
    });
}

export function denganDatabase(isi) {
  try {
    jalan("docker", [...composeDb, "up", "-d", "--wait"]);
    process.env.TEST_DATABASE_URL = `${URL_SERVER}/postgres`;
    return isi();
  } finally {
    delete process.env.TEST_DATABASE_URL;
    jalan("docker", [...composeDb, "down", "-v"], { bolehGagal: true });
  }
}
