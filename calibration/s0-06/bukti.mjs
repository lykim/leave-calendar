// Bukti browser S0-06. Prasyarat: mock Prism (contracts: npm run mock) dan
// dev server (frontend: npx vite --port 5186 --strictPort --host 127.0.0.1).
// Jalankan: npm install && node bukti.mjs   (memakai Chrome yang sudah terpasang)
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:5186";
const API = "**/me/calendar/official*";
const browser = await chromium.launch({ channel: "chrome" });
const hasil = [];

async function buka(width = 360, height = 720) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: true,
    locale: "id-ID",
    timezoneId: "America/Los_Angeles", // zona perangkat sengaja jauh dari perusahaan
  });
  return { context, page: await context.newPage() };
}
const foto = (page, nama) =>
  page.screenshot({ path: fileURLToPath(new URL(`${nama}.png`, import.meta.url)), fullPage: true });
const fokus = (page) => page.evaluate(() => document.activeElement?.getAttribute("aria-label"));
const catat = (kasus, pengamatan) => hasil.push(`${kasus}: ${pengamatan}`);

// 06-A memuat: jawaban mock ditahan.
{
  const { context, page } = await buka();
  await page.route(API, () => {});
  await page.goto(BASE);
  await page.getByRole("status").getByText("Memuat jadwal").waitFor();
  assert.equal(await page.getByRole("grid").count(), 0);
  await foto(page, "06-a-memuat");
  catat("06-A", "penanda 'Memuat jadwal…' (role=status), tanpa grid");
  await context.close();
}

// 06-B kosong: mock statis tidak punya bulan kosong, jadi jawaban diganti di browser.
{
  const { context, page } = await buka();
  await page.route(API, (route) => route.fulfill({ json: { month: "2027-03", items: [] } }));
  await page.goto(BASE);
  await page.getByText("Tidak ada libur resmi pada Maret 2027.").waitFor();
  assert.equal(await page.getByRole("gridcell", { name: /Libur resmi/ }).count(), 0);
  await foto(page, "06-b-kosong");
  catat("06-B", "keterangan kosong, 0 sel berlabel Libur resmi (jawaban disisipkan di browser)");
  await context.close();
}

// 06-C libur resmi dari mock Prism, sentuhan, keyboard dan fokus.
{
  const { context, page } = await buka();
  const jawaban = page.waitForResponse(API);
  await page.goto(BASE);
  const response = await jawaban;
  assert.equal(response.status(), 200);
  await page.getByRole("grid").waitFor();
  await page.evaluate(() => document.fonts.ready);
  catat("06-C respons mock", JSON.stringify(await response.json()));
  await foto(page, "06-c-libur-resmi");
  catat("06-C sel libur", `${await page.getByRole("gridcell", { name: /Libur resmi/ }).count()} sel (1–14 Maret)`);
  catat("font", `Atkinson dimuat: ${await page.evaluate(() => document.fonts.check('17px "Atkinson Hyperlegible"'))}`);

  await page.getByRole("gridcell", { name: /^Rabu, 3 Maret/ }).tap();
  await page.getByRole("region").getByText("Rabu, 3 Maret 2027").waitFor();
  await foto(page, "06-c-sentuh-3-maret");
  catat("sentuh", "tap 3 Maret membuka rincian tanggal itu");

  await page.getByRole("gridcell", { name: /^Senin, 15 Maret/ }).tap();
  await page.getByText("Tidak ada libur resmi pada tanggal ini.").waitFor();
  await foto(page, "06-c-luar-rentang");

  await page.reload();
  await page.getByRole("grid").waitFor();
  const urutan = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    urutan.push(await fokus(page));
  }
  catat("Tab", urutan.join(" | "));
  await foto(page, "kbd-1-fokus-hari-ini");
  for (const tombol of ["ArrowRight", "ArrowDown", "Home", "End", "ArrowUp", "Enter"]) {
    await page.keyboard.press(tombol);
    catat(tombol, await fokus(page));
  }
  await foto(page, "kbd-2-panah-dan-enter");
  await page.keyboard.press("PageDown");
  await page.getByRole("heading", { name: "April 2027" }).waitFor();
  await page.getByRole("alert").getByText("Gagal memuat").waitFor();
  catat("PageDown", "judul April 2027; mock statis menjawab Maret, jadi 'Gagal memuat'");
  catat("fokus sesudah PageDown gagal", await page.evaluate(() => document.activeElement?.textContent));
  await foto(page, "gagal-memuat");
  await page.goto(BASE);
  await page.getByRole("grid").waitFor();
  await page.keyboard.press("Tab");
  await foto(page, "kbd-3-fokus-tombol-bulan");

  catat("label untuk pembaca layar (ARIA)", `\n${await page.locator("main").ariaSnapshot()}`);

  // 06-E: peramban benar-benar offline, lalu coba lagi sesudah tersambung.
  await context.setOffline(true);
  await page.getByRole("alert").getByText("Koneksi terputus").waitFor();
  assert.equal(await page.getByRole("grid").count(), 0);
  await foto(page, "06-e-koneksi-terputus");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Coba lagi" }).tap();
  await page.getByRole("grid").waitFor();
  catat("06-E", "offline membuang grid dan rincian; 'Coba lagi' memuat ulang jadwal");
  await context.close();
}

// 06-D: sesudah jadwal tampil, mock menjawab 401 (Prefer: code=401).
{
  const { context, page } = await buka();
  await page.goto(BASE);
  await page.getByRole("grid").waitFor();
  await page.route(API, (route) =>
    route.continue({ headers: { ...route.request().headers(), prefer: "code=401" } }),
  );
  const jawaban = page.waitForResponse(API);
  await page.getByRole("button", { name: /Bulan berikutnya/ }).tap();
  assert.equal((await jawaban).status(), 401);
  await page.getByRole("alert").getByText("Akses ditolak").waitFor();
  const teks = await page.locator("body").innerText();
  assert.doesNotMatch(teks, /Maret|Februari|Libur resmi/);
  await foto(page, "06-d-akses-ditolak");
  catat("06-D", `401 dari mock; isi halaman: ${JSON.stringify(teks)}`);
  await context.close();
}

// Layar tersempit: area sentuh dan tidak ada gulir mendatar.
{
  const { context, page } = await buka(320, 640);
  await page.goto(BASE);
  await page.getByRole("grid").waitFor();
  const ukuran = await page.evaluate(() => {
    const kotak = [...document.querySelectorAll('[role="gridcell"], button')].map((e) => e.getBoundingClientRect());
    return {
      lebarMin: Math.min(...kotak.map((k) => k.width)),
      tinggiMin: Math.min(...kotak.map((k) => k.height)),
      gulirMendatar: document.documentElement.scrollWidth > innerWidth,
    };
  });
  assert.ok(ukuran.lebarMin >= 44 && ukuran.tinggiMin >= 44 && !ukuran.gulirMendatar, JSON.stringify(ukuran));
  await foto(page, "lebar-320");
  catat("320px", JSON.stringify(ukuran));
  await context.close();
}

await browser.close();
console.log(hasil.join("\n"));
