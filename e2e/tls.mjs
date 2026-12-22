// Kepercayaan TLS smoke S0-07: CA lokal Caddy hanya dipercaya di container browser yang dibuang.
// `npm run tls-check` menjalankan kontrol negatif lalu positif. Exit: 0 lulus, 1 gagal, 2 lingkungan.
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";

export class CaseFailure extends Error {}

// Gate S0-05 menambah override untuk build terinstrumentasi; tanpa variabel itu tidak ada yang berubah.
const override = process.env.CALENDAR_SMOKE_COMPOSE_OVERRIDE;
export const composeFiles = [
  "-f",
  fileURLToPath(new URL("compose.yml", import.meta.url)),
  ...(override ? ["-f", override] : []),
];

export function compose(project, args, { env, input, allowFailure = false } = {}) {
  const result = spawnSync("docker", ["compose", ...composeFiles, "-p", project, ...args], {
    encoding: "utf8",
    input,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, ...env },
  });
  if (result.status !== 0 && !allowFailure) {
    throw new Error(`docker compose ${args.join(" ")} gagal:\n${result.stderr ?? result.error}`);
  }
  return result;
}

export function browserEndpoint(project) {
  return `ws://${compose(project, ["port", "browser", "3000"]).stdout.trim()}`;
}

// Setiap connect meluncurkan Chromium baru, jadi perubahan NSS langsung berlaku.
export async function visit(endpoint, url) {
  const browser = await chromium.connect(endpoint, { timeout: 60_000 });
  try {
    const page = await browser.newPage();
    const response = await page.goto(url);
    return { status: response.status(), issuer: (await response.securityDetails())?.issuer };
  } finally {
    await browser.close();
  }
}

/** Menunggu server siap; kegagalan sertifikat adalah jawaban, bukan alasan mengulang. */
export async function settledVisit(endpoint, url, attempts = 30) {
  for (let i = 1; ; i++) {
    try {
      return await visit(endpoint, url);
    } catch (error) {
      if (/ERR_CERT_/.test(error.message) || i === attempts) throw error;
      await sleep(1000);
    }
  }
}

/** Kontrol negatif: sebelum CA diimpor, sertifikat Caddy wajib ditolak. */
export async function expectUntrusted(endpoint, url) {
  try {
    await settledVisit(endpoint, url);
  } catch (error) {
    if (error.message.includes("ERR_CERT_AUTHORITY_INVALID")) return;
    throw error;
  }
  throw new CaseFailure(`${url} diterima sebelum CA diimpor`);
}

/** Salin root.crt saja (tanpa kunci privat) dari Caddy ke NSS container browser. */
export function trustCaddyCa(project) {
  const dir = mkdtempSync(join(tmpdir(), "calendar-ca-"));
  try {
    const crt = join(dir, "root.crt");
    compose(project, ["cp", "caddy:/data/caddy/pki/authorities/local/root.crt", crt]);
    compose(project, ["cp", crt, "browser:/tmp/root.crt"]);
    const script = [
      "set -e",
      "mkdir -p /root/.pki/nssdb",
      "certutil -d sql:/root/.pki/nssdb -N --empty-password",
      "certutil -d sql:/root/.pki/nssdb -A -t C,, -n caddy-lokal -i /tmp/root.crt",
    ].join("; ");
    compose(project, ["exec", "-T", "browser", "sh", "-c", script]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  const project = `calendar-s0-07-tls-${process.pid}`;
  const dist = mkdtempSync(join(tmpdir(), "calendar-dist-"));
  writeFileSync(join(dist, "index.html"), "<!doctype html><title>tls-check</title>");
  const env = { CALENDAR_SMOKE_DIST: dist };
  process.env.CALENDAR_SMOKE_DIST = dist;
  try {
    compose(project, ["up", "-d", "--build", "caddy", "browser"], { env });
    const endpoint = browserEndpoint(project);
    for (const url of ["https://calendar.test/", "https://calendar-prod.test/"]) {
      await expectUntrusted(endpoint, url);
      console.log(`kontrol negatif lulus: ${url} ditolak ERR_CERT_AUTHORITY_INVALID`);
    }
    trustCaddyCa(project);
    for (const url of ["https://calendar.test/", "https://calendar-prod.test/"]) {
      const result = await settledVisit(endpoint, url).catch((error) => {
        throw new CaseFailure(`${url} tetap ditolak sesudah impor CA: ${error.message}`);
      });
      if (result.status !== 200) throw new CaseFailure(`${url} menjawab ${result.status}`);
      console.log(`kontrol positif lulus: ${url} 200, penerbit "${result.issuer}"`);
    }
  } finally {
    compose(project, ["down", "-v", "--remove-orphans"], { env, allowFailure: true });
    rmSync(dist, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = error instanceof CaseFailure ? 1 : 2;
  });
}
