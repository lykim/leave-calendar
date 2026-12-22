// Diff perubahan memutus terhadap revisi awal kontrak Sprint 0.
// Pakai: node tooling/diff.mjs [berkas-revisi]  (default: openapi.json)
// Butuh riwayat git yang memuat BASE (di CI: fetch-depth 0).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '7442670';
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
const revision = process.argv[2] ? resolve(process.argv[2]) : join(root, 'openapi.json');

const work = mkdtempSync(join(tmpdir(), 'contract-diff-'));
try {
  const base = join(work, 'base.json');
  writeFileSync(base, execFileSync('git', ['show', `${BASE}:contracts/openapi.json`], { cwd: root }));
  const { status } = spawnSync(
    process.execPath,
    [require.resolve('@oasdiff/oasdiff/bin/oasdiff.js'), 'breaking', base, revision, '--fail-on', 'ERR'],
    { stdio: 'inherit' },
  );
  process.exitCode = status ?? 2;
} finally {
  rmSync(work, { recursive: true, force: true });
}
