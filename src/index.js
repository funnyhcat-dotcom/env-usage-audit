import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { extname, join, relative, resolve } from 'node:path';

const DEFAULT_IGNORES = new Set(['NODE_ENV']);
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', 'build', 'coverage', '.next', '.nuxt', 'vendor']);

const PATTERNS = [
  { name: 'node-process-env-dot', regex: /\bprocess\.env\.([A-Z_][A-Z0-9_]*)\b/g },
  { name: 'node-process-env-bracket', regex: /\bprocess\.env\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g },
  { name: 'python-os-environ', regex: /\bos\.environ\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g },
  { name: 'python-os-getenv', regex: /\bos\.getenv\(['"]([A-Z_][A-Z0-9_]*)['"]/g },
  { name: 'php-getenv', regex: /(?<![A-Za-z0-9_.])getenv\(['"]([A-Z_][A-Z0-9_]*)['"]\)/g },
  { name: 'php-server-env', regex: /\$_ENV\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g },
  { name: 'go-os-getenv', regex: /\bos\.Getenv\("([A-Z_][A-Z0-9_]*)"\)/g },
  { name: 'ruby-env', regex: /(?<![A-Za-z0-9_])ENV\[['"]([A-Z_][A-Z0-9_]*)['"]\]/g },
  { name: 'vite-import-meta', regex: /\bimport\.meta\.env\.([A-Z_][A-Z0-9_]*)\b/g },
];

export function auditEnvUsage(root = '.', options = {}) {
  const base = resolve(root);
  const envPath = resolve(options.env || '.env.example');
  const include = parseList(options.include || 'js,jsx,ts,tsx,mjs,cjs,py,php,go,rb').map((x) => `.${x.replace(/^\./, '')}`);
  const ignore = new Set([...DEFAULT_IGNORES, ...parseList(options.ignore || '')]);

  const files = collectFiles(base, include);
  const usages = [];
  for (const file of files) usages.push(...scanFile(file, base, ignore));

  const usedNames = [...new Set(usages.map((u) => u.name))].sort();
  const exampleNames = existsSync(envPath) ? parseEnvExample(readFileSync(envPath, 'utf8')) : [];
  const exampleSet = new Set(exampleNames);
  const usedSet = new Set(usedNames);

  const missing = usedNames.filter((name) => !exampleSet.has(name));
  const unused = exampleNames.filter((name) => !usedSet.has(name) && !ignore.has(name));

  return {
    root: base,
    envFile: envPath,
    files: files.map((f) => relative(base, f)),
    summary: { used: usedNames.length, example: exampleNames.length, missing: missing.length, unused: unused.length },
    used: usedNames,
    example: exampleNames,
    missing,
    unused,
    usages,
  };
}

function collectFiles(base, include) {
  const out = [];
  walk(base, (file) => {
    if (include.includes(extname(file))) out.push(file);
  });
  return out.sort();
}

function walk(dir, onFile) {
  if (!existsSync(dir)) return;
  const stat = statSync(dir);
  if (stat.isFile()) { onFile(dir); return; }
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const child = join(dir, name);
    const childStat = statSync(child);
    if (childStat.isDirectory()) walk(child, onFile);
    else if (childStat.isFile()) onFile(child);
  }
}

export function scanFile(file, base = process.cwd(), ignore = DEFAULT_IGNORES) {
  const text = readFileSync(file, 'utf8');
  return scanText(text, relative(base, file) || file, ignore);
}

export function scanText(text, file = 'input.js', ignore = DEFAULT_IGNORES) {
  const usages = [];
  for (const pattern of PATTERNS) {
    pattern.regex.lastIndex = 0;
    let match;
    while ((match = pattern.regex.exec(text))) {
      const name = match[1];
      if (ignore.has(name)) continue;
      usages.push({ name, file, line: lineNumber(text, match.index), pattern: pattern.name });
    }
  }
  return dedupeUsages(usages).sort((a, b) => a.name.localeCompare(b.name) || a.file.localeCompare(b.file) || a.line - b.line);
}

export function parseEnvExample(content) {
  const names = [];
  for (const raw of content.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const match = line.match(/^(?:export\s+)?([A-Z_][A-Z0-9_]*)\s*=/);
    if (match && !names.includes(match[1])) names.push(match[1]);
  }
  return names.sort();
}

function dedupeUsages(usages) {
  const seen = new Set();
  return usages.filter((usage) => {
    const key = `${usage.name}:${usage.file}:${usage.line}:${usage.pattern}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function lineNumber(text, index) {
  return text.slice(0, index).split(/\r?\n/).length;
}

function parseList(value) {
  return String(value).split(',').map((x) => x.trim()).filter(Boolean);
}

export function formatText(result) {
  const { summary, missing, unused, usages } = result;
  const lines = [`Env Usage Audit: ${summary.used} used, ${summary.example} in example, ${summary.missing} missing, ${summary.unused} unused`];
  if (missing.length) {
    lines.push('', 'Missing from .env.example:');
    for (const name of missing) {
      const first = usages.find((u) => u.name === name);
      lines.push(`! ${name} used at ${first.file}:${first.line}`);
    }
  }
  if (unused.length) {
    lines.push('', 'In .env.example but not found in code:');
    for (const name of unused) lines.push(`~ ${name}`);
  }
  if (!missing.length && !unused.length) lines.push('✓ Env usage matches example file.');
  return lines.join('\n');
}

export function formatMarkdown(result) {
  const { summary, missing, unused, usages } = result;
  const lines = ['# Env Usage Audit', '', `**${summary.used}** used · **${summary.example}** in example · **${summary.missing}** missing · **${summary.unused}** unused`, ''];
  if (missing.length) {
    lines.push('## Missing from `.env.example`', '', '| Variable | First usage |', '|---|---|');
    for (const name of missing) {
      const first = usages.find((u) => u.name === name);
      lines.push(`| \`${name}\` | \`${first.file}:${first.line}\` |`);
    }
    lines.push('');
  }
  if (unused.length) {
    lines.push('## In `.env.example` but not found in code', '', ...unused.map((name) => `- \`${name}\``), '');
  }
  if (!missing.length && !unused.length) lines.push('Env usage matches example file.');
  return `${lines.join('\n').trim()}\n`;
}
