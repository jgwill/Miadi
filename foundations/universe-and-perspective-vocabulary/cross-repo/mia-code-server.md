# mia-code-server — "universe" survey and rename proposal

- Path: `/workspace/repos/miadisabelle/mia-code-server`
- Remote: `git@github.com:miadisabelle/mia-code-server.git` (public, no releases, no Pages)
- Branch: `main`, HEAD `c2df3994` (2026-03-14, "chore: update mia-vscode submodule to v1.112.2"). `origin/main` on GitHub is the same commit.
- Working tree: 9 `git status --short` lines, the same before and after this survey: 2 modified
  (`.coaia/miadisabelle-mia-code-server.jsonl`, `scripts/update_llms_submodule.sh`), the `lib/vscode` submodule
  with untracked content, and 6 untracked paths (`.coaia/steer-stcissue-issue-7.jsonl`, `.mino/`,
  `.playwright-mcp/`, `MINO.md`, two `scripts/LAUNCH.*.sh`). The brief's "8 dirty files" leaves out the submodule line.
- Submodules: `lib/vscode` = miadisabelle/mia-vscode at `40427e5ba08` (see `mia-vscode.md`), `llms` = jgwill/llms-txt
  (see `llms-txt-and-etc-claude-code.md`). `git grep` does not enter submodules, so neither is counted here.
- Measured: 2026-09-22, read-only. Nothing in the repository was changed. Tracking issue miadisabelle/mia-code-server#7.
- Search rule, the same one `inventory.md` uses:
  `git grep -icE 'universe' -- ':!*.jsonl' ':!pnpm-lock.yaml' ':!package-lock.json' ':!*.tsbuildinfo'`
  The exclusions remove 1 file, 1 line (`.coaia/miadisabelle-mia-code-server.jsonl`, a record, group F).
- Count, "universe": **86 files, 494 matching lines** (606 occurrences). "Hits" below means matching lines.
- Count, "world" form: **1 file, 3 lines**, all in the dated record
  `.tushell/the-two-threads-and-the-one-the-loom-didnt-catch--cec3cc16--eb01b8a7--260228.md:88, 90, 92`
  ("Engineer-World", "Ceremony-World", "Story-World"). The brief counted 2. Group F, kept.
  One borderline phrase is not counted: "the canonical interface for engineering world operations"
  (`rispecs/miaco-module/08-module-api.spec.md:6`).

Reference codes used in this file: `S` = proposed rename, `K` = K'é site, `Q` = open question for William.

## Senses

| group | sense | files | hits | disposition |
|---|---|---:|---:|---|
| **A** | three readings: code (`src/`, `test/`, `package.json`) | 23 | 246 | rename to the perspective term (tests: 5 files, 50 hits) |
| **B** | three readings: specs (`rispecs/`) and `README.md` | 55 | 225 | rename in the same pass as the code |
| **C** | three readings: public doc pages | 0 | 0 | none. The repo has no Pages site |
| **D** | terminal grouping of repos/projects | 0 | 0 | none |
| **E1** | a world a creator makes | 1 | 1 | keep |
| **E2** | Dramatica / NCP class "Universe" | 0 | 0 | none |
| **F** | dated records (`.pde/`) | 6 | 20 | keep |
| **G** | external or generic text ("the universe cooperates") | 2 | 2 | keep |
| | **total** | **86** | **494** | `07-workspace-lifecycle.spec.md` is in B and G, so the file column sums to 87 |

### A — three readings: code

| hits | path |
|---:|---|
| 48 | `src/node/mia/three-universe/universe-dispatcher.ts` |
| 37 | `src/node/mia/pde-engine/action-mapper.ts` |
| 32 | `src/node/mia/three-universe/coherence-synthesizer.ts` |
| 28 | `test/unit/node/mia/three-universe/universe-dispatcher.test.ts` |
| 17 | `src/node/mia/three-universe/types.ts` |
| 9 | `test/unit/node/mia/three-universe/coherence-synthesizer.test.ts` |
| 9 | `src/node/mia/three-universe/routes.ts` |
| 7 | `src/node/routes/index.ts` |
| 7 | `src/node/mia/pde-engine/narrative-framer.ts` |
| 7 | `src/node/mia/narrative/narrative-routes.ts` |
| 5 | `test/unit/node/mia/pde-engine/action-mapper.test.ts` |
| 5 | `src/node/mia/pde-engine/types.ts` |
| 4 | `test/unit/node/mia/pde-engine/workflow-generator.test.ts` |
| 4 | `test/unit/node/mia/narrative/routes.test.ts` |
| 4 | `src/node/mia/three-universe/lenses/story-lens.ts` |
| 4 | `src/node/mia/three-universe/lenses/engineer-lens.ts` |
| 4 | `src/node/mia/three-universe/lenses/ceremony-lens.ts` |
| 4 | `src/node/mia/three-universe/index.ts` |
| 4 | `src/node/mia/pde-engine/workflow-generator.ts` |
| 2 | `src/node/mia/narrative/types.ts` |
| 2 | `src/node/mia/narrative/health-routes.ts` |
| 2 | `package.json` |
| 1 | `src/node/mia/narrative/ws-narrative.ts` |

The values here are `engineer`, `ceremony`, `story` (`types.ts:15`, `pde-engine/types.ts:236`), not `story_engine`. See Q1.

### B — three readings: specs and README

| folder | files | hits | files with the most hits |
|---|---:|---:|---|
| `rispecs/agentic-ide/` | 7 | 46 | `01-agent-panel` 11, `02-inline-suggestions` 11, `07-chat-participant` 7, `08-diagnostic-provider` 6, `04-status-bar` 5, `03-command-palette` 3, `05-file-decorations` 3 |
| `rispecs/mia-vscode/` | 11 | 44 | `01-branding-theme` 6, `03-activity-bar` 5, `04-sidebar-views` 5, `05-editor-overlays` 5, `10-built-in-extensions` 5, `12-output-channels` 5, `02-welcome-experience` 4, `06-settings-schema` 4, `07-keybindings` 2, `09-extension-marketplace` 2, `08-product-json` 1 |
| `rispecs/three-universe/` | 7 | 32 | `01-universe-processor` 14, `05-coherence-scoring` 6, `06-universe-context` 5, `02-engineer-lens` 2, `03-ceremony-lens` 2, `04-story-lens` 2, `07-multi-engine-adapter` 1 |
| `rispecs/mia-server-core/` | 9 | 31 | `03-narrative-routes` 8, `04-websocket-narrative-channel` 5, `06-authentication-extension` 4, `01-server-rebranding` 3, `05-session-persistence` 3, `09-mcp-server-integration` 3, `07-configuration-system` 2, `10-proxy-narrative-middleware` 2, `02-server-extension-api` 1 |
| `rispecs/narrative-intelligence/` | 5 | 19 | `05-live-story-monitor` 8, `02-story-beat-engine` 3, `06-session-narrative` 3, `07-narrative-search` 3, `01-narrative-memory` 2 |
| `rispecs/codevops-platform/` | 7 | 18 | `08-spec-plan-code-pipeline` 6, `02-workflow-engine` 4, `05-agent-communication` 4, `07-workspace-lifecycle` 1 (plus 1 in G), `01-webhook-processor` 1, `04-github-integration` 1, `06-deployment-pipeline` 1 |
| `rispecs/miaco-module/` | 4 | 7 | `04-stc-charts` 3, `03-tracing-system` 2, `02-validation-engine` 1, `06-cross-system-correlation` 1 |
| `rispecs/pde-engine/` | 2 | 3 | `03-workflow-generation` 2, `01-decomposition-core` 1 |
| `rispecs/smcraft-integration/` | 1 | 1 | `00-shared-vocabulary.md:30` (`UniverseContext`) |
| `rispecs/README.md` | 1 | 17 | index of the specs above |
| `README.md` | 1 | 7 | `:5`, `:9`, `:11`, `:13`, `:21`, `:39`, `:74` |
| **total** | **55** | **225** | |

`rispecs/mia-vscode/` specifies the client that lives in the mia-vscode repository. Its names follow `mia-vscode.md`.

### E1, F, G

| group | path:line | text |
|---|---|---|
| E1 | `__.md:66` | "Tushell would be part of our system into another Universe where he helps write stories". A prompt note of 2026-02-26 about Tushell's story world |
| F | `.pde/6225329a-8aaa-4458-a164-23efe8e01eac.{json,md}` | 8 + 8 hits, the decomposition that planned these specs |
| F | `.pde/776c1096-9f77-416b-ab15-e4ced300c5aa.{json,md}`, `.pde/eb01b8a7-e73d-4123-bfb6-7c39232bacaf.{json,md}` | 1 hit each, prompts that quote "three-universe" |
| G | `examples/creative-process.smdf.json:242` | "the universe cooperates, real creative work happens" |
| G | `rispecs/codevops-platform/07-workspace-lifecycle.spec.md:169` | "The \"universe cooperates\" — AI assists with implementation" |

The two G lines use the idiom for the assimilation phase of the creative process. They are not the three readings.

## Outward surfaces

### Published or deployed

| surface | status | evidence |
|---|---|---|
| npm | not published | `package.json:2-4` names `mcode-server` 0.0.0. `npm view mcode-server` and `npm view mia-code-server` return E404 |
| GitHub releases | none | `gh release list` is empty. `publish.yaml` (npm and Docker) runs only on a release or a manual dispatch, and no run of it exists |
| Docker Hub | repository exists, 0 tags | `hub.docker.com/v2/repositories/jgwill/mia-code-server/` returns 200 with `"count":0` for tags |
| Docker image on this host | built, not running | `jgwill/mia-code-server:0.0.0` and `:latest` (same id `0fc5123c868a`, 878 MB, created 2026-03-13), entrypoint `--bind-addr 0.0.0.0:8080`. `docker ps -a` shows no container from it |
| Release packages on this host | built, not installed | `release-packages/mcode-server_0.0.0_amd64.deb`, `.rpm`, `-linux-amd64.tar.gz` (2026-03-13, gitignored). `dpkg -l` has no `mcode-server`. The built `release/lib/vscode/extensions/` holds `mia-three-universe` and six other mia extensions |
| systemd | templates only | `ci/build/mcode-server@.service`, `ci/build/mcode-server-user.service` are in the tree and not installed. The host's `code-server@.service` belongs to the upstream `code-server` 4.92.2 deb and has no loaded unit |
| running process | none | no `mcode-server`, `code-server` or `out/node/entry.js` process |
| code consumers | none found | no source in `/a/src/Miadi-18`, `/a/src/mia-code` or mia-vscode calls `/api/three-universe`. mia-vscode calls `/api/narrative/analyze` (see the contract note under Unverified) |

### HTTP routes and wire fields

Mounted in `src/node/routes/index.ts`. None of these values is persisted: `NarrativeStore` is in memory
(`src/node/mia/narrative/store.ts:20-23`), the dispatcher cache is an in-memory `Map`, and the only file store,
`PDEStore` (`paths.data/decompositions`), writes `DecompositionResult`, which has no "universe" field
(`pde-engine/types.ts:94-105`).

| surface | path:line | "universe" in it |
|---|---|---|
| route `POST /api/three-universe/analyze` | mount `src/node/routes/index.ts:192`, handler `src/node/mia/three-universe/routes.ts:16` | route path. Request field `universes` (`routes.ts:27`) |
| route `GET /api/three-universe/health` | `routes.ts:39` | route path only. Body `{ status, lenses }` |
| route `POST /api/narrative/analyze` | `src/node/mia/narrative/narrative-routes.ts:28`, mount `routes/index.ts:207` | request field `universes` (`narrative-routes.ts:39`, type `narrative/types.ts:94`) |
| response of both analyze routes (`UniverseOutput`) | `three-universe/types.ts:60-70`, built at `universe-dispatcher.ts:100-107` | `engineer.universe`, `ceremony.universe`, `story.universe` (`LensOutput.universe`, `types.ts:28`), `timing.perUniverse` (`:68`), `synthesis.dominantUniverse` (`:90`), `synthesis.agreements[].universes` (`:81`), and text in `synthesis.narrative` and `synthesis.recommendation` (`coherence-synthesizer.ts:170-174`, `:201`, `:213`, `:218`, `:223`) |
| route `GET /api/health` | `narrative/health-routes.ts:38`, modules list `routes/index.ts:202` | value `"three-universe"` in `narrative.enginesAvailable` and in `modules[].name`. Test `test/unit/node/mia/narrative/routes.test.ts:51` asserts it |
| `StoryBeat.universeAnnotations` | `narrative/types.ts:20` | declared, never written by any code |
| WebSocket `/api/ws/narrative` | `narrative/ws-narrative.ts:5` | a comment only. The spec's channels `universe:all`, `universe:live` and message type `universe-analysis` (`rispecs/mia-server-core/04-websocket-narrative-channel.spec.md:24`, `:35`, `:39`) are not implemented |

Spec-only names, none implemented in `src/` (checked with `git grep`): header `X-Universe-Focus`
(`rispecs/mia-server-core/10-proxy-narrative-middleware.spec.md:20`, `:26`), config keys `default-universe` and module flag
`three-universe` (`07-configuration-system.spec.md:31`, `:47`), `NarrativeIdentity.defaultUniverse` (`06-authentication-extension.spec.md:37`),
MCP tool `analyze_three_universe` (`09-mcp-server-integration.spec.md:25`), command `mia.toggleUniverse`
(`rispecs/agentic-ide/03-command-palette.spec.md:42`, `rispecs/mia-vscode/07-keybindings.spec.md:29`), settings `mia.universes.engineer|ceremony|story`
(`rispecs/mia-vscode/06-settings-schema.spec.md:28-30`), YAML key `universe:` in workflow examples
(`rispecs/codevops-platform/02-workflow-engine.spec.md:27-41`, `08-spec-plan-code-pipeline.spec.md:104-116`).

### Commands, config keys, stored keys

- Commands: none. The server registers no VS Code commands. The client's commands are in `mia-vscode.md`.
- CLI flags and config keys: none in `src/node/cli.ts` or the config loader. Only the spec names above.
- Stored keys: none. See the note above the route table.
- Package metadata: description (`package.json:5`) and keyword `three-universe` (`package.json:103`). Not on any registry.

### Internal module API (exported from `src/node/mia/three-universe/index.ts`, no importer outside this repo)

`UniverseName` (`types.ts:15`), `UniverseLens` (`:35`), `UniverseInput` (`:43`), `UniverseOutput` (`:60`),
`UniverseWeights` (`:96`), `UniverseDispatcher` (`universe-dispatcher.ts:33`) with `getRegisteredUniverses()` (`:118`),
`createThreeUniverseRouter` (`routes.ts:12`). In the PDE engine: `UniverseAssignment` (`pde-engine/types.ts:236`),
fields `NarrativeBeat.universe`, `WorkflowStep.universe`, `ActionMapping.universe` (`:240`, `:249`, `:270`), and the
target value `"three-universe-analysis"` (`:259`). `WorkflowGenerator`, `ActionMapper` and `NarrativeFramer` are exported
from `pde-engine/index.ts:17-19` and are not wired to any route.

## Proposed renames

The naming rule is `../synthesis.md` D1 with N1: no bare `perspective` or `perspectives` key in a shared record.
This API is camelCase, so N1's `perspective_types` is written `perspectiveTypes` and a single value is
`perspectiveType`. Migration terms: **alias** = the old name stays as a `@deprecated` alias and is removed after the
transition. **accept-both** = requests take either name and the new one wins. **dual-emit** = responses carry both
names during the transition, then only the new one. **direct** = no external reader, rename in one commit. The
repository has no semver line (0.0.0, unpublished), so the transition is a date William sets.

| code | current | proposed | where | kind | migration |
|---|---|---|---|---|---|
| S1 | `UniverseName` | `PerspectiveType` | `src/node/mia/three-universe/types.ts:15` and every use | type | alias |
| S2 | `UniverseAssignment` | `PerspectiveType` (the same type as S1) | `src/node/mia/pde-engine/types.ts:236`; `action-mapper.ts:14`; `narrative-framer.ts:16`, `:45`, `:115-116` | type | alias. One concept gets one name, as in avalangstack N18 |
| S3 | `LensOutput.universe` | `perspectiveType` | `types.ts:28`; `lenses/engineer-lens.ts:55`, `ceremony-lens.ts:58`, `story-lens.ts:60`; `universe-dispatcher.ts:101-103`; `coherence-synthesizer.ts:67`, `:96-97`, `:118`, `:132-133`, `:154-157` | HTTP response field | dual-emit |
| S4 | `UniverseLens`, its field `universe` | `PerspectiveLens`, `perspectiveType` | `types.ts:35-36`; `lenses/*-lens.ts:11-12`, `:30-34`; `universe-dispatcher.ts:18`, `:34`, `:39`, `:44`; test `universe-dispatcher.test.ts:5`, `:78-79` | type, field | alias for the type, direct for the field (lenses are in-repo) |
| S5 | `UniverseInput`, field `universes` | `PerspectiveInput`, `perspectiveTypes` | `types.ts:43`, `:53`; `routes.ts:18-27`; `narrative-routes.ts:36-39`; `narrative/types.ts:94` (`AnalysisRequest.universes`); `universe-dispatcher.ts:68-70`, `:188` | type; HTTP request field | alias for the type; accept-both for the field. Also accept the values `story_engine`, `engineer-world`, `ceremony-world`, `story-engine-world` and map them (W2, Q1) |
| S6 | `UniverseOutput`, `timing.perUniverse` | `PerspectiveOutput`, `timing.perPerspective` | `types.ts:60`, `:68`; `universe-dispatcher.ts:83-91`, `:106`; test `universe-dispatcher.test.ts:60-63` | type; HTTP response field | alias; dual-emit |
| S7 | `Synthesis.dominantUniverse` | `dominantPerspective` | `types.ts:90`; `coherence-synthesizer.ts:45-54`, `:143`, `:222`; test `coherence-synthesizer.test.ts:73`, `:84` | HTTP response field | dual-emit |
| S8 | `Agreement.universes` | `perspectiveTypes` | `types.ts:81`; `coherence-synthesizer.ts:118`, `:132` | HTTP response field | dual-emit |
| S9 | `UniverseWeights` | `PerspectiveWeights` | `types.ts:96`, `:102`; `coherence-synthesizer.ts:17`, `:28`, `:30` | type | alias |
| S10 | `UniverseDispatcher`, `getRegisteredUniverses()` | `PerspectiveDispatcher`, `getRegisteredPerspectives()` | `universe-dispatcher.ts:33`, `:118`; `index.ts:8`; `routes/index.ts:21`, `:191`, `:206`; `narrative-routes.ts:12`, `:19`; tests `universe-dispatcher.test.ts:1`, `:15-19`, `:89`, `:108`, `narrative/routes.test.ts:9`, `:21` | class, method | alias |
| S11 | `createThreeUniverseRouter` | `createThreePerspectiveRouter` | `routes.ts:12`; `index.ts:14`; `routes/index.ts:21`, `:192` | function | alias |
| S12 | route `/api/three-universe/*` | `/api/three-perspective/*` | `routes/index.ts:192` | HTTP route | mount the same router at both paths. The old path answers until the transition date |
| S13 | health value `"three-universe"` | `"three-perspective"` | `narrative/health-routes.ts:38`; `routes/index.ts:202`; test `narrative/routes.test.ts:51` | HTTP response value | `enginesAvailable` lists both during the transition. The `modules[]` entry takes the new name |
| S14 | `NarrativeBeat.universe`, `WorkflowStep.universe`, `ActionMapping.universe` | `perspectiveType` | `pde-engine/types.ts:240`, `:249`, `:270`; `action-mapper.ts:23-68`, `:73`, `:102`, `:110`; `workflow-generator.ts:70`, `:77`, `:115`; `narrative-framer.ts:51`; tests `action-mapper.test.ts:81`, `:85`, `workflow-generator.test.ts:41-105` | field | direct. Not routed, not persisted |
| S15 | target value `"three-universe-analysis"` | `"three-perspective-analysis"` | `pde-engine/types.ts:259`; `action-mapper.ts:36-39`; tests `action-mapper.test.ts:37-40`, `:81-84` | string union value | direct |
| S16 | `StoryBeat.universeAnnotations` | `perspectiveAnnotations` | `narrative/types.ts:20` | field (never written) | direct |
| S17 | folder `src/node/mia/three-universe/`, file `universe-dispatcher.ts` | `src/node/mia/three-perspective/`, `perspective-dispatcher.ts` | imports `routes/index.ts:21`, `narrative-routes.ts:12-13`; tests | file path | direct. Rebuild `out/` |
| S18 | folder `test/unit/node/mia/three-universe/`, `universe-dispatcher.test.ts` | `test/unit/node/mia/three-perspective/`, `perspective-dispatcher.test.ts` | 2 files | file path | direct |
| S19 | output text: "The three universes speak in harmony.", "The universes find partial agreement…", "Significant divergence between universes…", "…the universes have important disagreements.", "Consider each universe's perspective…", "No universe lenses were activated.", "Activate at least one universe lens…", "No lens registered for universe: X" | the same sentences with "perspectives" / "perspective" ("Consider each perspective before deciding on approach.") | `coherence-synthesizer.ts:170`, `:172`, `:174`, `:201`, `:213`, `:218`, `:223`; `universe-dispatcher.ts:142` | response text | with the code. No test matches these strings |
| S20 | comments and JSDoc ("Three-Universe", "universe lenses", "per-universe") | "three-perspective", "perspective lenses", "per-perspective" | `types.ts:1-13`, `routes.ts:1-5`, `:15`, `:38`, `index.ts:1-5`, `universe-dispatcher.ts:2-11`, `:51`, `:116`, `coherence-synthesizer.ts:4`, `:21`, `:24`, `:35`, `:76`, `routes/index.ts:179`, `:190`, `health-routes.ts:7`, `ws-narrative.ts:5`, `narrative-routes.ts:4`, `:27`, `workflow-generator.ts:6`, `action-mapper.ts:36` | prose | with the code |
| S21 | description "Three-Universe intelligent code server", keyword `three-universe` | "Three-Perspective intelligent code server", `three-perspective` | `package.json:5`, `:103` | package metadata | direct (not published) |
| S22 | README "A Three-Universe intelligent code server", "Three-Universe intelligence", heading "### Three Universes", column "Universe", "Three-Universe Analysis", tree comment | "Three-Perspective", "### Three Perspectives", "Perspective" | `README.md:5`, `:9`, `:11`, `:13`, `:21`, `:39` | prose | with the code |
| S23 | spec folder `rispecs/three-universe/`, `01-universe-processor.spec.md`, `06-universe-context.spec.md` | `rispecs/three-perspective/`, `01-perspective-processor.spec.md`, `06-perspective-context.spec.md` | inbound links `rispecs/README.md:60-71`, `README.md:39`, `rispecs/codevops-platform/07-workspace-lifecycle.spec.md:155`, `08-spec-plan-code-pipeline.spec.md:130`, `rispecs/pde-engine/01-decomposition-core.spec.md:48`, `rispecs/mia-vscode/10-built-in-extensions.spec.md:37`; outside: `/workspace/rispecs` (`workspace-root.md` row 16) | file path | direct here. `/workspace/rispecs` follows after this lands |
| S24 | spec identifiers `UniverseDispatcher`, `UniverseLens`, `UniverseInput`, `UniverseOutput`, `UniverseContext`, `UniverseSelector`, `UniverseStatusItem`, `UniverseAnalysisEndpoint`, `UniverseSuggestion`, `UniverseGauge`, `ThreeUniverseCompletionProvider`; titles "Universe Processor", "Universe Context" | the Perspective forms (`PerspectiveContext`, `PerspectiveSelector`, …) | `rispecs/three-universe/01:1`, `:18-62`, `06:1`, `:23`; `rispecs/agentic-ide/01:22`, `:28`, `02:18`, `:23`, `04:18`; `rispecs/mia-server-core/03:23`; `rispecs/narrative-intelligence/05:22`, `:28`; `rispecs/smcraft-integration/00-shared-vocabulary.md:30` | spec identifiers | with S1-S11 |
| S25 | spec field names `universe?`, `universes?`, `universeAnnotations`, `universeReflections`, `defaultUniverse`, YAML `universe:` | `perspectiveType?`, `perspectiveTypes?`, `perspectiveAnnotations`, `perspectiveReflections`, `defaultPerspective`, YAML `perspective_type:` | `rispecs/three-universe/01:33`, `:52`, `:62`, `02-04:24`; `rispecs/agentic-ide/02:25`, `08:24`; `rispecs/mia-server-core/03:31`, `06:37`; `rispecs/miaco-module/03:40`, `04:46`, `06:29`; `rispecs/narrative-intelligence/01:28`, `02:28`, `06:37`, `07:27`, `:41`; `rispecs/codevops-platform/02:27-41`, `08:104-116` | spec wire names (not implemented) | direct. N1 keeps every key prefixed |
| S26 | spec wire names `X-Universe-Focus`, `default-universe: all`, module flag `three-universe: true`, ws channels `universe:all`, `universe:live`, message type `universe-analysis`, MCP tool `analyze_three_universe` | `X-Perspective-Focus`, `default-perspective: all`, `three-perspective: true`, channels `analysis:all`, `analysis:live`, type `perspective-analysis`, tool `analyze_three_perspective` | `rispecs/mia-server-core/10:20`, `:26`; `07:31`, `:47`; `04:24`, `:35`, `:39`; `09:25` | spec wire names (not implemented) | direct. The channel prefix names the resource (`analysis`) so no bare `perspective` key appears |
| S27 | spec prose "Three-Universe", "three-universe", "universe(s)" in the remaining spec lines | "Three-Perspective", "three-perspective", "perspective(s)" | every B file not named in S23-S26 | prose | with the code |
| S28 | client names inside `rispecs/mia-vscode/*` (`mia.three-universe`, `mia.toggleUniverse`, `mia.universes.*`, "Mia Three Universe Dark", "Three-Universe panel", `UniverseExplorer`, `UniverseCodeLens`, `UniverseOutputChannels`) | follow `mia-vscode.md` (V-codes) | `rispecs/mia-vscode/01`, `03`-`10`, `12`; `rispecs/agentic-ide/03:42` | spec prose describing the client | after mia-vscode decides its names |

The values `engineer`, `ceremony`, `story` and the lens classes `EngineerLens`, `CeremonyLens`, `StoryLens` stay.

## K'é and Hózhó

Search: UTF-8 grep over every tracked file for `K'é`, `K’é`, `Kʼé`, `Hózhó`, `hozho`, `SNBH`, `Sa'ah Naagháí`,
`Bik'eh`, `Diné`, `Navajo`. Two spec lines, both K'é. No code site. No Hózhó, no SNBH. No "Two-Eyed Seeing" or
"Etuaptmumk" anywhere (R1 holds).

**K1** — `rispecs/three-universe/03-ceremony-lens.spec.md:42`

- Text: "Builds system prompt establishing Ava's ceremonial persona with K'é (kinship) awareness."
- What it is: the spec of `CeremonyPromptBuilder`, a generated LLM prompt for the ceremony perspective. Not
  implemented: `git grep CeremonyPromptBuilder` finds only this spec. `lenses/ceremony-lens.ts` is keyword scoring
  (team, review, ritual, rush words) with no prompt.
- Under the ruling: a technical spec for generated ceremony code. The sentence becomes "Builds a system prompt for
  the ceremony perspective with the project's relational context (team agreements, community guidelines)."

**K2** — `rispecs/three-universe/03-ceremony-lens.spec.md:51`

- Text: "K'é (kinship) awareness from miadi-code ceremony patterns" under Supporting Structures.
- Under the ruling: remove the line. The next line (Ceremony Spiral) names the pattern the spec depends on.

## Keep

- `__.md:66` (E1): Tushell's story world, "another Universe where he helps write stories".
- `.pde/` records (F, 6 files, 20 hits), `.tushell/…260228.md` (the three world-form lines), and the excluded
  `.coaia/miadisabelle-mia-code-server.jsonl` line. They are history.
- The idiom "the universe cooperates" (G): `examples/creative-process.smdf.json:242`,
  `rispecs/codevops-platform/07-workspace-lifecycle.spec.md:169`.
- Sentences that describe Miadi's own product: "miadi-code — Three-Universe terminal agent" (`README.md:74`) and
  "miadi-code implements a three-universe processor" (`rispecs/three-universe/01-universe-processor.spec.md:9`).
  They follow whatever Miadi names it (`miadi.md`, order step 7).
- `"perspective"` as a story-lens detection keyword (`lenses/story-lens.ts:24`). It is a word the lens looks for
  in input text, not a key.
- The values `engineer`, `ceremony`, `story`, pending Q1.

## Order

This repository imports no surveyed package (no `ava-lang*`, `@miadi/*`, `coaia-narrative` or `@medicine-wheel/*`
dependency) and nothing imports it. Against the list in `README.md`:

1. After step 1 (guidance prose), in parallel with step 5 (mcp-structural-thinking, also without consumers). It does
   not wait for avalangstack, coaia-narrative, mia-code or Miadi.
2. Within the pair: **mia-code-server first** (S1-S27 and K1-K2 in one pass: code with aliases, the dual route, specs,
   README). Then **mia-vscode** (`mia-vscode.md`). Then **bump `lib/vscode`** here to the renamed mia-vscode commit and
   rebuild `release/`, the packages and the Docker image, if anyone still uses them. S28 lands with the bump.
3. The two sides do not break each other in either order: the client reads none of the renamed response fields and
   the route it calls is not renamed (see Unverified).
4. **`/workspace/rispecs`**: its prose (`workspace-root.md` rows 8-12, 18-21) does not wait. Its paths into
   `rispecs/three-universe/` (row 16) wait for S23, and would point at nothing if changed first.
5. Removal of the old route, the dual-emitted fields and the type aliases follows the transition date.
6. README lines about miadi-code (Keep) change when Miadi renames (step 7).

## Test command

| command | what it runs | runs here without installing? |
|---|---|---|
| `npm run test:unit` → `./ci/dev/test-unit.sh --forceExit --detectOpenHandles` → `./test/node_modules/.bin/jest --testRegex "./test/unit/.*ts"` | all unit tests, with coverage on (`package.json` `jest.collectCoverage`, writes the gitignored `coverage/`, global threshold 60 % lines) | the binaries are present (`node_modules/`, `test/node_modules/.bin/jest`). Not run in full |
| `./test/node_modules/.bin/jest --coverage=false --forceExit --testRegex './test/unit/node/mia/.*ts'` | the mia module tests, including all 5 suites with "universe" | **run 2026-09-22 on gaia, Node v24.18.0** (engines asks for 22): 19 suites, 17 passed, 2 failed. 231 tests, 228 passed, 3 failed. Exit 1. The failures are in `pde-engine/store.test.ts` and `pde-engine/decomposition-processor.test.ts`, which expect the heading `## Primary Intents` where the code writes `## Primary Intent`. All 5 suites that touch "universe" passed. `git status --short` was 9 lines before and after |
| `npm run test:e2e`, `test:integration` | Playwright and integration | not run. Playwright browsers not checked |

## Unverified

- **Q1** Values. W2 says stored values are `engineer`, `ceremony`, `story_engine`. This repository stores none of them,
  and its HTTP API emits `story` (response key `story`, `LensOutput.universe = "story"`). Should the API switch to
  `story_engine` (a breaking response change, keys and values), or keep `story` and only accept `story_engine` and the
  `-world` forms on input (S5)? This file proposes the second until William says otherwise.
- **Q2** Transition date for the old route `/api/three-universe`, the dual-emitted fields and the aliases. The repo has
  no version line to hang it on.
- Client/server contract, read and not run: mia-vscode posts `{ fileUri, content, depth }` to `/api/narrative/analyze`
  (`extensions/mia-three-universe/src/api/httpClient.js:107-109`), and this server answers 400 without `text`
  (`narrative-routes.ts:31-34`). The client reads `result.engineer.summary` and `overallSignificance`, and the server
  returns `assessment` and no `overallSignificance`. The client's `/api/agent/chat` has no route here. So no current
  client reads the fields in S3, S6, S7 or S8.
- Other hosts: whether any host runs `jgwill/mia-code-server` or an installed `mcode-server` package. Only gaia was checked.
- The full `npm run test:unit` (upstream code-server suites plus the coverage threshold) and the e2e suites were not run.
- The world-form count (3 lines) differs from the brief's 2. The pattern used here also matches "Story-World".
