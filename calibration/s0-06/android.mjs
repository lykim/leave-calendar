// Bukti WebView Android S0-06 (emulator), lewat adb dan Chrome DevTools Protocol.
//
// Prasyarat: mock Prism (port 4010), `vite preview` (port 5186; bukan `vite`, karena
// klien HMR memuat ulang halaman saat koneksi pulih), dan APK debug yang dibangun
// dengan `server: { url: "http://10.0.2.2:5186", cleartext: true }` di
// capacitor.config.ts (sementara, jangan di-commit), sudah terpasang.
// Jalankan: ADB=<path adb> node android.mjs
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ADB = process.env.ADB;
const PKG = "id.rulysoft.calendar";
const adb = (...args) => execFileSync(ADB, args, { maxBuffer: 1 << 26 });
const sh = (command) => adb("shell", command).toString();
const tunggu = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const hasil = [];
const catat = (kasus, pengamatan) => {
  hasil.push(`${kasus}: ${pengamatan}`);
  console.log(hasil.at(-1));
};
const foto = (nama) =>
  writeFileSync(fileURLToPath(new URL(`android/${nama}.png`, import.meta.url)), adb("exec-out", "screencap", "-p"));

// ---- DevTools ----
let socket;
let id = 0;
const pending = new Map();
let onPaused = null;

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    pending.set(++id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
const js = async (expression) =>
  (await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })).result.value;

async function sampai(expression, batas = 30000) {
  const akhir = Date.now() + batas;
  while (Date.now() < akhir) {
    if (await js(expression).catch(() => false)) return;
    await tunggu(300);
  }
  throw new Error(`tidak tercapai: ${expression}`);
}

async function mulai() {
  sh(`am force-stop ${PKG}`);
  sh(`am start -W -n ${PKG}/.MainActivity`);
  let target;
  for (let i = 0; i < 60 && !target; i++) {
    await tunggu(500);
    const pid = sh(`pidof ${PKG}`).trim();
    adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
    const daftar = await fetch("http://127.0.0.1:9333/json").then((r) => r.json(), () => []);
    target = daftar.find((t) => t.type === "page" && t.url.includes("5186"));
  }
  assert.ok(target, "WebView tidak memuat dev server");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.onopen = resolve;
    socket.onerror = reject;
  });
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Fetch.requestPaused") return onPaused?.(message.params);
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result);
  };
  await send("Runtime.enable");
  await send("Page.enable");
}

/** Muat ulang dengan permintaan API yang dicegat (atau diteruskan bila handler null). */
async function muat(handler) {
  onPaused = handler;
  if (handler) await send("Fetch.enable", { patterns: [{ urlPattern: "*/me/calendar/official*" }] });
  else await send("Fetch.disable");
  await send("Page.reload", { ignoreCache: true });
  await tunggu(1000);
}

const ada = (teks) => `document.body.innerText.includes(${JSON.stringify(teks)})`;
const jumlah = (selector) => js(`document.querySelectorAll('${selector}').length`);

/** Sentuhan asli lewat adb pada node aksesibilitas Android. */
async function sentuh(pola) {
  // Dump pertama bisa kosong: WebView baru menyusun pohon aksesibilitas saat diminta.
  for (let coba = 0; coba < 5; coba++) {
    // Di emulator ini uiautomator kadang keluar 137 sesudah berkas tertulis.
    sh("uiautomator dump /sdcard/ui.xml || true");
    const xml = sh("cat /sdcard/ui.xml");
    for (const [node] of xml.matchAll(/<node [^>]*>/g)) {
      const teks = / text="([^"]*)"/.exec(node)?.[1] || / content-desc="([^"]*)"/.exec(node)?.[1] || "";
      if (!pola.test(teks)) continue;
      const [x1, y1, x2, y2] = / bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node).slice(1).map(Number);
      sh(`input tap ${(x1 + x2) >> 1} ${(y1 + y2) >> 1}`);
      return teks;
    }
    await tunggu(1500);
  }
  throw new Error(`node tidak ditemukan: ${pola}`);
}

await mulai();
catat("WebView", await js("navigator.userAgent"));
catat("viewport", await js("`${innerWidth}x${innerHeight} css px, dpr ${devicePixelRatio}`"));

// 06-A
await muat(() => {});
await sampai(ada("Memuat jadwal"));
assert.equal(await jumlah('[role="grid"]'), 0);
foto("06-a-memuat");
catat("06-A", "lulus: penanda memuat, tanpa grid (permintaan ditahan)");

// 06-B
await muat((p) =>
  send("Fetch.fulfillRequest", {
    requestId: p.requestId,
    responseCode: 200,
    responseHeaders: [{ name: "content-type", value: "application/json" }],
    body: Buffer.from(JSON.stringify({ month: "2027-03", items: [] })).toString("base64"),
  }),
);
await sampai(ada("Tidak ada libur resmi pada Maret 2027."));
assert.equal(await jumlah(".is-leave"), 0);
foto("06-b-kosong");
catat("06-B", "lulus: keterangan kosong, 0 sel libur (jawaban disisipkan)");

// 06-C
await muat(null);
await sampai(ada("Kembali bekerja"));
await tunggu(1000);
assert.equal(await jumlah(".is-leave"), 14);
const ukuran = await js(`Math.min(...[...document.querySelectorAll('[role="gridcell"], button')]
  .flatMap((e) => [e.getBoundingClientRect().width, e.getBoundingClientRect().height]))`);
foto("06-c-libur-resmi");
catat("06-C", `lulus: mock Prism, 14 sel libur, area sentuh terkecil ${ukuran.toFixed(1)} css px`);

catat("sentuh", `tap asli pada "${await sentuh(/^Rabu, 3 Maret 2027/)}"`);
await sampai(`document.getElementById("detail-title").textContent.startsWith("Rabu, 3 Maret")`);
await tunggu(500);
foto("06-c-sentuh-3-maret");

// Tombol Tab dan panah dari papan ketik (keyevent).
await muat(null);
await sampai(ada("Kembali bekerja"));
for (let i = 0; i < 3; i++) sh("input keyevent KEYCODE_TAB");
sh("input keyevent KEYCODE_DPAD_RIGHT");
await tunggu(800);
foto("kbd-panah");
catat("keyboard", `fokus: ${await js("document.activeElement.getAttribute('aria-label')")}`);

// 06-E: mode pesawat sungguhan.
await muat(null);
await sampai(ada("Kembali bekerja"));
sh("cmd connectivity airplane-mode enable");
try {
  await sampai(ada("Koneksi terputus"));
  assert.equal(await jumlah('[role="grid"]'), 0);
  await tunggu(500);
  foto("06-e-koneksi-terputus");
} finally {
  sh("cmd connectivity airplane-mode disable");
}
await tunggu(6000);
await sentuh(/^Coba lagi/);
await sampai(ada("Kembali bekerja"));
catat("06-E", "lulus: mode pesawat membuang jadwal; 'Coba lagi' memuat ulang");

// Kembali dari latar belakang, lalu akses sudah dicabut (06-D).
onPaused = (p) =>
  send("Fetch.continueRequest", {
    requestId: p.requestId,
    headers: [...Object.entries(p.request.headers), ["Prefer", "code=401"]].map(([name, value]) => ({ name, value })),
  });
await send("Fetch.enable", { patterns: [{ urlPattern: "*/me/calendar/official*" }] });
sh("input keyevent KEYCODE_HOME");
await tunggu(1500);
sh(`am start -W -n ${PKG}/.MainActivity`);
await sampai(ada("Akses ditolak"));
const teks = await js("document.body.innerText");
assert.doesNotMatch(teks, /Maret|Februari|Libur resmi/);
await tunggu(500);
foto("06-d-akses-ditolak");
catat("06-D", "lulus: kembali dari latar memuat ulang; 401 mock menghapus seluruh rincian");

// Gagal memuat: server menjawab 500.
await muat((p) => send("Fetch.fulfillRequest", { requestId: p.requestId, responseCode: 500 }));
await sampai(ada("Gagal memuat"));
foto("gagal-memuat");
catat("gagal memuat", "lulus: 500 tampil sebagai gagal memuat, bukan koneksi terputus");

socket.close();
writeFileSync(fileURLToPath(new URL("android/keluaran.txt", import.meta.url)), hasil.join("\n") + "\n");
