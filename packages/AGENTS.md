# Packages Agent Contract

This folder contains independently publishable Miadi workspace packages. Each package must declare real public names, real sibling dependencies, and verification that proves the package can install and build inside this pnpm workspace.

## How to Work Here

Treat packages as shared contracts. Before changing a manifest, API export, README example, or package dependency, inspect the live sibling package manifests and consumers. Do not infer package names from prose, branch names, or masked placeholders.

## Live Workspace Package Index

| Package | Version | Purpose |
|---------|---------|---------|
| `@miadi/a2a-contracts` | 0.1.1 | TypeScript A2A v2 contract types |
| `@miadi/capture` | 0.1.0 | Capture core abstracted from gmtermux — take lifecycle, TLID rule, provenance sidecars, driver seam |
| `@miadi/capture-client` | 0.1.0 | Capture wire envelope (canonical + gmtermux pixel dialects), dep-free fetch client, register() |
| `@miadi/musical-composition-to-episode` | 0.1.4 | Migration weaver (transitional) — reads legacy gmtermux composition folders, weaves provenance into chronicle episodes |
| `@miadi/episodic-memory-schema` | 0.2.0 | Episodic memory schema, types, and observation adapters |
| `@miadi/foundations-wampum-narrative-engine` | 0.1.0 | Wampum Narrative Engine foundation content |
| `@miadi/hello-world` | 1.0.1 | npm publication pipeline validation package |
| `@miadi/hermes-conductor` | 0.1.1 | Hermes multi-agent board coordination kernel (TerminalEventContract substrate) |
| `@miadi/hooks-core` | 0.5.0 | Hook taxonomy, event envelopes, sessiondata writers, validators, permission-evidence + supervised-launch guards |
| `@miadi/hooks-gateway` | 0.1.0 | Gateway first slice: POST /events ingress, idempotency ledger, log worker, hooks-core httpSink |
| `@miadi/inquiry-weave` | 0.3.0 | Relate/sync IAIP inquiry artefacts, GitHub issues, chronicle episodes |
| `@miadi/musical-composition` | 0.1.0 | Studio artifact domain home (private) — domain vocabulary only; studio code awaits the human's successor decision |
| `@miadi/plan-insight` | 0.3.1 | Capability-injected plan interpretation, run/receipt contracts, validated Miette perspective-ready results |
| `@miadi/stcbots` | 1.0.0 | GitHub automation for STC workflow |
| `@miadi/tide` | 0.2.1 | Typed client for ironsilk tide runtime (incl. herdr transport) |
| `@miadi/tide-contract` | 0.2.1 | Schema-first Tide API contract |
| `miadi` (js) | 2.0.3 | Umbrella composition manifest for the @miadi substrate |
| `passages` (js) | 0.1.4 | Narrative formulation + `mkepisode` vessel creation (born-registered) |

Refresh this index from the manifests, not memory:

```bash
for f in ../packages/*/package.json; do node -e "const p=require(process.argv[1]); console.log(p.name, p.version)" "$f"; done | sort
```

## Dependency Rules

- Use the exact `name` from the sibling `package.json`; masked scopes such as `@******/...` are never acceptable in manifests, source, tests, or docs.
- For dependencies on packages in this workspace, prefer `workspace:*` unless the issue explicitly requires a published-version compatibility check.
- If a package imports from a sibling package, its `package.json` must declare that dependency.
- Every package manifest change must update `pnpm-lock.yaml` with pnpm and must be followed by install/build/test verification or a recorded blocker.
- README install snippets and TypeScript import examples must match the actual package names.

## Package Verification Minimum

From the repository root after package manifest changes:

```bash
pnpm install --lockfile-only
pnpm --filter <package-name> build
pnpm --filter <package-name> test
```

If the package only exposes npm scripts from its own folder, run those scripts there too. Do not mark a package PR ready while install fails because of fictional package names or stale lockfile state.

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Adding `@******/hooks-core` or another masked scope | Inspect `../hooks-core/package.json` and use `@miadi/hooks-core` |
| Editing a package manifest without touching `pnpm-lock.yaml` | Run pnpm lockfile update and commit the lockfile |
| Updating docs but not import paths/tests | Search the package for old names before committing |
| Assuming a sibling package exists | List `../*/package.json` from the package directory first |
