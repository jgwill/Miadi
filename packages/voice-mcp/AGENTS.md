# package `@miadi/voice-mcp`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The sentence this package exists to satisfy, William, 2026-08-04: *"What I want is actually
  to be capable to play the voice-audio created for episodes."*
- 0.4.0 (2026-08-12): `voice_create_episode` and `voice_episode_closing_status` mint via
  `mkepisode`, refuse the retired wheel, and report all five closing stages.
- Origin truth probe: added after a required field taught an agent to invent `wH:p2` in a
  session with no such workspace, and the card drew a Steer button that led nowhere
  (2026-08-05).
- Two wheels: `http://127.0.0.1:8040` (ilex, ssh tunnel) is the chronicle wheel;
  `https://mw.tail3b11eb.ts.net` is Gaia's ceremony wheel, offline since 2026-07-29, refused.
- The Miadi server is systemd `miadi-server` on gaia, port 3335.
- `MIADI_CHRONICLE_GIT_ROOT` is separate from the chronicle root because `git -C` on the
  chronicle root reports a clean tree for a chronicle it cannot see.

## Specifications (was `SPEC-LINKS.md`, shipped until 2026-09-25)

`@miadi/voice-mcp` implements a specified surface. Nothing in `src/` decides behaviour on its
own; every handler names the section that governs it in the error it throws. Refreshed
2026-08-13 (jgwill/Miadi#604): the voice-episode-binding spec landed in `6dc64e69` on
2026-08-04.

### Owned by this package

| Document | Holds |
|---|---|
| `rispecs/voice-mcp/SPEC.md` | Domain master: what the surface enables, and where each rule lives |
| `rispecs/voice-mcp/voice-mcp.spec.md` | The six tools, their contracts, the resolution seam, the closing gate |

### Consumed, not owned (cited, never copied)

| Document | Holds |
|---|---|
| `rispecs/episode-addressing/SPEC.md` | Domain master for episode identity |
| `rispecs/episode-addressing/episode-addressing.spec.md` | Address grammar `ep<NNN>[.<II>][/<segment>]`, iteration rule, number allocation, wheel-key contract |
| `rispecs/episode-addressing/episode-addressing.kin.md` | Why episodic memory is already an opus |
| `rispecs/voice-episode-binding/` | Playback path, enforcement decision table, discovery resolution order, the two-corpus resolution |

All six handlers are code (none throws `NotImplementedError`, `e295ffdd`), and since
2026-08-13 the binding is a top-level `episode_binding` on `VoiceMessage` stamped by
`produce()` (jgwill/Miadi#604). What each verdict still owes is the spec's own ladder (the
ranked resolvers in `produce()` and the enforcement modes), which belongs to its own issue.

| Cited as | Consumed by |
|---|---|
| `§ Playback path` | `voice_play_episode` |
| `§ Discovery resolution order` | `voice_resolve_episode`, and every tool that omits `episode` |
| `§ Enforcement decision table` | `voice_publish_to_episode` |
| `§ The two-corpus resolution` | `voice_list_episode_voices` |

### Also authoritative
- The `chronicle-episode` skill (formerly `chronicle-episode-closing`): the five closing stages
  and their proofs, the `MW_API_URL` law, receipt redemption. `voice_create_episode` and
  `voice_episode_closing_status` implement its gate as a tool contract.
- `packages/voice/src/`: `VoiceMessage`, persona identity, origin attestation, TTS production.
- `packages/voice-client/src/`: the `/api/voice/*` envelope, token tier, record-level episode
  reading.
- `rispecs/mcp-server/00-mcp-server-master.spec.md`: the prior MCP surface (`@miadi/mcp`), whose
  server pattern this package follows.

## Moved from the README

### Development

This is a **pnpm** workspace (`pnpm-workspace.yaml`, `packages/*`). Never run
`npm install` here.

```bash
pnpm --filter @miadi/voice-mcp build       # tsc → dist/
pnpm --filter @miadi/voice-mcp type-check
node dist/index.js                          # starts; every tool throws
```

Verified 2026-08-04, no installer run: `tsc --noEmit` exits 0, and emit produces
ESM with explicit `.js` specifiers that `node dist/index.js` resolves.
`@modelcontextprotocol/sdk` 1.30.0 and `zod` 4.4.3 are already present at the
workspace root and the declared ranges match them.

### Why `moduleResolution` is `bundler`

`@miadi/voice` publishes **raw TypeScript** — `main` and `types` are both
`./src/index.ts` — and is authored with extensionless relative imports under its
own `bundler` resolution. Under `NodeNext`, every one of its internal imports is
a hard error in any consumer, so a package that wants its types meets it where it
is. This package's own source writes explicit `.js` specifiers, which `bundler`
accepts and tsc passes through unchanged, so the emitted `dist` runs under Node
ESM. Copying `VoiceMessage` into this package to sidestep that would create a
second definition, which is the one outcome worth more than a tsconfig line.

### Known seams

- **No installer has been run.** `node_modules/@miadi/{voice,voice-client}` here
  are the two workspace links `pnpm install` would create, added by hand so the
  package is verifiable today. Everything else resolves from the workspace root.
  `@miadi/voice-client` must be **built** (`pnpm --filter @miadi/voice-client
  build`) before this package's `dist` can run — it is imported at runtime, not
  only for types.
- The ranked discovery order, the enforcement decision table and the two-corpus
  resolution are still owed by the `voice-episode-binding` spec; see
  `SPEC-LINKS.md` § *What the missing document blocks*. The four working tools
  answer from what they are given and refuse to guess past it — which is why
  those rules stay cited rather than invented.
- **The `episode` field needs the server that accepts it.** The binding is
  written by `app/api/voice/publish`; a Miadi server built before that route
  change ignores the field and produces an unbound record. Same host, same
  request, silently different result — check the running build before reading a
  missing binding as a client bug.

### Verified live 2026-08-04

Against the running `miadi-server` on 3335, `MIADI_API_TOKEN_WRITER` present:
`ep308` resolved to its folder by number; a nonexistent folder answered `null`
with the five most recent episodes as alternatives; a `cwd` inside an episode
folder resolved by path; an empty call answered `null` and named the spec that
owes the ranked order; publish produced audio and returned a streamable URL plus
its on-disk path; `voice_create_episode` refused and named its contract.

