import test from 'node:test';
import assert from 'node:assert/strict';
import { scanText, parseEnvExample, auditEnvUsage, formatText, formatMarkdown } from '../src/index.js';

test('finds Node env usage', () => {
  const usages = scanText('process.env.PORT; process.env["DATABASE_URL"]; import.meta.env.PUBLIC_URL;');
  assert.deepEqual(usages.map((u) => u.name).sort(), ['DATABASE_URL', 'PORT', 'PUBLIC_URL']);
});

test('finds Python/PHP/Go/Ruby usage', () => {
  const text = 'os.getenv("A")\nos.environ["B"]\ngetenv("C")\n$_ENV["D"]\nos.Getenv("E")\nENV["F"]';
  const names = scanText(text).map((u) => u.name).sort();
  assert.deepEqual(names, ['A', 'B', 'C', 'D', 'E', 'F']);
});

test('parses env example keys', () => {
  assert.deepEqual(parseEnvExample('# hi\nPORT=\nexport DATABASE_URL=\nBAD-key=\n'), ['DATABASE_URL', 'PORT']);
});

test('audits missing and unused variables', () => {
  const result = auditEnvUsage('examples', { env: 'examples/.env.example' });
  assert.deepEqual(result.missing.sort(), ['AWS_REGION', 'JWT_SECRET', 'QUEUE_URL']);
  assert.deepEqual(result.unused, ['UNUSED_FLAG']);
});

test('formats text and markdown', () => {
  const result = auditEnvUsage('examples', { env: 'examples/.env.example' });
  assert.match(formatText(result), /Missing/);
  assert.match(formatMarkdown(result), /Env Usage Audit/);
});

test('ignores configured variables', () => {
  const result = auditEnvUsage('examples', { env: 'examples/.env.example', ignore: 'JWT_SECRET,QUEUE_URL,AWS_REGION' });
  assert.equal(result.missing.length, 0);
});
