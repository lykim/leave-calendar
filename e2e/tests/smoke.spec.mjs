// 07-A, 07-B, 07-C. Tiap tes menyiapkan prasyaratnya sendiri.
import { expect, test } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import * as s from "./support.mjs";

test.beforeEach(() => s.startDatabase());
test.afterEach(() => s.startDatabase());

async function open(browser, id, value, options) {
  const token = s.seed(value);
  const context = await s.openContext(browser, s.UJI, token, options);
  const page = await context.newPage();
  const response = await s.apiResponse(page, id, () => page.goto(`${s.UJI}/`));
  expect(response).toEqual({ status: 200, body: { month: s.MONTH, items: [s.asItem(value)] } });
  await s.expectShown(page, value);
  return { context, page };
}

/** 07-B: ganti nilai lewat SQL langsung, muat ulang, tanpa membangun ulang atau me-restart apa pun. */
async function changeAndReload(page, id, from, to) {
  const started = () => [s.containerState("api").StartedAt, s.containerState("caddy").StartedAt];
  const assets = () => page.evaluate(() => [...document.scripts].map((script) => script.src));
  const before = { started: started(), assets: await assets() };
  s.sql(
    `UPDATE official_schedule SET schedule_id = '${to.scheduleId}', starts = '${to.starts}', ` +
      `ends = '${to.ends}' WHERE schedule_id = '${from.scheduleId}'`,
  );
  const response = await s.apiResponse(page, id, () => page.reload());
  expect(response.body.items).toEqual([s.asItem(to)]);
  await s.expectShown(page, to);
  await expect(page.locator("body")).not.toContainText(s.rangeText(from));
  expect({ started: started(), assets: await assets() }).toEqual(before);
}

test("07-A/B demo", async ({ browser }) => {
  const first = s.randomValue();
  const second = s.randomValue(first);
  const size = { width: 412, height: 915 };
  const videos = join(s.out, "video");
  mkdirSync(videos, { recursive: true });
  const recordVideo = { dir: process.env.CALENDAR_SMOKE_RESULTS, size };
  const { context, page } = await open(browser, "07-A/B", first, { viewport: size, recordVideo });
  await s.screenshot(page, "07-ab-1-nilai-pertama");
  await page.waitForTimeout(1500); // agar terbaca di rekaman
  await changeAndReload(page, "07-A/B", first, second);
  await s.screenshot(page, "07-ab-2-nilai-baru");
  await page.waitForTimeout(1500);
  const video = page.video();
  await context.close();
  await video.saveAs(join(videos, "07-ab-demo.webm"));
});

test("07-A", async ({ browser }) => {
  const { context, page } = await open(browser, "07-A", s.randomValue());
  await s.screenshot(page, "07-a");
  await context.close();
});

test("07-B", async ({ browser }) => {
  const first = s.randomValue();
  const { context, page } = await open(browser, "07-B", first);
  await changeAndReload(page, "07-B", first, s.randomValue(first));
  await s.screenshot(page, "07-b");
  await context.close();
});

// Muat ulang membuktikan tanpa sukses palsu; tanpa muat ulang membuktikan data yang tampil dibuang.
const triggers = {
  "07-C muat ulang": (page) => page.reload(),
  "07-C tanpa muat ulang": (page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))),
};

for (const [id, trigger] of Object.entries(triggers)) {
  test(id, async ({ browser }) => {
    const value = s.randomValue();
    const { context, page } = await open(browser, id, value);
    const sessions = s.sessionRows();
    const apiStarted = s.containerState("api").StartedAt;

    s.stopDatabase();
    expect(s.databaseState()).toBe("exited");
    const failed = await s.apiResponse(page, id, () => trigger(page));
    expect(failed).toEqual({ status: 503, body: { code: "UNAVAILABLE" } });
    await s.expectFailedWithoutData(page, value);
    expect(s.containerState("api")).toMatchObject({ Status: "running", StartedAt: apiStarted });
    await s.screenshot(page, id.replaceAll(" ", "-"));

    // Pulih tanpa seed ulang: sesi yang sama masih berlaku.
    s.startDatabase();
    expect(s.sessionRows()).toBe(sessions);
    const recovered = await s.apiResponse(page, id, () => page.getByRole("button", { name: "Coba lagi" }).click());
    expect(recovered.status).toBe(200);
    await s.expectShown(page, value);
    await context.close();
  });
}
