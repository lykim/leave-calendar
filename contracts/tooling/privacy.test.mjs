import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const script = fileURLToPath(new URL('./privacy.mjs', import.meta.url));
const defect = (name) => fileURLToPath(new URL(`../../calibration/s0-03/${name}`, import.meta.url));
const lint = (...files) => spawnSync(process.execPath, [script, ...files], { encoding: 'utf8' });

describe('lint privasi examples', () => {
  test('examples kontrak lolos', () => {
    const result = lint();
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  test.each([
    ['cacat-nama-orang.json', 'field "memberName" tidak diizinkan'],
    ['cacat-nama-di-nilai.json', 'nilai scheduleId "Budi Santoso" tidak terdaftar'],
    ['cacat-tanggal-peer.json', 'jadwal sch-456 2027-03-08..2027-03-12 tidak terdaftar'],
    ['cacat-saldo.json', 'field "saldo" tidak diizinkan'],
    ['cacat-tanpa-schedule-id.json', 'jadwal (tanpa scheduleId) 2027-03-08..2027-03-12 tidak terdaftar'],
    ['cacat-code-nama.json', 'nilai code "BUDI" tidak terdaftar'],
    ['cacat-default-enum.json', 'enum/1: nilai code "BUDI" tidak terdaftar'],
    ['cacat-default-enum.json', 'default: nilai startDate "2027-03-08" tidak terdaftar'],
  ])('menolak %s', (name, reason) => {
    const result = lint(defect(name));
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(reason);
  });

  test('responses.default adalah objek respons, bukan nilai contoh', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'privacy-')), 'default.json');
    writeFileSync(file, JSON.stringify({ responses: { default: { description: 'Gagal' } }, example: { code: 'INVALID_MONTH' } }));
    const result = lint(file);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
  });

  test('tidak lolos kosong: berkas tanpa example ditolak', () => {
    const file = join(mkdtempSync(join(tmpdir(), 'privacy-')), 'kosong.json');
    writeFileSync(file, '{}');
    const result = lint(file);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('tidak ada example');
  });
});
