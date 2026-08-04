# Packages

Independently publishable workspace packages — TypeScript/JavaScript (npm) and Python. Each has its own `package.json` or `pyproject.toml`, versioning, and public API surface.

## How to Work Here

Packages are shared contracts, not app utilities. Breaking a type or export here breaks every consumer. Treat changes to `src/index.ts` exports as API changes — think twice before removing or renaming. When in doubt, add rather than modify.

## Package Index

| Package | Type | Purpose |
|---------|------|---------|
| `hooks-core` | npm | Git command validator + agent event taxonomy |
| `tide` | npm | TypeScript client for ironsilk/tide runtime |
| `tide-contract` | npm | Schema-first contract for the Tide cockpit boundary |
| `a2a-contracts` | npm | TypeScript types for A2A v2 (16 interfaces, HAWK-based) |
| `episodic-memory-schema` | npm | Episodic memory schema + types |
| `inquiry-weave` | npm | Relate/sync IAIP inquiry artefacts ↔ GitHub issues ↔ chronicle episodes |
| `passages` | npm | Narrative formulations + mkepisode chronicle episode vessels |
| `composition` | npm | Read gmtermux composition folders, weave them into chronicle episodes |
| `ava8` | npm | Umbrella re-export of the Ava8 packages, `ava8` CLI, standalone symphony server |
| `ava8-core` | npm | Headless ABC text model, notes↔MIDI, instruments, tempo, swappable glyph cosmology |
| `ava8-abcjs` | npm | abcjs binding — score rendering and soundfont playback, no React |
| `ava8-react` | npm | React components and hooks over ava8-core/ava8-abcjs, no radix, no tailwind |
| `stcbots` | npm | GitHub automation for STC workflow (@stcgoal etc.) |
| `voice` | npm | Voice capability — Edge-TTS producer, persona/voice map, KV ledger, channel adapter |
| `voice-client` | npm | HTTP access to `/api/voice/*` — wire envelope, writer/reader token tier, episode binding |
| `voice-mcp` | npm | MCP server: play, find, publish and mint episode-bound voice from an agent's tool loop |
| `miadi` | Python | Python package (see `pyproject.toml`) |

## Key Decisions

- `hello-world` and `miette-echo` are scaffolds — not production packages
- `ncp-story-studio` is spec-only for now (only `AGENTS.md`)
- Each package builds independently — do not reach across package boundaries without proper imports
- `ava8-react` is the first package here to ship React components — `react`/`react-dom` are peerDependencies there and it sits behind the `@miadi/ava8` `./react` subpath, so node-only consumers install no React
- Package dependencies must be grounded in sibling `package.json` files. Inspect `../*/package.json` before adding dependencies, use real `@miadi/*` names, prefer `workspace:*` for local packages, and update `pnpm-lock.yaml` with verification.

## Pitfalls

| Mistake | Fix |
|---------|-----|
| App-specific logic in a package | Move to `app/` or `lib/` |
| Mutating public exports without checking consumers | `grep` for all usages first |
| Masked package scopes like `@******/hooks-core` | Read the sibling manifest and use `@miadi/hooks-core` |
