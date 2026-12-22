// 07-S: pemeriksaan sesi normal, terhadap launcher uji dan biner produksi (data di-seed launcher uji).
import { expect, test } from "@playwright/test";
import * as s from "./support.mjs";

const UNAUTHENTICATED = { status: 401, body: { code: "UNAUTHENTICATED" } };

test.beforeEach(() => s.startDatabase());

/** Seed, ubah keadaan bila perlu, lalu buka halaman dengan cookie pilihan. */
async function visit(browser, base, { alter, cookie = (token) => token } = {}) {
  const value = s.randomValue();
  const token = s.seed(value);
  if (alter) s.sql(alter);
  const context = await s.openContext(browser, base, cookie(token));
  const page = await context.newPage();
  await page.goto(`${base}/`);
  return { value, token, context, page };
}

for (const [name, base] of [["uji", s.UJI], ["produksi", s.PRODUKSI]]) {
  const id = (label) => `07-S ${name}: ${label}`;

  test(id("sesi sah"), async ({ browser }) => {
    const { value, token, page, context } = await visit(browser, base);
    await s.expectShown(page, value);
    expect((await s.pageFetch(page)).status).toBe(200);
    expect(await page.evaluate(() => document.cookie)).not.toContain(token);
    // Kontrol untuk kasus curl di bawah: satu cookie lewat jalur yang sama diterima.
    expect(s.curl(base, `__Host-calendar=${token}`).status).toBe(200);
    await context.close();
  });

  const rejected = {
    "tanpa cookie": { cookie: () => null },
    "token tak dikenal": { cookie: () => "f".repeat(64) },
    "idle lewat 30 menit": { alter: "UPDATE web_session SET last_seen_at = now() - interval '31 minutes'" },
    "absolut lewat 12 jam": { alter: "UPDATE web_session SET issued_at = now() - interval '12 hours 1 minute'" },
    "anggota nonaktif": { alter: "UPDATE member SET active = false" },
    "sesi dicabut": { alter: "UPDATE web_session SET revoked_at = now()" },
  };
  for (const [label, setup] of Object.entries(rejected)) {
    test(id(label), async ({ browser }) => {
      const { value, page, context } = await visit(browser, base, setup);
      await expect(page.getByRole("alert")).toContainText("Akses ditolak");
      await expect(page.locator("body")).not.toContainText(s.rangeText(value));
      expect(await s.pageFetch(page)).toEqual(UNAUTHENTICATED);
      s.record({ id: id(label), ...UNAUTHENTICATED });
      await context.close();
    });
  }

  test(id("dua cookie"), () => {
    const token = s.seed(s.randomValue());
    const cookie = `__Host-calendar=${token}`;
    expect(s.curl(base, `${cookie}; ${cookie}`)).toEqual(UNAUTHENTICATED);
  });

  test(id("hanya Bearer"), async ({ browser }) => {
    const { token, page, context } = await visit(browser, base, { cookie: () => null });
    expect(await s.pageFetch(page, { headers: { authorization: `Bearer ${token}` } })).toEqual(UNAUTHENTICATED);
    await context.close();
  });

  test(id("cookie bersama Authorization"), async ({ browser }) => {
    const { token, page, context } = await visit(browser, base);
    expect(await s.pageFetch(page, { headers: { authorization: `Bearer ${token}` } })).toEqual(UNAUTHENTICATED);
    await context.close();
  });

  test(id("month salah"), async ({ browser }) => {
    const { page, context } = await visit(browser, base);
    expect(await s.pageFetch(page, { month: "2027-13" })).toEqual({ status: 400, body: { code: "INVALID_MONTH" } });
    await context.close();
  });

  test(id("jadwal dibatalkan dan milik orang lain"), async ({ browser }) => {
    const other = "00000000-0000-4000-8000-000000000002";
    const alter =
      `INSERT INTO member VALUES ('${other}', true); ` +
      `INSERT INTO official_schedule SELECT 'lain-' || schedule_id, '${other}', starts, ends, 'official' ` +
      "FROM official_schedule; " +
      "INSERT INTO official_schedule SELECT 'batal-' || schedule_id, member_id, starts, ends, 'cancelled' " +
      "FROM official_schedule WHERE schedule_id NOT LIKE 'lain-%'";
    const { value, page, context } = await visit(browser, base, { alter });
    expect(s.sql("SELECT count(*) FROM official_schedule")).toBe("3");
    expect(await s.pageFetch(page)).toEqual({ status: 200, body: { month: s.MONTH, items: [s.asItem(value)] } });
    await context.close();
  });
}
