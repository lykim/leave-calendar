import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const script = fileURLToPath(new URL('./diff.mjs', import.meta.url));
const contract = JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8'));

function diff(revision) {
  const args = [script];
  if (revision) {
    const file = join(mkdtempSync(join(tmpdir(), 'diff-')), 'openapi.json');
    writeFileSync(file, JSON.stringify(revision));
    args.push(file);
  }
  return spawnSync(process.execPath, args, { encoding: 'utf8' });
}

describe('contract:diff terhadap 7442670', () => {
  test('kontrak saat ini tidak memutus kompatibilitas', () => {
    expect(diff().status).toBe(0);
  });

  test('menolak properti respons wajib yang menjadi opsional', () => {
    const broken = structuredClone(contract);
    broken.components.schemas.PersonalSchedule.required = ['scheduleId', 'startDate'];
    const result = diff(broken);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('response-property-became-optional');
  });
});
