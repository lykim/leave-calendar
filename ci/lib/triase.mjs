// Triase mutant (ADR-009: target nol survivor dengan triase). Format entri di ci/triase-mutasi.json.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const STATUS = { setara: "lolos", "timeout-loop": "timeout" };
/** Identitas mutant. Berubah satu saja = entri usang, tanpa kredit, dan mutant terbuka lagi. */
export const IDENTITAS = ["berkas", "baris", "kolom", "barisAkhir", "kolomAkhir", "mutator", "mutan", "sha256Sumber"];
const kunci = (m) => JSON.stringify(IDENTITAS.map((k) => m[k]));
const sebut = (m) => `${m.berkas}:${m.baris}:${m.kolom}-${m.barisAkhir}:${m.kolomAkhir} ${m.mutator} -> ${m.mutan}`;
const BUKTI_LOOP = /^Hit limit reached/;

export const hashSumber = (isi) => createHash("sha256").update(isi.replaceAll("\r\n", "\n")).digest("hex");

export function bacaTriase(berkas) {
  if (!existsSync(berkas)) return [];
  const isi = JSON.parse(readFileSync(berkas, "utf8"));
  if (isi.versi !== 1 || !Array.isArray(isi.mutan)) throw new Error(`Format triase tidak dikenal: ${berkas}`);
  return isi.mutan;
}

/**
 * `mutan` = hasil satu run penuh: identitas + { hasil: "lolos"|"tanpa-tes"|"timeout"|"tertangkap"|"tak-valid"|"error", bukti }.
 * `cacat` = berkas triase tidak boleh dipakai; `tahan` = hal yang menahan gate; `usang` = peringatan.
 */
export function nilaiTriase(kelompok, mutan, entri) {
  const milik = entri.filter((e) => e.kelompok === kelompok);
  const cacat = [];
  const tahan = [];
  const peta = new Map();
  for (const e of milik) {
    // `mutan` boleh string kosong: pengganti kosong adalah mutant yang sah.
    const kurang = IDENTITAS.filter((k) => e[k] === undefined || (e[k] === "" && k !== "mutan"));
    if (kurang.length) cacat.push(`${sebut(e)}: kurang ${kurang.join(", ")}`);
    if (!Object.hasOwn(STATUS, e.status)) cacat.push(`${sebut(e)}: status harus ${Object.keys(STATUS).join(" atau ")}`);
    if (typeof e.alasan !== "string" || !e.alasan.trim()) cacat.push(`${sebut(e)}: alasan kosong`);
    if (peta.has(kunci(e))) tahan.push(`entri ganda: ${sebut(e)}`);
    peta.set(kunci(e), e);
  }
  const jumlah = new Map();
  for (const m of mutan) jumlah.set(kunci(m), (jumlah.get(kunci(m)) ?? 0) + 1);

  const kategori = { total: mutan.length, terbunuh: 0, setara: 0, timeoutLoop: 0, takValid: 0, terbuka: 0 };
  const usang = [];
  const cocok = new Set();
  for (const m of mutan) {
    const e = peta.get(kunci(m));
    if (e) cocok.add(e);
    if (e && jumlah.get(kunci(m)) > 1) tahan.push(`entri ambigu (cocok dengan ${jumlah.get(kunci(m))} mutant): ${sebut(m)}`);
    if (m.hasil === "tertangkap" || m.hasil === "tak-valid") {
      kategori[m.hasil === "tertangkap" ? "terbunuh" : "takValid"]++;
      if (e) usang.push(`${sebut(e)}: entri tidak terpakai, mutant ${m.hasil} pada run ini`);
    } else if (e && m.hasil === STATUS[e.status] && (e.status === "setara" || BUKTI_LOOP.test(m.bukti ?? ""))) {
      kategori[e.status === "setara" ? "setara" : "timeoutLoop"]++;
    } else {
      kategori.terbuka++;
      const catatan = e ? ` (entri ${e.status} tidak cocok dengan hasil ${m.hasil}${m.hasil === "timeout" ? " tanpa bukti Hit limit reached" : ""})` : "";
      tahan.push(`${m.hasil}: ${sebut(m)}${catatan}`);
    }
  }
  usang.push(...milik.filter((e) => !cocok.has(e)).map((e) => `${sebut(e)}: tidak cocok dengan mutant mana pun`));
  return { cacat, tahan, usang, kategori };
}
