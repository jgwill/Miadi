# Packages Agent Contract

This folder contains independently publishable Miadi workspace packages, TypeScript/JavaScript
(npm) and Python. Each has its own `package.json` or `pyproject.toml`, versioning, and public API
surface. Each package must declare real public names, real sibling dependencies, and
verification that proves the package can install and build inside this pnpm workspace.

## How to Work Here

Packages are shared contracts, not app utilities. Breaking a type or export here breaks every
consumer. Treat changes to `src/index.ts` exports as API changes: think twice before removing or
renaming, and when in doubt, add rather than modify. Before changing a manifest, API export,
README example, or package dependency, inspect the live sibling package manifests and consumers.
Do not infer package names from prose, branch names, or masked placeholders.

## Package Index

Generated from each manifest: `name` and the first sentence of `description`. Versions are not
listed, read them from the manifest. Folders with no `package.json` at their root or in `js/`
(`agent-pi`, `community`, `feedback`, `honcho`, `output`, `qlcli`, `review-service`, `teams`,
`_tlid`, `workbench`) are not in the table.

| Package | Purpose |
|---|---|
| `@miadi/a2a-contracts` | TypeScript contract types for the 16 standardized interfaces of Miadi-A2A v2, modeled on the HAWK hierarchical agent workflow framework (Cheng et al. |
| `@miadi/annotate-core` | Annotate a document by block or by exact words, signed, and hand the review on, without a framework: the vocabulary, the annotator's behaviour as plain functions, quote and author resolution, an HTML-string renderer, a vanilla DOM mount with the iOS-safe selection capture, and an HTTP transport over host-supplied URLs. |
| `@miadi/annotate-ui` | The React host of @miadi/annotate-core: mark a document by block or by exact words, signed, see everyone's marks, and hand the review on. |
| `@miadi/attention-core` | Chronicle ATTENTION without a framework: the item vocabulary, the panel's behaviour as plain functions, its visual specification, an HTML-string renderer for servers, and a vanilla DOM mount. |
| `@miadi/attention-ui` | The React host of @miadi/attention-core for reviewing and answering Chronicle ATTENTION items. |
| `@miadi/capture` | The capture core abstracted from gmtermux — a take lifecycle state machine over a pluggable capture driver, one TLID naming rule, provenance that survives a restart, and streamed sha256 for the bytes themselves. |
| `@miadi/capture-client` | HTTP access to a capture service — the canonical /api/recordings envelope plus the pixel dialect gmtermux serves today, a dependency-free fetch client that normalizes both, and register() for POSTing capture records. |
| `@miadi/capture-service` | The capture deployable — @miadi/capture's Recorder and TakeStore behind HTTP: start/pause/resume/stop, ranged playback, Groq transcription sidecars, and one registration POST per take to the chronicle registry. |
| `@miadi/capture-ui` | Reusable recording UI for the capture domain — a lifecycle hook and headless, minimally-styled React components (record button, recorder panel, take list, inbox, assign-to-episode picker) over @miadi/capture-client. |
| `@miadi/chronicle-tui` | Browse the Miadi Chronicle from a terminal and take part in its talking circles: list and filter every episode, search their text, read a vessel's files with their references as chips, open the room, the wheel or the vessel as clickable links or a QR code, answer attention, relate episodes, attach inquiries, open what an episode holds, open an episode's companion seat, open tmux sessions on the right of the chronicle with what their agents did, mark an agent's reply and deliver the marks, and speak, witness, keep the diary and close a ceremony as yourself. |
| `@miadi/connector` | The Miadi connector: one remote MCP service through which a person signed in with their Miadi person token, from ChatGPT or any MCP client, reads sessions, reviews, registered screenwalks, episodes and circles and records observations, inquiries, handoffs and proposals with their name on each record. |
| `@miadi/episode-capture` | The association ceremony for a capture: bind a take to a chronicle episode as a durable bundle. |
| `@miadi/episode-ui` | Re-exports `@medicine-wheel/episode-ui` (jgwill/medicine-wheel `src/episode-ui`): the files workspace — browse, read, preview markdown, edit in CodeMirror with a full-screen mode and a conflict that never loses the draft — framework-free so a plain page and a React app mount the same one. Change it in jgwill/medicine-wheel. |
| `@miadi/episode-vessel` | Re-exports `@medicine-wheel/episode-vessel` (jgwill/medicine-wheel `src/episode-vessel`): the file law of a chronicle episode folder — bounded contained listing, text read and revision-guarded atomic write, ceremony notes and ceremony file attachments. Change it in jgwill/medicine-wheel. |
| `@miadi/episodic-memory-schema` | TypeScript types and JSON Schema for episodic memory — the durable session-to-session memory layer in the Miadi orchestration kit. |
| `@miadi/foundations` | Access every Miadi foundation packet (academic grounding for design/engineering decisions) plus the deep-research-foundations method that produces them. |
| `@miadi/foundations-wampum-narrative-engine` | A travelling beacon for the Wampum Narrative Engine academic foundation. |
| `@miadi/github-actions` | One typed, dependency-free way to act on GitHub from Miadi services: issues, comments, reactions, milestones and sub-issues over the REST API, with pagination and honest errors. |
| `@miadi/hello-world` |  |
| `@miadi/hermes-conductor` | Lightweight multi-agent coordinator for Hermes-agent: board state, role nodes (Conductor / Builder / Reviewer / Scout), A2A contract-driven task routing, and multiplexer-friendly terminal event streams. |
| `@miadi/hooks-artifact-composer` | Subscribe to canonical hook events and compose living artifacts from them — pages that update because something happened, carrying the provenance of every event they were composed from. |
| `@miadi/hooks-core` | Core hook taxonomy, event envelope, payload/sessiondata runtime, validators and per-agent adapters for Miadi multi-agent hook suites. |
| `@miadi/hooks-gateway` | Optional event gateway boundary for Miadi hook events: HTTP ingress for hooks-core envelopes, idempotency ledger, stream publishing, and worker dispatch. |
| `@miadi/hooks-interpreter` | Interpreter/Observer role over Miadi hook streams: reads another agent's raw sessiondata JSONL, normalizes it into canonical events, projects the session, and emits RISE aspects plus a ceremony entry. |
| `@miadi/inquiry-weave` | Relate and sync IAIP inquiry artefacts, their GitHub issues, and miadi-chronicle episodes. |
| `@miadi/jeremyai` | The melodic resonator layer — publish a melody from ABC and keep its catalog, lineage and consent, and drive the audio toolchain Miadi does not carry: MIDI→audio through fluidsynth, encoding through ffmpeg, engraving through abcm2ps. |
| `@miadi/media-generation` | The media generation layer of the Miadi Factory: a prompt version, a generation job and its provider-neutral states, completion by webhook, polling or the response itself, the result kept as a generated take, a manual job for a clip made by hand, references that never name the provider, and the provider contract an app consumes without knowing which provider is behind it. |
| `@miadi/media-generation-elevenlabs` | ElevenLabs as a Miadi media generation provider: video and image through its Image & Video API (other vendors' models, completion by webhook or polling) and music through its Music API (the audio in the response), read with MIADI_ELEVENLABS_API_KEY, with webhooks verified by MIADI_ELEVENLABS_WEBHOOK_SECRET, answering the @miadi/media-generation provider contract. |
| `miadi` | A software factory for producing relational movies |
| `@miadi/miette-echo` | Capture and persist Miette glyph echoes from agent output. |
| `@miadi/movement-conductor` | Movement conducted into musical expression — one source, many listeners. |
| `@miadi/musical-composition` | The studio artifact domain, founded — musical composition (key, capo, tempo, sections, chords, MIDI takes authored by acts like Songbird). |
| `@miadi/musical-composition-to-episode` | Legacy gmtermux musical compositions and chronicle episodes, related in both directions. |
| `@miadi/ncp-story-studio` | Narrative Context Protocol story studio as consumable modules: canonical NCP types and a zero-dependency validator, a headless story-lattice layout with a React renderer, story-project storage providers (JSON files and Neon Postgres), the agent link protocol, and the terminology and example data behind the teaching surface. |
| `@miadi/ncp-wampum-bridge` | The crossing between the NCP story model and the Wampum belt model: project a narrative onto a belt, read a belt back, and get a crossing report naming everything that did not carry across. |
| `@miadi/node-service-kit` | Runtime primitives for small Node services on phones and servers: atomic JSON with three-state reads, host identity and self-signed certs, display formatting, and tailnet peer calls. |
| `@miadi/orpheus` | Miadi's music packages in one install — umbrella re-export of the ABC core, abcjs binding, React layer, atelier law and measurement, plus the orpheus CLI (render, tunebook, frames, midi, symphony, measure, verify, acted, serve) and a standalone symphony server. |
| `@miadi/orpheus-abcjs` | The abcjs binding of Miadi's music packages: one score renderer with a pluggable loader (module/global/cdn/inject), multi-tune tunebook rendering, standalone SVG export, synth playback with a playback cursor, master volume and a leak-free lifecycle, ABC->MIDI bytes, and iOS audio unlock. |
| `@miadi/orpheus-atelier` | The atelier's law, as data an agent cannot quietly ignore: a register plan whose void band is proven in a rendered score, spectral verdicts against thresholds that belong to a person, the provenance block without which a generator is not finished, an append-only consent ledger with a single reader, and the two rules of an acted voice: a tag is consumed or refused, and no cloned voice without its person's consent. |
| `@miadi/orpheus-core` | Headless ABC-notation music core absorbed from jgwill/Ava8: ABC text model, ABC->notes transcription, notes<->MIDI, instruments, tempo, a swappable glyph cosmology and symphony composition. |
| `@miadi/orpheus-keyboard` | A keyboard a person plays in a page, plugged in by cable or drawn on the screen: they hear it, keep a take, and the page receives it as a MIDI file. |
| `@miadi/orpheus-measure` | Read a rendered artefact and hold it to a claim. |
| `@miadi/orpheus-react` | React components and hooks for ABC notation: engraving, playback, a playback cursor on the visible score, transport and volume, and SVG/print export — headless, unstyled, ESM only, over @miadi/orpheus-core and @miadi/orpheus-abcjs. |
| `@miadi/osc` | Open Sound Control 1.0 over UDP, both directions — strict encoding, total decoding (a malformed packet keeps its metadata and names its parse error), and sender/listener that never confuse a destination port with an observed source port. |
| `passages` | Miadi Passages - Narrative Formulations for the Miadi Chronicle |
| `@miadi/plan-insight` | An agent's plan and the perspective written about it: carriage to the medicine wheel, and since 0.4.0 the entries `./reading`, `./answer` and `./rooms`, over which a person answers a plan from a page. |
| `@miadi/plan-ui` | The page where a person meets a plan an agent proposes: the plan beside Miette's reading, each change to take or leave out, the answer shown before it is sent, what Miette can be asked to do, and the talk with her. |
| `@miadi/receptions` | Prepared receptions for Miadi events: a record names the event it expects and what was prepared for it, and a subscriber of the event gateway records or offers when that event arrives. |
| `@miadi/reference-ui` | Render Miadi references — miadi-chronicle:<episode>, miadi-foundation:<slug>, miadi-ceremony:<id>, miadi-circle:<id> — as chips and cards in any host. |
| `@miadi/rispecs-builder` | Compile a repository's RISE specifications into deterministic Markdown context for humans and agents. |
| `@miadi/squares-ui` | Move through an episode's record non-linearly: squares side by side, one per thread or per session, that open onto their beats in date order, lights that brighten every square a thread, a state, a day or a citation touches, the parallel perspectives on one beat, and someone's proposed grouping of the beats for the author to accept or rearrange. |
| `@miadi/stcbots` | Experimental stub: the four GitHub handles (@stcgoal, @stcissue, @stcmastery, @stckin) for contributing to a structural tension chart, as a shared vocabulary. |
| `@miadi/story-format` | The story document of the Story Architect studio as one shared contract: its zod schema at version 3 with a required telling and optional links, the upgrade of versions 1 and 2 on read, its Markdown, and the converter from an NCP Studio project with a report of what was carried and what stays. |
| `@miadi/termux-motion` | An Android phone in Termux takes the stage as the movement sender — the succession of the deprecated iOS MotionSender. |
| `@miadi/tide` | Typed client boundary for the ironsilk `tide` runtime. |
| `@miadi/tide-contract` | Schema-first Tide API contract shared by Miadi and the IronSilk tide runtime. |
| `@miadi/transcription` | Read a capture's transcriptions by form and intent: label-grammar parsing, prose segmentation, and the semantic-correction advisory that warns and never rewrites. |
| `@miadi/voice` | Miadi voice layer — Edge-TTS producer, persona/voice map, KV-backed ledger, and the #457 channel adapter (Assembly-Voice absorption). |
| `@miadi/voice-client` | HTTP access to the Miadi voice layer — the /api/voice envelope, the two-name token tier, and a dependency-free fetch client. |
| `@miadi/voice-mcp` | MCP server fronting the Miadi voice layer with episode addressing — play, find, publish and mint episode-bound voice from an agent's tool surface. |
| `@miadi/wampum-narrative-engine` | The belt as a narrative model: an authored W/P notation field, narrative anchors placed at (row, col) each holding several co-valid readings, a renewable commitment log, and an open registry of relational reading positions. |
| `@miadi/webweave` | TypeScript facade over Miadi Webweave. |

Regenerate the rows from the repository root:

```bash
node -e 'const fs=require("fs"), path=require("path"); const rows=[]; for (const d of fs.readdirSync("packages")) for (const m of ["package.json","js/package.json"]) { const f=path.resolve("packages",d,m); if (!fs.existsSync(f)) continue; const p=require(f); rows.push([p.name, (p.description ?? "").split(/(?<=\.)\s/)[0]]); } rows.sort((a,b)=>a[0].replace(/^@miadi\//,"").localeCompare(b[0].replace(/^@miadi\//,""))); for (const [n,d] of rows) console.log(`| \`${n}\` | ${d} |`);'
```

## Key Decisions

- `hello-world` and `miette-echo` are scaffolds — not production packages
- `ncp-story-studio` carries the NCP layer for `app/ncp` — subpath exports (`/schema`, `/graph`, `/graph/react`, `/store`, `/store/json`, `/store/neon`, `/agents`, `/terminology`, `/fixtures`) so a server route and a browser bundle each take only what they use. Its enums, canonical `required` lists and term maps are **generated** from the protocol repo by `npm run sync`; never hand-edit `src/schema/generated*.ts` or `src/terminology/generated.ts`
- **Two narrative engines, and the boundary between them is structural.** `ncp-story-studio` carries the NCP/Dramatica model; `wampum-narrative-engine` carries the belt model. They are **peers**, not a model and its view. `wampum-narrative-engine` has no dependencies and must never import a story schema — the moment it knows what a `Storyform` is, the belt has been absorbed and the distinction is gone. Everything that knows both lives in `ncp-wampum-bridge`, which takes both as *peer* dependencies so no consumer holds two copies of a model. The edge is one-directional: `ncp-story-studio ← ncp-wampum-bridge → wampum-narrative-engine`, and neither engine imports the bridge. A belt's `notation` is **authored, never derived** — no code in any of the three may infer a weave from a story, and `projectNarrative` reports `authoring_required` rather than inventing one
- A package's `README.md` ships to npm and `jgwill/Miadi` is private: the README opens with the package's place in the Miadi stack, then covers behaviour and configuration only. Issue, episode, grounding, host-path and cross-repo pointers go in the package's `AGENTS.md` under `## Relations` (jgwill/Miadi#685)
- Each package builds independently — do not reach across package boundaries without proper imports
- `orpheus-react` is the first package here to ship React components — `react`/`react-dom` are peerDependencies there and it sits behind the `@miadi/orpheus` `./react` subpath, so node-only consumers install no React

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

The dependency edge stays one-directional: `schema ← inquiry-weave ← musical-composition-to-episode`. The
schema package never imports an enumerator; the enumerator never imports the app.

## Pitfalls

| Mistake | Fix |
|---------|-----|
| App-specific logic in a package | Move to `app/` or `lib/` |
| Opening a new package for the chronicle→book edge | Four owners already exist — see the table above; pick the half, not a new package |
| Re-implementing episode-folder containment or a vessel text write | `@miadi/episode-vessel` owns it. Three copies survive (`app/chronicle/lib/episodeRoom.ts`, `storyShelf.ts`, `episode-capture/src/paths.ts`) and are to be retired onto it, not joined |
| A package walking the filesystem *and* shaping the read-model | Schema shapes what it is handed; `inquiry-weave` does the walking |
| Mutating public exports without checking consumers | `grep` for all usages first |
| Adding `@******/hooks-core` or another masked scope | Inspect `../hooks-core/package.json` and use `@miadi/hooks-core` |
| Editing a package manifest without touching `pnpm-lock.yaml` | Run pnpm lockfile update and commit the lockfile |
| Updating docs but not import paths/tests | Search the package for old names before committing |
| Assuming a sibling package exists | List `../*/package.json` from the package directory first |
