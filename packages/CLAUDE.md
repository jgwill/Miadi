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
| `chronicle-tui` | npm | `miadi-chronicle`: browse, filter, search, read and open chronicle episodes from a terminal (Ink host of inquiry-weave + episode-vessel) |
| `passages` | npm | Narrative formulations + mkepisode chronicle episode vessels |
| `composition` | npm | Read gmtermux composition folders, weave them into chronicle episodes |
| `ava8` | npm | Umbrella re-export of the Ava8 packages, `ava8` CLI, standalone symphony server |
| `ava8-core` | npm | Headless ABC text model, notes↔MIDI, instruments, tempo, swappable glyph cosmology |
| `ava8-abcjs` | npm | abcjs binding — score rendering and soundfont playback, no React |
| `ava8-react` | npm | React components and hooks over ava8-core/ava8-abcjs, no radix, no tailwind |
| `ncp-story-studio` | npm | Narrative Context Protocol: types + validator, dialect reader, story-lattice graph, story-project stores (JSON/Neon), agent link protocol, terminology |
| `stcbots` | npm | GitHub automation for STC workflow (@stcgoal etc.) |
| `voice` | npm | Voice capability — Edge-TTS producer, persona/voice map, KV ledger, channel adapter |
| `voice-client` | npm | HTTP access to `/api/voice/*` — wire envelope, writer/reader token tier, episode binding |
| `voice-mcp` | npm | MCP server: play, find, publish and mint episode-bound voice from an agent's tool loop |
| `recording` | npm | Capture core abstracted from gmtermux — take lifecycle over a pluggable driver, one TLID rule, provenance sidecars |
| `recording-client` | npm | HTTP access to a recording service — canonical `/api/recordings` envelope + gmtermux pixel dialect, dep-free fetch client |
| `episode-vessel` | npm | The file law of an episode folder — contained bounded listing, revision-guarded atomic text write, ceremony notes and ceremony file attachments, role→capability map. No HTTP, no React |
| `episode-ui` | npm | The episode files workspace (list, markdown preview, CodeMirror editor, full screen, conflict-aware save), framework-free with a React wrapper and a no-bundler browser build, so Miadi and gmtermux mount one implementation. Plus React ceremony notes, attachments and shelf. Holds no URL or token |
| `reference-ui` | npm | Render Miadi references (`miadi-chronicle:`, `miadi-foundation:`, `miadi-ceremony:`, `miadi-circle:`) as chips and cards in any host — views and an HTML renderer with no framework, React on `./react`, a resolver client for a front's `/api/chronicle/resolve`. Holds no URL or token |
| `annotate-core` | npm | Annotate a document by block or by exact words, signed, and hand the review on — framework-free: vocabulary, state model, `resolveQuote`, `resolveAuthor`, HTML renderer, a vanilla DOM mount with the iOS-safe selection capture, an HTTP transport over host-named routes. Holds no URL or token |
| `annotate-ui` | npm | The React host of `annotate-core` — one `<Annotator>` with a handle (`load`, `refreshMarks`, `notify`, `state`) and a footer slot; a parity test holds its markup to core's HTML renderer. Holds no URL or token |
| `wampum-narrative-engine` | npm | The belt as a narrative model — authored `W`/`P` notation, anchors at `(row, col)` holding several co-valid readings, a renewable `CommitmentLog`, an open perspective registry. Zero dependencies, imports no other narrative schema |
| `ncp-wampum-bridge` | npm | The crossing between the two narrative engines — `projectNarrative`, `readBelt`, `CrossingReport`, and `beltLayout`. The only package that knows both; both are peer deps |
| `miadi` | Python | Python package (see `pyproject.toml`) |

## Key Decisions

- `hello-world` and `miette-echo` are scaffolds — not production packages
- `ncp-story-studio` carries the NCP layer for `app/ncp` — subpath exports (`/schema`, `/graph`, `/graph/react`, `/store`, `/store/json`, `/store/neon`, `/agents`, `/terminology`, `/fixtures`) so a server route and a browser bundle each take only what they use. Its enums, canonical `required` lists and term maps are **generated** from the protocol repo by `npm run sync`; never hand-edit `src/schema/generated*.ts` or `src/terminology/generated.ts`
- **Two narrative engines, and the boundary between them is structural.** `ncp-story-studio` carries the NCP/Dramatica model; `wampum-narrative-engine` carries the belt model. They are **peers**, not a model and its view. `wampum-narrative-engine` has no dependencies and must never import a story schema — the moment it knows what a `Storyform` is, the belt has been absorbed and the distinction is gone. Everything that knows both lives in `ncp-wampum-bridge`, which takes both as *peer* dependencies so no consumer holds two copies of a model. The edge is one-directional: `ncp-story-studio ← ncp-wampum-bridge → wampum-narrative-engine`, and neither engine imports the bridge. A belt's `notation` is **authored, never derived** — no code in any of the three may infer a weave from a story, and `projectNarrative` reports `authoring_required` rather than inventing one
- A package's `README.md` ships to npm and `jgwill/Miadi` is private: the README opens with the package's place in the Miadi stack, then covers behaviour and configuration only. Issue, episode, grounding, host-path and cross-repo pointers go in the package's `AGENTS.md` under `## Relations` (jgwill/Miadi#685)
- Each package builds independently — do not reach across package boundaries without proper imports
- `ava8-react` is the first package here to ship React components — `react`/`react-dom` are peerDependencies there and it sits behind the `@miadi/ava8` `./react` subpath, so node-only consumers install no React
- Package dependencies must be grounded in sibling `package.json` files. Inspect `../*/package.json` before adding dependencies, use real `@miadi/*` names, prefer `workspace:*` for local packages, and update `pnpm-lock.yaml` with verification.

## Publishing — `pnpm publish`, never `npm publish`

Any package here that keeps `workspace:*` ranges (grep them: `grep -l '"workspace:' packages/*/package.json`)
**must** be published with pnpm, from the package directory:

```bash
cd packages/<pkg>
pnpm publish --access public --no-git-checks
node ../../scripts/ops/verify-published-deps.mjs   # registry says clean?
```

pnpm rewrites `workspace:*` into the sibling's real version at pack time. `npm publish`
ships the literal string, and every consumer then dies at install:

```
npm error code EUNSUPPORTEDPROTOCOL
npm error Unsupported URL Type "workspace:": workspace:*
```

Two guards now exist so this cannot be shipped again by hand:

- `scripts/ops/guard-workspace-publish.mjs` — wired as the first clause of `prepublishOnly`
  in every workspace-protocol package. It aborts `npm publish` and passes under pnpm.
- `scripts/ops/verify-published-deps.mjs` — audits what is *already* on the registry
  (workspace ranges + pinned versions that do not exist). Run it after every publish round.

**Before a sibling is rewritten, it must exist on the registry at that version.** pnpm writes
the *local* version number: publishing `@miadi/voice-mcp` while `@miadi/voice` is locally
0.3.2 but only 0.3.1 is published produces a tarball pointing at a version nobody can install.
Publish leaf-first, and let `verify-published-deps.mjs` confirm it.

*(Earned 2026-08-14 — `@miadi/voice-mcp@0.3.3` shipped `workspace:*`, breaking
`npm i -g passages @miadi/voice-mcp @miadi/inquiry-weave @miadi/plan-insight` for everyone.
0.3.3 is deprecated on npm; 0.4.0 is the clean release. Ref jgwill/Miadi#467.)*

### Ranges rot silently — check for drift, not just breakage

`verify-published-deps.mjs` also reports **drift**: a published range that can never reach the
newest published version of a first-party sibling. Nothing errors; consumers just quietly get
years-old halves. `miadi@2.0.3` shipped `@miadi/inquiry-weave@^0.2.0` and `passages@^0.1.3`
while 0.6.9 and 0.2.2 were live — `npm i -g miadi` installed a stack nobody had run together
since. Fixed in 2.0.4. Run the audit after any publish round, and treat a ⚠ line as work:

```bash
node scripts/ops/verify-published-deps.mjs           # ⚠ drift is reported, exit 0
node scripts/ops/verify-published-deps.mjs --strict  # drift fails the run too
```

`packages/miadi/js` is a **meta-package** — no code, only the family it pulls in. Its ranges
are the version of the stack a user actually receives, so they track what is *published*, not
what is local (`@miadi/hermes-conductor` is locally 0.2.0 but published 0.1.2 — the umbrella
must say `^0.1.2`).

**When a global install fails right after a publish**, first suspect npm's cached packument —
`npm i <pkgs> --prefer-online` re-resolves against the registry. A stale packument reproduces
the *old* error for minutes after the fix is live.

## The chronicle→book edge — who owns which half

An episode becomes an interactive book (a Twine story on the shelf). Four owners already
exist for that edge. **No new package is created for it** — if you are reaching for an
eighth package here, the half you want is below (jgwill/Miadi#592, jgwill/miadi-passages#13).

| Owner | Owns | Named by |
|---|---|---|
| `@miadi/episodic-memory-schema` | **The declaration.** The shapes the edge is made of: `StoryManifestEntry`, `StoryLibraryManifest`, `observeStoryLibrary`, `indexStoriesByEpisode`, `linkStoryForms`, and `EpisodeManifestEntry.stories`. Filesystem-free — it observes a snapshot it is handed and shapes it. | `src/story-library-manifest.ts`, `src/chronicle-manifest.ts` |
| `@miadi/inquiry-weave` | **The enumeration and the relation.** `buildStoryLibraryCatalog` walks `MIADI_STORIES_ROOT` into that manifest; `buildChronicleCatalog` walks the chronicle root; `inquiry-weave stories` / `catalog` make both answerable from a terminal. **It never authors a story.** | `src/story-library.ts`, `src/catalog.ts`, `src/cli.ts` |
| `packages/passages` | **The derivation.** Turning a vessel into a book — `mkepisode` (birth) and the episode→passages projection. It is a **read-only projection of the chronicle**: it reads a vessel and emits story source, and never writes back into `miadi-chronicle`. It does not own the read-model of the result. | `rispecs/episode-to-book.spec.md` |
| `app/chronicle` | **Rendering and serving.** It consumes the manifest and **scrapes nothing** — no episode folder is walked by the web layer. | `app/chronicle/lib/getManifest.ts` |

The dependency edge stays one-directional: `schema ← inquiry-weave ← composition`. The
schema package never imports an enumerator; the enumerator never imports the app.

## Pitfalls

| Mistake | Fix |
|---------|-----|
| App-specific logic in a package | Move to `app/` or `lib/` |
| Opening a new package for the chronicle→book edge | Four owners already exist — see the table above; pick the half, not a new package |
| Re-implementing episode-folder containment or a vessel text write | `@miadi/episode-vessel` owns it. Three copies survive (`app/chronicle/lib/episodeRoom.ts`, `storyShelf.ts`, `episode-capture/src/paths.ts`) and are to be retired onto it, not joined |
| A package walking the filesystem *and* shaping the read-model | Schema shapes what it is handed; `inquiry-weave` does the walking |
| Mutating public exports without checking consumers | `grep` for all usages first |
| Masked package scopes like `@******/hooks-core` | Read the sibling manifest and use `@miadi/hooks-core` |
