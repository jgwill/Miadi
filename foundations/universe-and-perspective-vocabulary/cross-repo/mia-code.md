# mia-code — "universe" survey and rename proposal

- path: `/a/src/mia-code`
- remote: `git@github.com:jgwill/mia-code.git`
- branch: `main`, HEAD `b5a1fa0` (2026-09-18, "chore(miaco): release 0.19.0")
- worktree: 47 dirty entries before this survey (1 modified, 46 untracked). None of them contains "universe", so the counts below are the same at HEAD and in the worktree.
- measured: 2026-09-22, read-only. Nothing in the repository was changed.
- search rule, the same as `../inventory.md`:
  `git grep -icE 'universe' -- ':!*.jsonl' ':!pnpm-lock.yaml' ':!package-lock.json' ':!tsconfig.tsbuildinfo'`
- **universe: 39 files, 184 hits** (lines). The excluded `.jsonl` files add 3 files and 10 hits, all dated records (`.coaia/pde/*.jsonl`, `samples/copilot/session-state/*/events.jsonl`).
- **world form: 46 files, 160 hits** with
  `(engineer(ing)?|ceremon(y|ial)|story[-_ ]?engine|story)[-_ ]?worlds?|worldcli|world_lexicon|three[- ]worlds?`.
  The narrower `(engineer|ceremony|story[-_ ]?engine)[-_ ]?worlds?` gives 19 files, 42 hits. See Unverified for the brief's 21/44.
  Seven more lines use a bare "world" for the same idea (`src/index.ts:207`, `src/narrative/router.ts:107,120`, `src/narrative/index.ts:4`, `src/narrative/affinity.ts:7,38,42,190`). The regex does not count them.

## Senses

| group | sense | files | hits | disposition |
|---|---|---:|---:|---|
| **A** | three readings (engineer / ceremony / story_engine): code | 10 | 77 | rename. The upstream-mirrored names follow avalangstack. The mia-code-owned names move with aliases where they are published. |
| **B** | same sense: specs, READMEs, agent-facing docs | 9 | 23 | rename with the code. Quoted names owned by other repos stay until those repos rename them. |
| **C** | same sense: public pages (READMEs shown on npmjs.com for `mia-co` and `miawa`) | 2 | 3 | rename at each package's next publish |
| **D** | terminal grouping of repos and panes (tide-runtime) | 5 | 15 | William's D3 decision. These files are byte-identical to the Miadi copies. |
| **E1** | a world a creator makes | 2 | 5 | keep |
| **E2** | Dramatica / NCP class | 0 | 0 | — |
| **F** | dated or human-authored records | 10 | 57 | never rewrite |
| **G** | external text | 1 | 4 | none |
| | **total** | **39** | **184** | |

World form by the same codes: A 17 files / 65 hits, B 12 / 32, C 2 / 8, E1 4 / 10 (narratology's "storyworld"), F 11 / 45. Total 46 / 160.

Group C is used here for the READMEs that npm renders as the package's public page. mia-code has no `app/docs` pages.

### A — code (universe)

| hits | path |
|---:|---|
| 26 | `src/narrative/router.ts` |
| 14 | `src/narrative/vendor.d.ts` |
| 13 | `src/narrative/tracer.ts` |
| 6 | `tests/test-narrative.js` |
| 5 | `src/narrative/index.ts` |
| 3 | `miatel/src/commands/analyze.ts` |
| 3 | `miatel/src/commands/beat.ts` |
| 3 | `src/mcp/miatel-server.ts` |
| 2 | `src/index.ts` |
| 2 | `src/narrative/affinity.ts` |

### A — code (world form)

| hits | path |
|---:|---|
| 13 | `src/narrative/affinity.ts` (`WorldCli`, `WORLD_LEXICON`) |
| 12 | `src/narrative/router.ts` (`WorldCli`) |
| 6 | `miatel/src/index.ts` |
| 6 | `miawa/src/index.ts` |
| 5 | `miaco/src/index.ts` |
| 3 | `miaco/src/commands/validate.ts` |
| 3 | `miatel/src/commands/analyze.ts` |
| 3 | `src/index.ts` |
| 2 | `miaco/src/commands/skill.ts` |
| 2 | `miatel/package.json` |
| 2 | `src/mcp/miaco-server.ts` |
| 2 | `src/mcp/miatel-server.ts` |
| 2 | `src/mcp/miawa-server.ts` |
| 1 | `miaco/package.json` |
| 1 | `miaco/src/commands/schema.ts` |
| 1 | `miawa/package.json` |
| 1 | `src/narrative/index.ts` |

### B — specs and docs (universe)

| hits | path |
|---:|---|
| 7 | `rispecs/relation-to-mcp-structural-thinking.kin.md` |
| 5 | `rispecs/pi-mono-envisionning/ENVISIONING.md` |
| 4 | `miatel/README.md` |
| 2 | `rispecs/miadi-agent-terminal-runtime/00-miadi-agent-terminal-runtime-master.rispec.md` |
| 1 | `miawa/MISSION_251231.md` |
| 1 | `rispecs/miaco/schema-command/01-ncp-retirement.rispec.md` |
| 1 | `rispecs/miaco/stc-parity/00-stc-parity-master.rispec.md` |
| 1 | `rispecs/miaco/stc-parity/07-extended-surfaces.rispec.md` |
| 1 | `rispecs/miatel/ncp-reception/00-miatel-parity-master.rispec.md` |

World form in B (12 files, 32 hits): `miatel/README.md` 6, `miawa/MISSION_251231.md` 6, `rispecs/mcp.rispecs.md` 6,
`rispecs/miadi-agent-terminal-runtime/00-…master.rispec.md` 5, `miaco/COMMANDS.md` 2, and 1 each in
`rispecs/borrowed_from_opencode/049-lsp-server-management.rispec.md`, `…/057-local-mcp-servers.rispec.md`,
`rispecs/miaco/decomposition-events/00-event-seam-master.rispec.md`, `rispecs/miaco/schema-command/00-schema-command-master.rispec.md`,
`rispecs/miaco/schema-command/01-ncp-retirement.rispec.md`, `rispecs/miatel/AGENTS.md`, `rispecs/miatel/README.md`.

### C — npm-rendered READMEs

| hits | path |
|---:|---|
| 2 | `miaco/README.md` (npm page of `mia-co`) |
| 1 | `miawa/README.md` (npm page of `miawa`) |

World form in C: `miawa/README.md` 6, `miaco/README.md` 2.

### D — terminal grouping

| hits | path |
|---:|---|
| 7 | `foundations/tide-runtime-tmuxai/intent-understanding.md` |
| 5 | `foundations/tide-runtime-tmuxai/synthesis.md` |
| 1 | `foundations/terminal-workspace-orchestration/context-layer.md` (line 55 already retires `Universe`) |
| 1 | `foundations/tide-runtime-tmuxai/context-layer.md` |
| 1 | `foundations/tide-runtime-tmuxai/source-ledger.yaml` |

All five have the same git blob as the Miadi copies (for example `synthesis.md` is `eb2c003` in both repos).

### E1 — a world a creator makes

| hits | path |
|---:|---|
| 4 | `skills/miaco-pde-inquiry-routing-local-qmd/AGENTS.md` (lines 14, 16, 17, 21: Tushell's, Ava's and Mia's universes, the "Multiversal-kinship-hub"; a recorded dialogue, 2026-04-04) |
| 1 | `foundations/narrative-studies-and-digital-storytelling/field.md` (line 14: Herman's storyworld, "a narrative universe"; same blob as the Miadi copy) |

World form in E1 is "storyworld", the narratology term: `foundations/narrative-studies-and-digital-storytelling/field.md` 7, `foundations/chronicle-seeds.md` 1, `foundations/multi-agent-systems-and-software-orchestration/field.md` 1, `foundations/storyweaver-academic-map.md` 1.

### F — dated or human-authored records

| hits | path |
|---:|---|
| 32 | `sessions/2e796493-ae53-4367-a95b-ecc4b6f5d5a7/gleaming-cuddling-peach.md` |
| 10 | `sessions/2e796493-ae53-4367-a95b-ecc4b6f5d5a7/trinity-integration.md` |
| 6 | `sessions/2e796493-ae53-4367-a95b-ecc4b6f5d5a7/analysis.md` |
| 3 | `experimentations/e5672908-8249-4111-b8ef-9c483745597d--2602032055/PROPOSAL_OUTLINE.md` |
| 1 | `experimentations/e5672908-…--2602032055/CLAUDE.md` |
| 1 | `experimentations/e5672908-…--2602032055/KINSHIP_MAP.md` |
| 1 | `experimentations/e5672908-…--2602032055/SESSION_SUMMARY.md` |
| 1 | `GUILLAUME.md` (line 54, Guillaume's own note: "a perspective foreach of the universes") |
| 1 | `sessions/566f21f4-e747-4a20-a352-6415f0dae67f/MCP_DESIGN.md` |
| 1 | `STCPLAN.md` (line 15, JGWill, 2026-01-22) |

World form in F adds `sessions/566f21f4…/CONTEXT.md`, `plan.md`, `PERSISTENCE_PATTERN.md` and three files under `.pde/2609081529--39131ff3-…/`.

### G — external

| hits | path |
|---:|---|
| 4 | `foundations/sources/HAWK/2507.04067v1.pdf` (same file as the Miadi copy) |

## Outward surfaces

### Published packages

| package | registry | what carries the term |
|---|---|---|
| `mia-code` | 0.5.0, published 2026-08-06 from `11207bc` | MCP tool `miatel_beat_analyze` property `universe` (`src/mcp/miatel-server.ts:53-56`, forwarded as `--universe` at `:105`; present in the tarball's `dist/mcp/miatel-server.js`). The tarball also bundles `miatel/dist` and `miawa/dist`, so the miatel and miawa strings below ship inside it. **The tarball has no `dist/narrative/`**, so none of the narrative identifiers are published yet. `package.json` has no `main` or `exports`, so once they ship they can only be reached by deep import. |
| `mia-co` | 0.19.0, gitHead `b5a1fa0` = HEAD | description "The Engineering-World terminal agent" (`miaco/package.json:4`). README section "the Three Universes" (`miaco/README.md:167,171`). No code identifiers. |
| `miawa` | 0.1.0, published 2026-04-07 | description "Ceremony World terminal agent" (`miawa/package.json:4`). README "The Three Universes Lens" (`miawa/README.md:70`). The `ke` command ships (tarball `dist/index.js:73-88`). |
| `@mia-code/miatel` | not on the registry (404) | ships only as a folder inside the `mia-code` tarball |

### Exported types and constants (in tree, not yet published)

- `src/narrative/index.ts:16-18` re-exports `UNIVERSE_TO_CLI`, `CLI_TO_UNIVERSE`, `Universe`. `:27` re-exports `ThreeUniverseAnalysis`. `:35` re-exports `WorldCli`.
- `src/narrative/router.ts:36` `UNIVERSE_TO_CLI`, `:43` `CLI_TO_UNIVERSE`, `:63` `RoutingResult.leadUniverse`, `:276-277` re-export `Universe`, `ThreeUniverseAnalysis`.
- `src/narrative/affinity.ts:18` `WorldCli`, `:45` `WORLD_LEXICON`.
- `src/narrative/vendor.d.ts:11-107,109-157` declares the upstream surface mia-code uses: `Universe` (`:12`), `UniversePerspective` (`:32`, field `universe` `:33`), `ThreeUniverseAnalysis` (`:40`, `leadUniverse` `:44`), `StoryBeat.universeAnalysis` / `leadUniverse` (`:55-56`), `ThreeUniverseProcessor` (`:87`), `NarrativeMetrics.crossUniverseCoherence` (`:123`), `logThreeUniverseAnalysis` (`:152`). These names belong to `ava-langgraph-narrative-intelligence` and `ava-langchain-narrative-tracing`. mia-code depends on both at `^0.1.3`, and 0.1.3 is what is installed.

### CLI output strings

- `mia route` (`src/index.ts:206-230`): the description "which world should lead" (`:207`). The human output `leads · ${r.leadUniverse}` (`:225`). `--json` prints the whole `RoutingResult` (`:219`), so the keys `leadUniverse` and `analysis.leadUniverse` reach scripts.
- `mia mcp-config` flags "(Story World)", "(Ceremony World)", "(Engineering World)" (`src/index.ts:181-183`).
- `miatel beat analyze --universe` (`miatel/src/commands/beat.ts:96`), JSON key `analysis.universe` (`:119`), label "Universe:" (`:128`).
- `miatel analyze three-universe` (`miatel/src/commands/analyze.ts:72-73`), header "Three-Universe Analysis" (`:76`), rows "Engineer World:", "Ceremony World:", "Story Engine World:" (`:80,84,88`).
- Banners and descriptions: `miaco/src/index.ts:363`, `miatel/src/index.ts:30,56`, `miawa/src/index.ts:31,54`, MCP server descriptions `src/mcp/miaco-server.ts:109`, `src/mcp/miatel-server.ts:139`, `src/mcp/miawa-server.ts:159`.
- Refusal text "which belong to the Story World CLI": `miaco/src/commands/validate.ts:22,41,60`, `miaco/src/commands/schema.ts:67`.
- A generated file: `miaco skill` writes "# miaco - Engineering World CLI" and "the Engineering World command surface" into the user's workspace (`miaco/src/commands/skill.ts:35,37`). Files installed earlier keep the old text until the command runs again.

### Persisted keys

- Story beats: `router.ts:181` writes `leadUniverse` on every recorded beat. `beatStore.ts:44-47` appends it to `$MIA_CODE_STORY_DIR` or `~/.mia-code-story/<sha1-12>.jsonl`. `src/index.ts:296` reads it back (`mia story`). The upstream `StoryBeat.universeAnalysis` field goes to the same file whenever upstream fills it. That directory does not exist on this host.
- Langfuse (only when tracing keys are set): `tracer.ts:139` emits `logThreeUniverseAnalysis`, `:147,157` the metadata key `leadUniverse`, `:168` the metric `crossUniverseCoherence`. The trace store keeps whatever was written.

## Proposed renames

Values `engineer`, `ceremony`, `story_engine` and the CLI names `miaco`, `miatel`, `miawa` stay.

### Upstream-mirrored names (change after avalangstack publishes)

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| `Universe` | `Perspective` | `vendor.d.ts:12`; `router.ts:22,36-46,63,276`; `tracer.ts:22,225-231`; `narrative/index.ts:18`; `tests/test-narrative.js:8,34-42` | enum (runtime import) | Follows upstream. Before the narrative module ships, rename in place. After it ships, re-export `/** @deprecated */ Universe` for one minor. |
| `UniversePerspective` | `PerspectiveReading` | `vendor.d.ts:32,41-43` | interface | follows upstream |
| `UniversePerspective.universe` | `perspective` | `vendor.d.ts:33` | runtime field | follows upstream. Read both if upstream emits both. |
| `ThreeUniverseAnalysis` | `ThreePerspectiveAnalysis` | `vendor.d.ts:40,55,89`; `router.ts:23,64,142,261,277`; `narrative/index.ts:27`; `tracer.ts:22,133` | type | follows upstream |
| `ThreeUniverseAnalysis.leadUniverse` | `leadPerspective` | `vendor.d.ts:44`; `tracer.ts:147,157` | runtime field | follows upstream. Accept both. |
| `StoryBeat.leadUniverse`, `StoryBeat.universeAnalysis` | `leadPerspective`, `perspectiveAnalysis` | `vendor.d.ts:55-56`; written `router.ts:181`; read `src/index.ts:296` | **persisted key** (beat JSONL) | Readers accept both (`b.leadPerspective ?? b.leadUniverse`). The writer emits the new key once upstream `createStoryBeat` accepts it. Old files are never rewritten. |
| `ThreeUniverseProcessor` | `ThreePerspectiveProcessor` | `vendor.d.ts:87`; `router.ts:20,91,99` | class (runtime import) | Only after upstream ships. Renaming first breaks the import at runtime. |
| `crossUniverseCoherence` | `crossPerspectiveCoherence` | `vendor.d.ts:123`; `tracer.ts:168` | metric key (Langfuse) | follows `ava-langchain-narrative-tracing` |
| `logThreeUniverseAnalysis` | `logThreePerspectiveAnalysis` | `vendor.d.ts:152`; `tracer.ts:139` | method | follows upstream |

### mia-code-owned names (can move independently)

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| `UNIVERSE_TO_CLI` | `PERSPECTIVE_TO_CLI` | `router.ts:35-40`; `narrative/index.ts:16`; `tests/test-narrative.js:9,34-42` | exported const | not published: rename in place |
| `CLI_TO_UNIVERSE` | `CLI_TO_PERSPECTIVE` | `router.ts:42-47,126,181`; `narrative/index.ts:17` | exported const | not published: rename in place |
| `RoutingResult.leadUniverse` | `leadPerspective` | `router.ts:63,126`; `src/index.ts:225` | field, and a `mia route --json` key (`src/index.ts:219`) | Rename in place if it lands before the next `mia-code` release. Otherwise emit both keys for one minor. |
| `universeToString` | `perspectiveToString` | `tracer.ts:147,157,225` | private method | none |
| `WorldCli` | `PerspectiveCli` | `affinity.ts:18,22,30,45,106,110,147,150,191,196`; `router.ts:32,36,43,56,62,72,117-118,142-143,150,167`; `narrative/index.ts:35` | exported type | Not published: rename in place. The type names the three CLIs, each of which serves one perspective, so `PerspectiveCli` keeps both facts. |
| `WORLD_LEXICON` | `PERSPECTIVE_LEXICON` | `affinity.ts:45,153-155` | exported const | not published: rename in place |
| MCP property `universe` on `miatel_beat_analyze` | `perspective` | `src/mcp/miatel-server.ts:53-56,105` | published MCP schema (mia-code 0.5.0) | Accept both: the schema advertises `perspective`, and the handler reads `args.perspective ?? args.universe` and forwards `--perspective`. Remove `universe` after one minor. |
| `miatel beat analyze --universe <universe>` | `--perspective <perspective>` | `miatel/beat.ts:96` | CLI flag (bundled in mia-code 0.5.0) | keep `--universe` as a hidden deprecated alias for one minor |
| JSON `analysis.universe` | `analysis.perspective` | `miatel/beat.ts:119` | output key | emit both for one minor |
| "Universe:" | "Perspective:" | `miatel/beat.ts:128` | output label | none |
| `miatel analyze three-universe` | `three-perspective` | `miatel/analyze.ts:72-73` | CLI subcommand | commander `.alias("three-universe")` for one minor |
| "Three-Universe Analysis"; "Engineer World:", "Ceremony World:", "Story Engine World:" | "Three-Perspective Analysis"; "Engineer perspective:", "Ceremony perspective:", "Story engine perspective:" | `miatel/analyze.ts:76,80,84,88` | output | none |
| "Engineering World", "Story World", "Ceremony World" + CLI / terminal agent / server / Status / MCP Server | "engineering perspective", "story perspective", "ceremony perspective" + the same noun | `miaco/src/index.ts:3,6-8,363`; `miatel/src/index.ts:3,6-8,30,56`; `miawa/src/index.ts:3,6-8,31,54`; `src/index.ts:181-183`; `src/mcp/miaco-server.ts:2,109`; `src/mcp/miatel-server.ts:2,139`; `src/mcp/miawa-server.ts:2,159`; `miaco/src/commands/validate.ts:22,41,60`; `schema.ts:67`; `skill.ts:35,37` | help, banners, generated skill text | none. Ships with each package's next release. |
| package descriptions and keyword | same substitution; keyword `story-world` → `story-perspective` | `miaco/package.json:4`; `miatel/package.json:4,31`; `miawa/package.json:4` | registry metadata | next publish of `mia-co`, `miawa` |
| "which world should lead", "the world that won", "each world" | "which perspective should lead", and so on | `src/index.ts:207`; `router.ts:107,120`; `narrative/index.ts:4`; `affinity.ts:7,38,42,190` | description, comments | none |
| "three-universe" in comments | "three-perspective" | `affinity.ts:4,10`; `router.ts:4,7,35,42,138`; `tracer.ts:131`; `narrative/index.ts:5` | comments | none |

### Docs (B, C)

| current | proposed | where | migration |
|---|---|---|---|
| "the Three Universes", column "Universe" | "the Three Perspectives", column "Perspective" | `miaco/README.md:167,171` | next `mia-co` publish (npm page) |
| "The Three Universes Lens", "Ceremony World (Ava8)", "Ceremony-world perspective" | "The Three Perspectives", "ceremony perspective (Ava8)" | `miawa/README.md:1,3,9-11,70,72`; `miawa/MISSION_251231.md:9,17-19,54,56,133` | next `miawa` publish |
| `--universe story_engine`, `analyze three-universe`, "The Three Universes Lens", "Universe" column, "Story Engine World (Miette)" | `--perspective story_engine`, `analyze three-perspective`, "The Three Perspectives", "Perspective", "story-engine perspective (Miette)" | `miatel/README.md:1,3,9-11,25,49,62,64,66` | with the CLI change |
| "Three-Universe terminal agent", "Three-Universe processor", "Three-Universe awareness" | "three-perspective …" | `rispecs/pi-mono-envisionning/ENVISIONING.md:13,19,39,237,322`; `rispecs/miadi-agent-terminal-runtime/00-…master.rispec.md:42,93` (and the world forms at `:23,72,115,118`) | with Miadi's `rispecs/miadi-code/SPEC.md` rename |
| "three-universe lenses / validation / scores" | "three-perspective …" | `rispecs/relation-to-mcp-structural-thinking.kin.md:33,44,51` | none |
| `validate_three_universe` | unchanged while quoted | `rispecs/relation-to-mcp-structural-thinking.kin.md:15,24,50,61` | Follows `mcp-structural-thinking` (`src/index.ts:90` there). Its owner renames it first. |
| `analyze … three-universe` | `three-perspective` | `rispecs/miatel/ncp-reception/00-miatel-parity-master.rispec.md:25`; `rispecs/miaco/schema-command/01-ncp-retirement.rispec.md:34` | after the miatel subcommand rename |
| `universes` (coaia-narrative beat metadata key) | unchanged while quoted | `rispecs/miaco/stc-parity/00-stc-parity-master.rispec.md:341`; `07-extended-surfaces.rispec.md:20` | follows coaia-narrative (avadisabelle/coaia-narrative#56) |
| "(Engineering World)", "Story World CLI", "three-world model" | "(engineering perspective)", "story-perspective CLI", "three-perspective model" | `rispecs/mcp.rispecs.md:33-35,139,152,161`; `rispecs/miatel/README.md:5`; `rispecs/miatel/AGENTS.md:4`; `rispecs/miaco/schema-command/00-…:165`; `01-…:78`; `rispecs/miaco/decomposition-events/00-…:80`; `rispecs/borrowed_from_opencode/049-…:18`; `057-…:13`; `miaco/COMMANDS.md:201,246` | none |

## K'é and Hózhó

### Code sites

1. **`miawa/src/index.ts:90-106`, command `miawa ke`.**
   - Now: it prints "🙏 K'é - Kinship Acknowledgment" and "The Diné concept of K'é recognizes that we are all related". It then lists four acknowledgments (land, ancestors, community, future generations) and ends with "✓ K'é acknowledged. Proceed with relational awareness." It holds no state, has no side effect, and no other command or MCP tool calls it. It ships in `miawa@0.1.0` (tarball `dist/index.js:73-88`) and inside the `mia-code@0.5.0` tarball (`miawa/dist`).
   - After removal: there is no `ke` command, so `miawa ke` gets commander's unknown-command error. Nothing else in miawa changes. The README section that documents it (`miawa/README.md:82-93`) goes with it. The four acknowledgments contain no Diné term.
2. **`miawa/src/commands/circle.ts:47`, inside `miawa circle join`.**
   - Now: a comment "K'é acknowledgment before joining" sits above a printed line "Before joining, we acknowledge our kinship..." (`:48`) and a 1000 ms pause (`:49`). The command then reports "Circle not found", because join is a stub. The printed line does not name K'é.
   - After removal: the comment is gone and the output is unchanged. Whether the line and the pause stay is a separate choice.
3. **`miatel/src/commands/analyze.ts:85`, inside `miatel analyze three-universe`.**
   - Now: a placeholder row "K'é honored: --" under the ceremony heading. Nothing is computed: every row prints "--", and the command ends "Beat not found". It ships inside the `mia-code@0.5.0` tarball (`miatel/dist/commands/analyze.js`).
   - After removal: the row is dropped, and the ceremony block shows only "Sacred pause: --".

Hózhó has no code site.

### Doc and spec mentions, for William's ruling

- Current docs: `miatel/README.md:69` ("Is K'é honored?"). `miawa/README.md:78` (K'é protocol), `:79` (Hózhó coherence recovery), `:82-93` (the K'é Protocol section, `miawa ke` at `:87`). `miawa/MISSION_251231.md:62,63` (Hózhó at `:63`), `:75,132`. `rispecs/miadi-agent-terminal-runtime/00-miadi-agent-terminal-runtime-master.rispec.md:118`. `rispecs/pi-mono-envisionning/ENVISIONING.md:146` (a proposed code comment "Display K'é acknowledgment in header").
- Dated records (F, not to rewrite): `experimentations/e5672908-…--2602032055/KINSHIP_MAP.md:212,237`. `sessions/2e796493-…/analysis.md:76,82,125`. `sessions/2e796493-…/gleaming-cuddling-peach.md:195,201,211,230,372,376,388,411,457`. `sessions/2e796493-…/trinity-integration.md:706`. One excluded `.jsonl`: `.coaia/pde/de44d838-b58b-4e91-b791-dd3b0f940ed1.jsonl`.

## Keep

- **E1**: `skills/miaco-pde-inquiry-routing-local-qmd/AGENTS.md:14,16,17,21`. Tushell's, Ava's and Mia's universes are worlds their makers build, which is William's sense. The file is also a recorded dialogue. `foundations/narrative-studies-and-digital-storytelling/field.md:14` and the "storyworld" world forms are narratology's terms for a made world.
- **D**: the tide-runtime foundations packets stay until William decides D3. `foundations/terminal-workspace-orchestration/context-layer.md:55` already retires `Universe` for that layer.
- **F**: `sessions/`, `experimentations/`, `.pde/`, the excluded `.jsonl` stores, `GUILLAUME.md:54` and `STCPLAN.md:15` (both authored by the human) are history.
- **G**: the HAWK paper.
- Quoted names owned elsewhere (`validate_three_universe`, coaia-narrative's `universes`) stay until their owners rename them.

## Order and consumers

1. **avalangstack first** (another lane). `ava-langgraph-narrative-intelligence` renames `Universe`, `UniversePerspective`, `ThreeUniverseAnalysis`, `ThreeUniverseProcessor` and the `StoryBeat` fields, with deprecated aliases. `ava-langchain-narrative-tracing` renames `logThreeUniverseAnalysis`, `crossUniverseCoherence` and the `leadUniverse` payload key. mia-code cannot move `ThreeUniverseProcessor` or the enum before that, because `router.ts:19-30` imports them at runtime. mia-code also has to widen its range: `^0.1.3` excludes the 0.2.x line that is already on the registry (latest 0.2.1).
2. **mia-code-owned names can move at any time.** This covers `UNIVERSE_TO_CLI`, `CLI_TO_UNIVERSE`, `WorldCli`, `WORLD_LEXICON`, `RoutingResult.leadUniverse`, the MCP property, the miatel flag and subcommand, the labels and descriptions. The narrative module is unpublished, so its names can be renamed in place if that lands before the next `mia-code` release. The MCP property and the miatel CLI are published inside `mia-code@0.5.0`, so they need accept-both.
3. **Then `vendor.d.ts`** is updated to the new upstream surface, with the reader for old beat files (`src/index.ts:296`).
4. **Releases**: `mia-code` next minor (new names, deprecated aliases), then removal in a later minor or at 1.0. `mia-co` next patch or minor for the README, description and skill text. `miawa` next release for the description, README and the K'é decision. Removing `ke` breaks a CLI command, which 0.x semver allows in a minor.
5. **Consumers.** Miadi (`package.json:137` `mia-co ^0.18.2`, `miadi-code/package.json:50` `mia-co ^0.14.2`) and gmtermux (`package.json:29` `mia-co ^0.18.2`) depend on `mia-co` only. `mia-co` carries text, not identifiers, so they need no code change. No checkout searched (Miadi-18, coaia-narrative, medicine-wheel, mcp-structural-thinking, gmtermux, forgewright) depends on `mia-code` or `miawa`. The D and E1 foundations files are shared blobs with Miadi, so a change to one copy has to be carried to the other.
6. **Names mia-code quotes but others own**: `validate_three_universe` (mcp-structural-thinking) and `universes` (coaia-narrative). The specs follow those repos.

## Unverified

- The brief's world-form count (21 files, 44 hits) was not reproduced. The narrow regex gives 19 / 42 at HEAD (20 / 43 with `.jsonl`). The broad regex used above gives 46 / 160.
- Why the `mia-code@0.5.0` tarball has no `dist/narrative/`. `src/narrative/` existed at its gitHead `11207bc`, and `tsconfig.json` includes all of `src`. Only the absence was measured, in the fetched tarball.
- `miawa@0.1.0` names gitHead `b750300`, which is not in this clone. The published tarball was read directly instead.
- Whether persisted beats with `leadUniverse` exist on other hosts (`~/.mia-code-story/` is absent here), and whether any Langfuse traces carry `leadUniverse` or `crossUniverseCoherence`.
- The registry's `repository` fields for the two upstream packages name `avadisabelle/ava-langgraphjs` and `avadisabelle/ava-langchainjs`. The local `avadisabelle/avalangstack` checkout holds both (`graphs/narrative-intelligence`, `chains/narrative-tracing`). Which repo publishes the next version is left to the avalangstack lane.
- "multiverse" is not matched by the search rule, because "universe" is not a substring of "multiverse". Seven mia-code lines say "multiverse" without "universe": six in the D foundations, one in `STCPLAN.md:30`.
