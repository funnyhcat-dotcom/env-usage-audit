#!/usr/bin/env node
import { auditEnvUsage, formatText, formatMarkdown } from '../src/index.js';

const HELP = `env-usage-audit

Find env vars used in code but missing from .env.example.

Usage:
  env-usage-audit [path] [options]
  envaudit [path] [options]

Options:
  --env <file>                 Env example file (default: .env.example)
  --format <text|json|markdown> Output format (default: text)
  --fail-on <none|missing|any> Exit non-zero for missing vars or any drift (default: none)
  --include <exts>             Comma-separated extensions (default: js,jsx,ts,tsx,mjs,cjs,py,php,go,rb)
  --ignore <names>             Comma-separated env var names to ignore
  -h, --help                   Show help

Examples:
  envaudit
  envaudit . --env .env.example --fail-on missing
  envaudit . --format markdown > ENV_AUDIT.md
`;

function parseArgs(argv) {
  const opts = { path: '.', env: '.env.example', format: 'text', failOn: 'none', include: 'js,jsx,ts,tsx,mjs,cjs,py,php,go,rb', ignore: '' };
  let pathSet = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      i += 1;
      if (i >= argv.length) throw new Error(`${arg} requires a value`);
      return argv[i];
    };
    if (arg === '-h' || arg === '--help') return { help: true };
    if (arg === '--env') opts.env = next();
    else if (arg === '--format') opts.format = next();
    else if (arg === '--fail-on') opts.failOn = next();
    else if (arg === '--include') opts.include = next();
    else if (arg === '--ignore') opts.ignore = next();
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else if (!pathSet) { opts.path = arg; pathSet = true; }
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  if (!['text', 'json', 'markdown'].includes(opts.format)) throw new Error('--format must be text, json, or markdown');
  if (!['none', 'missing', 'any'].includes(opts.failOn)) throw new Error('--fail-on must be none, missing, or any');
  return opts;
}

try {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  const result = auditEnvUsage(opts.path, opts);
  if (opts.format === 'json') console.log(JSON.stringify(result, null, 2));
  else if (opts.format === 'markdown') console.log(formatMarkdown(result));
  else console.log(formatText(result));

  if (opts.failOn === 'missing' && result.summary.missing > 0) process.exit(1);
  if (opts.failOn === 'any' && (result.summary.missing > 0 || result.summary.unused > 0)) process.exit(1);
} catch (error) {
  console.error(`env-usage-audit: ${error.message}`);
  process.exit(2);
}
