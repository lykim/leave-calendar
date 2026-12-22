import { spawnSync } from "node:child_process";

export const REPO = new URL("../../", import.meta.url);

/** Jalankan perintah; `shell` diperlukan agar shim .cmd (npm, npx) ditemukan di Windows. */
export function jalan(perintah, argumen, { cwd, bolehGagal = false, diam = false } = {}) {
  const win = process.platform === "win32";
  const lewatShell = win && ["npm", "npx"].includes(perintah);
  const kutip = (a) => (lewatShell && /[\s*{}(),]/.test(a) ? `"${a}"` : a);
  const r = spawnSync(perintah, argumen.map(kutip), {
    cwd,
    shell: lewatShell,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: diam ? "pipe" : ["ignore", "pipe", "inherit"],
  });
  if (r.error) throw r.error;
  if (r.status !== 0 && !bolehGagal) {
    throw new Error(`${perintah} ${argumen.join(" ")} gagal (exit ${r.status})\n${r.stdout ?? ""}${r.stderr ?? ""}`);
  }
  return r;
}
