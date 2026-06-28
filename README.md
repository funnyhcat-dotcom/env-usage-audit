# env-usage-audit

[![CI](https://github.com/funnyhcat-dotcom/env-usage-audit/actions/workflows/ci.yml/badge.svg)](https://github.com/funnyhcat-dotcom/env-usage-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

Find environment variables used in code but missing from `.env.example`.

## Why

`.env.example` files drift. Code starts using `JWT_SECRET`, `DATABASE_URL`, or `QUEUE_URL`, but the example file is forgotten. New contributors and deployments fail later.

`env-usage-audit` scans code usage and compares it with your example env file.

## Try it

```bash
npx env-usage-audit
```

Alias after install:

```bash
envaudit .
```

## What it detects

- `process.env.PORT`
- `process.env['DATABASE_URL']`
- `import.meta.env.PUBLIC_APP_URL`
- `os.getenv("QUEUE_URL")`
- `os.environ["AWS_REGION"]`
- `getenv("APP_KEY")`
- `$_ENV["APP_KEY"]`
- `os.Getenv("APP_KEY")`
- `ENV["APP_KEY"]`

## Usage

```bash
# scan current project and compare with .env.example
npx env-usage-audit

# custom env example file
npx env-usage-audit . --env .env.sample

# fail CI if code uses vars missing from .env.example
npx env-usage-audit --fail-on missing

# markdown report
npx env-usage-audit --format markdown > ENV_AUDIT.md
```

## Example output

```text
Env Usage Audit: 6 used, 4 in example, 3 missing, 1 unused

Missing from .env.example:
! JWT_SECRET used at src/app.js:3
! QUEUE_URL used at src/worker.py:3

In .env.example but not found in code:
~ UNUSED_FLAG
```

## Options

| Option | Description |
|---|---|
| `--env <file>` | Env example file. Default: `.env.example` |
| `--format text\|json\|markdown` | Output format |
| `--fail-on none\|missing\|any` | CI fail mode |
| `--include <exts>` | Comma-separated file extensions |
| `--ignore <names>` | Comma-separated env var names to ignore |

## Works well with

- [`env-example-sync`](https://github.com/funnyhcat-dotcom/env-example-sync) to generate `.env.example`
- CI checks before pull requests merge
- Open source projects that want smoother setup docs

## Limitations

This is a pragmatic static scanner. It does not execute code and cannot detect dynamically constructed variable names like `process.env[prefix + name]`.

## License

MIT
