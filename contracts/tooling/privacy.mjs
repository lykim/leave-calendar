// Lint privasi untuk example, examples, default dan enum kontrak. Pakai: node tooling/privacy.mjs [berkas.json...]
// Berbasis daftar izin: field, bentuk nilai dan jadwal sintetis yang tidak terdaftar ditolak.
// Menambah contoh baru berarti menambah daftar di bawah secara sadar dan ditinjau.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Jadwal milik "pengguna yang masuk" versi sintetis. Selain ini bisa jadi tanggal peer.
const SCHEDULES = [{ scheduleId: 'sch-123', startDate: '2027-02-22', endDate: '2027-03-14' }];
const RANGES = new Set(SCHEDULES.map((s) => `${s.scheduleId} ${s.startDate}..${s.endDate}`));
const listed = (values) => {
  const set = new Set(values);
  return (value) => set.has(value);
};

const CONTAINERS = new Set(['items']);
const VALUES = {
  month: (value) => /^2027-(0[1-9]|1[0-2])$/.test(value),
  scheduleId: listed(SCHEDULES.map((s) => s.scheduleId)),
  startDate: listed(SCHEDULES.map((s) => s.startDate)),
  endDate: listed(SCHEDULES.map((s) => s.endDate)),
  code: listed(['INVALID_MONTH', 'UNAUTHENTICATED', 'UNAVAILABLE']),
};

// Mengumpulkan example, examples, default dan enum beserta nama field yang dinilainya.
function valuesIn(node, path = '#', name, parent) {
  if (node === null || typeof node !== 'object') return [];
  // Objek parameter membawa nama field untuk schema dan example-nya.
  const own = typeof node.in === 'string' && typeof node.name === 'string' ? node.name : name;
  return Object.entries(node).flatMap(([key, value]) => {
    const here = `${path}/${key}`;
    // Nama properti dan nama respons ("default") bukan kata kunci contoh.
    if (parent === 'properties') return valuesIn(value, here, key, key);
    if (parent !== 'responses') {
      if (key === 'example' || key === 'default') return [[here, value, own]];
      if (key === 'enum') return value.map((entry, i) => [`${here}/${i}`, entry, own]);
      if (key === 'examples') {
        return Object.entries(value).map(([label, entry]) => [`${here}/${label}`, entry?.value ?? entry, own]);
      }
    }
    return valuesIn(value, here, own, key);
  });
}

function check(value, path, name, report) {
  if (Array.isArray(value)) {
    value.forEach((item, i) => check(item, `${path}/${i}`, name, report));
  } else if (value !== null && typeof value === 'object') {
    for (const [field, child] of Object.entries(value)) {
      if (!CONTAINERS.has(field) && !Object.hasOwn(VALUES, field)) {
        report(`${path}: field "${field}" tidak diizinkan`);
      } else {
        check(child, `${path}/${field}`, field, report);
      }
    }
    if ('startDate' in value || 'endDate' in value || 'scheduleId' in value) {
      const schedule = `${value.scheduleId ?? '(tanpa scheduleId)'} ${value.startDate}..${value.endDate}`;
      if (!RANGES.has(schedule)) report(`${path}: jadwal ${schedule} tidak terdaftar`);
    }
  } else if (!Object.hasOwn(VALUES, name ?? '') || !VALUES[name](value)) {
    report(`${path}: nilai ${name ?? '(tanpa nama)'} "${value}" tidak terdaftar`);
  }
}

const files = process.argv.length > 2 ? process.argv.slice(2) : [fileURLToPath(new URL('../openapi.json', import.meta.url))];
let failed = false;
for (const file of files) {
  const report = (message) => {
    failed = true;
    console.error(`${file} ${message}`);
  };
  const values = valuesIn(JSON.parse(readFileSync(file, 'utf8')));
  if (values.length === 0) report('tidak ada example untuk diperiksa');
  for (const [path, value, name] of values) check(value, path, name, report);
}
process.exitCode = failed ? 1 : 0;
