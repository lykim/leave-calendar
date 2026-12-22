// Lint privasi untuk example/examples kontrak. Pakai: node tooling/privacy.mjs [berkas.json...]
// Berbasis daftar izin: field, bentuk nilai dan jadwal sintetis yang tidak terdaftar ditolak.
// Menambah contoh baru berarti menambah daftar di bawah secara sadar dan ditinjau.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONTAINERS = new Set(['items']);
const VALUES = {
  month: /^2027-(0[1-9]|1[0-2])$/,
  scheduleId: /^sch-\d+$/,
  startDate: /^\d{4}-\d{2}-\d{2}$/,
  endDate: /^\d{4}-\d{2}-\d{2}$/,
  code: /^[A-Z]+(_[A-Z]+)*$/,
};
// Jadwal milik "pengguna yang masuk" versi sintetis. Selain ini bisa jadi tanggal peer.
const SCHEDULES = new Set(['sch-123 2027-02-22..2027-03-14']);

function examplesIn(node, path = '#') {
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, value]) => {
    const here = `${path}/${key}`;
    if (key === 'example') return [[here, value]];
    // Di objek skema "properties", "example(s)" bisa berupa nama properti; kontrak ini tidak memakainya.
    if (key === 'examples') {
      return Object.entries(value).map(([name, entry]) => [`${here}/${name}`, entry?.value ?? entry]);
    }
    return examplesIn(value, here);
  });
}

function check(value, path, key, report) {
  if (Array.isArray(value)) {
    value.forEach((item, i) => check(item, `${path}/${i}`, key, report));
  } else if (value !== null && typeof value === 'object') {
    for (const [name, child] of Object.entries(value)) {
      if (!CONTAINERS.has(name) && !Object.hasOwn(VALUES, name)) {
        report(`${path}: field "${name}" tidak diizinkan`);
      } else {
        check(child, `${path}/${name}`, name, report);
      }
    }
    if ('scheduleId' in value) {
      const schedule = `${value.scheduleId} ${value.startDate}..${value.endDate}`;
      if (!SCHEDULES.has(schedule)) report(`${path}: jadwal ${schedule} tidak terdaftar`);
    }
  } else {
    // Contoh parameter berupa nilai lepas; satu-satunya parameter saat ini adalah month.
    const name = key ?? 'month';
    if (!VALUES[name]?.test(String(value))) report(`${path}: nilai ${name} "${value}" bukan data sintetis`);
  }
}

const files = process.argv.length > 2 ? process.argv.slice(2) : [fileURLToPath(new URL('../openapi.json', import.meta.url))];
let failed = false;
for (const file of files) {
  const report = (message) => {
    failed = true;
    console.error(`${file} ${message}`);
  };
  const examples = examplesIn(JSON.parse(readFileSync(file, 'utf8')));
  if (examples.length === 0) report('tidak ada example untuk diperiksa');
  for (const [path, value] of examples) check(value, path, undefined, report);
}
process.exitCode = failed ? 1 : 0;
