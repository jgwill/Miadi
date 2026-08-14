---
name: miadi-package-truth
description: Package dependency truth rules for the Miadi workspace. Load BEFORE adding, editing, or reviewing any packages/*/package.json dependency, choosing between workspace:* and a published version, or citing an @miadi/* package name or version. Triggers on "package.json", "add a dependency", "@miadi/", "pnpm workspace", "workspace:*", "pnpm-lock.yaml".
---

# Miadi package dependency truth

Extracted whole from `CLAUDE.md` (*Package dependency truth*) and `AGENTS.md`
(*Packages to Consume*) on 2026-08-03. Anchor: `jgwill/Miadi#467` — package
dependency truth rules after PR #465's placeholder dependency.

## Inspect the sibling manifests first

Before adding, editing, or reviewing a `packages/*/package.json` dependency,
inspect the sibling manifests directly from that package's `../` directory and
use the real `@miadi/*` name:

```bash
for f in ../*/package.json; do node -e "const p=require(process.argv[1]); console.log(p.name, p.version)" "$f"; done
```

For example, `packages/hooks-core/package.json` declares `@miadi/hooks-core`
(0.4.0 when this rule was written — the manifest, not this file, is the version
authority); a package depending on hooks-core must not invent or leave masked
names such as `@******/hooks-core` anywhere in manifests, source, tests,
examples, or README files. Use the real package name and scope from the sibling
manifest.

## workspace:* and the lockfile

For local workspace packages, prefer `workspace:*` unless the issue explicitly
requires testing a published version. Any package manifest change must update
`pnpm-lock.yaml` and include install, build, and test verification of the
affected package — or record the exact blocker before asking for review.

## First-party packages to consume

Consume from this checkout's `packages/*` workspace via pnpm workspace
resolution. The first-party surface (versions deliberately not pinned here —
they rot; read the manifests):

- `@miadi/episodic-memory-schema` — episodic memory types & JSON Schema for narrative state
- `@miadi/a2a-contracts` — HAWK-inspired A2A v2 contract types
- `@miadi/tide` — typed client for ironsilk tide runtime
- `@miadi/tide-contract` — schema-first Tide API contract
- `@miadi/hooks-core` — hook taxonomy, event envelope, validators

(A pinned version table previously lived in `AGENTS.md` and had already gone
stale by 2026-08-03; it was retired in favor of reading manifests directly.)
