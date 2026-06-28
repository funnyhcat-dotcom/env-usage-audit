import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const cli = join(root, 'bin', 'env-usage-audit.js');

test('CLI exits non-zero for missing variables', () => {
  const result = spawnSync(process.execPath, [cli, join(root, 'examples'), '--env', join(root, 'examples', '.env.example'), '--fail-on', 'missing'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /JWT_SECRET/);
});

test('CLI emits valid JSON', () => {
  const result = spawnSync(process.execPath, [cli, join(root, 'examples'), '--env', join(root, 'examples', '.env.example'), '--format', 'json'], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  const parsed = JSON.parse(result.stdout);
  assert.equal(parsed.summary.missing, 3);
});
