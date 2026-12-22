import { expect } from "@playwright/test";
import Ajv from "ajv";
import { spawnSync } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { compose } from "../tls.mjs";

export const UJI = "https://calendar.test";
export const PRODUKSI = "https://calendar-prod.test";
export const PATH = "/me/calendar/official";
export const MONTH = "2027-03"; // hari ini sintetis 2027-03-10 (frontend/src/main.tsx)

const project = process.env.CALENDAR_SMOKE_PROJECT;
export const out = process.env.CALENDAR_SMOKE_OUT_DIR;

const contract = JSON.parse(readFileSync(new URL("../../contracts/openapi.json", import.meta.url)));
const ajv = new Ajv({ strict: false, validateFormats: false });
const validator = (name) =>
  ajv.compile({ ...contract.components.schemas[name], components: contract.components });
const schemas = { 200: validator("PersonalMonth"), error: validator("Error") };

const MONTHS = ["Januari", "Februari", "Maret"];
const formatDate = (date) => `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
export const rangeText = (v) => `${formatDate(v.starts)} sampai ${formatDate(v.ends)} (termasuk kedua tanggal)`;

/** Jadwal acak yang selalu mencakup 10 Maret; `other` menjamin kedua tanggal berbeda. */
export function randomValue(other) {
  const pick = () => ({
    scheduleId: `sch-${randomBytes(6).toString("hex")}`,
    starts: `2027-02-${String(randomInt(1, 29)).padStart(2, "0")}`,
    ends: `2027-03-${randomInt(10, 32)}`,
  });
  let value = pick();
  while (other && (value.starts === other.starts || value.ends === other.ends)) value = pick();
  return value;
}

export const asItem = (v) => ({ scheduleId: v.scheduleId, startDate: v.starts, endDate: v.ends });

export function sql(statement) {
  const args = ["exec", "-T", "postgres", "psql", "-U", "postgres", "-d", "calendar_smoke"];
  return compose(project, [...args, "-v", "ON_ERROR_STOP=1", "-At", "-c", statement]).stdout.trim();
}

export const startDatabase = () => compose(project, ["up", "-d", "--wait", "--no-recreate", "postgres"]);
export const stopDatabase = () => compose(project, ["stop", "postgres"]);
export const databaseState = () => containerState("postgres").Status;
export const sessionRows = () => sql("SELECT * FROM web_session ORDER BY session_id");

export function containerState(service) {
  const id = compose(project, ["ps", "-a", "-q", service]).stdout.trim();
  const result = spawnSync("docker", ["inspect", id, "--format", "{{json .State}}"], { encoding: "utf8" });
  return JSON.parse(result.stdout);
}

/** Fixture launcher uji: satu anggota, satu jadwal, satu sesi. Token baru tiap kali, lewat stdin. */
export function seed(value) {
  const token = randomBytes(32).toString("hex");
  appendFileSync(process.env.CALENDAR_SMOKE_SECRETS, `${token}\n`); // untuk pemindaian artefak
  compose(project, ["exec", "-T", "api", "launcher-api-test", "seed"], {
    input: [token, value.scheduleId, value.starts, value.ends].join("\n"),
  });
  return token;
}

/** Konteks baru; cookie (bila ada token) dipasang dan atributnya diperiksa. */
export async function openContext(browser, base, token, options = {}) {
  const context = await browser.newContext({ serviceWorkers: "block", locale: "id-ID", ...options });
  if (token) {
    await context.addCookies([
      { name: "__Host-calendar", value: token, url: base, secure: true, httpOnly: true, sameSite: "Lax" },
    ]);
    const [cookie, ...rest] = await context.cookies();
    expect(rest).toEqual([]);
    expect(cookie).toMatchObject({
      name: "__Host-calendar",
      domain: new URL(base).host, // tanpa titik depan: host-only
      path: "/",
      secure: true,
      httpOnly: true,
      sameSite: "Lax",
    });
  }
  return context;
}

export function record(entry) {
  appendFileSync(join(out, "respons.jsonl"), `${JSON.stringify(entry)}\n`);
}

export async function screenshot(page, name) {
  mkdirSync(join(out, "layar"), { recursive: true });
  await page.screenshot({ path: join(out, "layar", `${name}.png`), fullPage: true });
}

function accessLogCount() {
  const logs = compose(project, ["logs", "--no-log-prefix", "caddy"]);
  return `${logs.stdout}${logs.stderr}`
    .split("\n")
    .filter((line) => line.includes('"handled request"') && line.includes(`"uri":"${PATH}?`)).length;
}

/**
 * Jalankan `action`, lalu kembalikan jawaban API yang benar-benar datang dari server lewat TLS
 * (pengamatan saja, tanpa intersepsi) dan sesuai skema kontrak.
 */
export async function apiResponse(page, id, action) {
  const before = accessLogCount();
  const [response] = await Promise.all([
    page.waitForResponse((r) => new URL(r.url()).pathname === PATH),
    action(),
  ]);
  const status = response.status();
  const body = await response.json();
  expect(response.fromServiceWorker()).toBe(false);
  expect(await response.serverAddr()).not.toBeNull();
  expect((await response.securityDetails())?.issuer).toContain("Caddy Local Authority");
  const headers = response.headers();
  expect(headers["cache-control"]).toBe("no-store");
  const valid = status === 200 ? schemas[200] : schemas.error;
  expect(valid(body), JSON.stringify(valid.errors)).toBe(true);
  record({ id, status, headers: { "content-type": headers["content-type"], "cache-control": "no-store" }, body });
  for (let i = 0; accessLogCount() <= before && i < 20; i++) await sleep(250);
  expect(accessLogCount(), "permintaan harus tercatat di access log Caddy").toBeGreaterThan(before);
  return { status, body };
}

export async function expectShown(page, value) {
  await expect(page.locator(".day-detail")).toContainText(rangeText(value));
}

export async function expectFailedWithoutData(page, value) {
  await expect(page.getByRole("alert")).toContainText("Gagal memuat");
  await expect(page.getByRole("grid")).toHaveCount(0);
  await expect(page.locator(".day-detail")).toHaveCount(0);
  await expect(page.locator("body")).not.toContainText(rangeText(value));
  await expect(page.locator("body")).not.toContainText("Tidak ada libur resmi");
}

/** `fetch` dari halaman: TLS dan cookie browser yang sama dengan aplikasi. */
export function pageFetch(page, { month = MONTH, headers = {} } = {}) {
  return page.evaluate(
    async ({ url, headers }) => {
      const response = await fetch(url, { headers, cache: "no-store" });
      return { status: response.status, body: await response.json() };
    },
    { url: `${PATH}?month=${month}`, headers },
  );
}

/** Untuk permintaan yang tidak bisa dibuat browser (dua cookie). Header lewat stdin, TLS diverifikasi. */
export function curl(base, cookie) {
  const url = `${base}${PATH}?month=${MONTH}`;
  const args = ["exec", "-T", "browser", "curl", "--silent", "--show-error", "--cacert", "/tmp/root.crt"];
  const output = compose(project, [...args, "-H", "@-", "-w", "\n%{http_code}", url], {
    input: `Cookie: ${cookie}\n`,
  }).stdout;
  const [body, status] = output.split("\n");
  return { status: Number(status), body: JSON.parse(body) };
}
