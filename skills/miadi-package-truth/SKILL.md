---
name: miadi-package-truth
description: Dependency rules for packages in this pnpm workspace. Load BEFORE adding, editing, or reviewing any packages/*/package.json dependency, choosing a version specifier for a sibling package, or citing an @miadi/* package name or version. Triggers on "package.json", "add a dependency", "@miadi/", "pnpm workspace", "workspace:*", "workspace:^", "pnpm-lock.yaml".
---

# Package dependency truth

The manifests are the only source for package names and versions. Read them.
Never cite a name or version from memory, docs, or this file.

## Names and versions

From the repo root:

```bash
for f in packages/*/package.json; do node -p "const p=require('./$f'); p.name+' '+p.version"; done
```

Use the exact `name` from the sibling manifest. Never invent or mask a scope.

## Specifier for a sibling package

| specifier | installs from | published as |
|---|---|---|
| `workspace:^` | the local folder | `^x.y.z` |
| `workspace:*` | the local folder | `x.y.z` (exact) |
| `^x.y.z` (plain range) | the npm registry | as written |

Use a `workspace:` specifier when the dependent package must see local,
unpublished changes. With a plain range, edits to the sibling reach the
dependent only after the sibling is published (pnpm's default
`link-workspace-packages: false`).

To check what a package actually gets, read `pnpm-lock.yaml`:
`version: link:../<pkg>` is local, a bare version is from npm.

## After any manifest change

```bash
pnpm install
pnpm --filter <name> build
pnpm --filter <name> test
```

Commit the manifest and `pnpm-lock.yaml` together. If a step fails, record the
exact blocker before asking for review.

## Publishing

Publish with `pnpm publish`, never `npm publish`. Only pnpm rewrites
`workspace:` specifiers. Publish a sibling before the packages that depend on
it. Guards and details: `packages/AGENTS.md` → *Publishing*.

Ref: jgwill/Miadi#467
