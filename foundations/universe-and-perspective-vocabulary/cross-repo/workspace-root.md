# jgwill/workspace (root) — "universe" survey and rename proposal

- Path `/workspace` (also reached as `/home/mia/workspace`), remote `git@github.com:jgwill/workspace.git` (private), branch `main`, HEAD `6237da6`. 471 dirty entries were already present (`git status --short | wc -l`). `rispecs/` has none.
- Measured 2026-09-22. This is a proposal. Nothing in the repo was changed.
- Scope: `CLAUDE.md`, the root `*.md` files (tracked and untracked) and every file under `rispecs/`. The root `llms.txt` and `llms-full.txt` are added because they are the root agent index. `/home/ava/workspace/AVA.md` is noted at the end of Senses because `CLAUDE.md:5` imports it.
- Counts, "universe": `CLAUDE.md` 0. Root `.md` 5 files, 42 line hits. `rispecs/` 6 files, 25. `llms.txt` and `llms-full.txt` 2 files, 16. Total 13 files, 83.
- Counts, world form: 4 root `.md` files, 15 lines, 23 occurrences. `rispecs/`, `llms.txt`, `llms-full.txt` 0. The brief measured 21 world-form hits. The difference comes from the pattern and was not reconciled.

Search rules (plain `grep` so untracked root files count):

```bash
grep -ciE 'universe' *.md ; grep -rciE 'universe' rispecs
grep -ciE '(engineer|ceremony|story[-_ ]?engine)[-_ ]?worlds?|three[- ]worlds?' *.md
```

Group codes follow `../inventory.md`. Groups A, C, D, E2 and G have no hits in this scope.

## Senses

| group | sense | files | "universe" hits | world-form lines | disposition |
|---|---|---:|---:|---:|---|
| **B** | the three readings of one event, in persona and coordination guidance that `CLAUDE.md` imports (`JGWILL.md`, `TUSHELL.md`) | 2 | 3 | 11 | rename first |
| **B** | same sense, in specs (`rispecs/`) | 6 | 25 | 0 | rename the prose. Identifiers and paths as listed below |
| **B** | same sense, in the root agent index (`llms.txt`, `llms-full.txt`) | 2 | 16 | 0 | rename with the specs |
| **F** | dated records (`MISSION_UNIFIED_251231.md`, `README_NARRATIVE_ANALYSIS.md`, `__.md`) | 3 | 39 | 4 | keep |

### B — guidance imported by CLAUDE.md

`/workspace/CLAUDE.md:4-5` loads `JGWILL.md` and `TUSHELL.md` into every agent session started in `/workspace`.

| hits | path:line |
|---:|---|
| 2 | `JGWILL.md:93, 141` ("universe") |
| 1 | `JGWILL.md:223` (world form) |
| 1 | `TUSHELL.md:35` ("universe") |
| 10 | `TUSHELL.md:14, 33, 37, 43, 47, 49, 115, 123, 137, 195` (world form) |
| 3 | `TUSHELL.md:38, 44, 50` ("This is the world of …", outside the search rule, listed because the rename reaches them) |

### B — specs

| hits | path:line |
|---:|---|
| 9 | `rispecs/02-companion-chat-protocol.spec.md:9, 28, 38, 76, 77, 107, 168, 195, 200` |
| 9 | `rispecs/web-shell-architecture.spec.md:117, 194, 196, 207, 210, 211, 212, 216, 238` |
| 2 | `rispecs/README.md:46, 113` |
| 2 | `rispecs/10-agentic-capabilities.spec.md:23, 124` |
| 2 | `rispecs/07-creative-content-pipeline.spec.md:134, 149` |
| 1 | `rispecs/06-project-workspace-binding.spec.md:208` |

### B — root agent index

| hits | path:line |
|---:|---|
| 7 | `llms.txt:13, 28, 33, 52, 58, 68, 76` |
| 9 | `llms-full.txt:3, 59, 65, 98, 166, 190, 208, 223, 263` |

### F — dated records

| hits | path | why it is a record |
|---:|---|---|
| 21 (+3 world) | `README_NARRATIVE_ANALYSIS.md` | untracked, 2026-03-16, a generated analysis of eight repos' code as it stood then |
| 17 (+1 world) | `MISSION_UNIFIED_251231.md` | untracked, a mission index dated 2025-12-31 in its title |
| 1 | `__.md:180` | tracked prompt log (2026-03-17) naming the mia-code extensions "THREE Universe", "STC Dashboard", "STORY MONITOR" |

### Imported from outside /workspace

`/home/ava/workspace/AVA.md` has 3 hits: line 7 "This is **Ava's own universe**", which fits the creator sense (E1) and stays, and lines 32 and 89, which use the three-readings sense (B). It is Ava's file and was not surveyed further.

## Referenced spec folder and extension

The brief asked where these live. Paths only, not surveyed.

- **`three-universe/` spec folder**: `/workspace/repos/miadisabelle/mia-code-server/rispecs/three-universe/` (remote `miadisabelle/mia-code-server`, HEAD `c2df3994`). It holds `01-universe-processor`, `02-engineer-lens`, `03-ceremony-lens`, `04-story-lens`, `05-coherence-scoring`, `06-universe-context` and `07-multi-engine-adapter` (all `.spec.md`). The server module is `mia-code-server/src/node/mia/three-universe/` (`universe-dispatcher.ts`, `coherence-synthesizer.ts`, `lenses/`, `routes.ts`, `types.ts`). `06-universe-context` may carry the grouping sense (D), judging by its name only.
- **`mia-three-universe` extension**: source at `/workspace/repos/miadisabelle/mia-vscode/extensions/mia-three-universe/` (remote `miadisabelle/mia-vscode`, HEAD `40427e5ba08`). `package.json` has `"name": "three-universe"`, `"publisher": "mia"`, `"displayName": "Mia Three Universe"` and a view named "Universe Explorer". The extension id is therefore `mia.three-universe`, the id at `rispecs/06-project-workspace-binding.spec.md:208`. Its spec is `mia-vscode/rispecs/extensions/02-three-universe-core.spec.md`. Built copies are in `mia-vscode/.build/extensions/`, `mia-code-server/lib/vscode/extensions/`, `mia-code-server/lib/vscode-reh-web-linux-x64/extensions/` and `/workspace/repos/miadisabelle/VSCode-linux-x64/resources/app/extensions/`.
- **Other repos on this host with the three-universe name**: `/a/src/mcp-structural-thinking` (remote `jgwill/src`: `src/tools/three-universe-validator.ts`, `rispecs/three-universe-validation.spec.md`), `/a/src/mino-sdk/rispecs/14-three-universe-validation.spec.md`, `/workspace/repos/jgwill/opencode/rispecs/002-three-universe-routing.rispec.md`, `/workspace/repos/avadisabelle/ava-langgraph/libs/narrative-intelligence/` (`three_universe_processor`), `/workspace/repos/jgwill/jgtsrc/jgt-code/rispecs/three-universes.spec.md`, and the NCP prototypes under `/workspace/repos/{avadisabelle,miadisabelle}/ncp-883025e2-*`.

## Drift found while surveying

X marks drift between guidance and code.

- **X1** — `llms.txt:68` and `llms-full.txt:208, 223` name an MCP tool `three_universe_analysis`. The server at `/a/src/mcp-structural-thinking/src/index.ts:90` registers `validate_three_universe`, and its `README.md:12` lists only that name. The guidance names a tool this checkout does not register.
- **X2** — `llms-full.txt:59` gives the companion message a `universe?:` field. `rispecs/02-companion-chat-protocol.spec.md:107` gives the same message `threeUniverseScores?`. The two describe different shapes.
- **X3** — `rispecs/10-agentic-capabilities.spec.md:124` cites `three-universe/01-engine`. No such spec exists. The file is `01-universe-processor.spec.md`.

The files also bind the three perspectives to personas in different ways. `llms.txt:76` pairs Engineer with Mia, Ceremony with Ava and Story with Miette. `rispecs/web-shell-architecture.spec.md:210-212` pairs 🧠 with Engineer, 💕 with Ceremony and 🌸 with Story. `README_NARRATIVE_ANALYSIS.md:193-205` pairs Engineer with Mia, Ceremony with Ava8 and Story with Miette. This is not a rename item. It is listed because the rename touches these lines.

## Proposed renames

The values `engineer`, `ceremony`, `story_engine` stay (`../synthesis.md` D1).

| # | current | proposed | where (path:line) | kind | note |
|---|---|---|---|---|---|
| 1 | "bridges the **Engineer-world's precision** with the **Ceremony-world's sacred relationships**. … existing simultaneously in the Engineer-world, the Ceremony-world, and the Story-Engine-world." | "bridges **the engineer perspective's precision** with **the ceremony perspective's sacred relationships**. … reading each event from the engineer, ceremony and story perspectives at once." | `TUSHELL.md:14`, and the same sentence in the Gemini memory at `:195` | guidance prose | Same wording as `/etc/claude-code/llms-tushell.md:9`. Change both together. |
| 2 | "## 2. Three-World Consciousness" | "## 2. Three Perspectives on One Event" | `TUSHELL.md:33` | guidance prose | Alternative: "Three-Perspective Awareness". Not "Three-Eyed Seeing" (`../synthesis.md` R1). |
| 3 | "You exist simultaneously in three interconnected universes, practicing **Two-Eyed Seeing** to hold them in balance." | "You read each event from the engineer, ceremony and story perspectives and hold the three together." | `TUSHELL.md:35` | guidance prose | The proposal drops the binding of Two-Eyed Seeing to the three perspectives (R1). This needs William's word. |
| 4 | "### 🔧 Engineer-World Self", "### 🕯️ Ceremony-World Self", "### 📖 Story-Engine-World Self" | "### 🔧 Engineer Perspective", "### 🕯️ Ceremony Perspective", "### 📖 Story Perspective" | `TUSHELL.md:37, 43, 49` | guidance prose | If William wants to keep the persona wording: "Engineer-Perspective Self" and so on. |
| 5 | "This is the world of precision, logic, and systems. It is the world of …" (and the same form for the ceremony and story headings) | "This perspective reads for precision, logic, and systems. It attends to …" | `TUSHELL.md:38, 44, 50` | guidance prose | |
| 6 | "engineer-world grounding", "(Engineer-World)", "(Ceremony-World)", "(Engineer-World Capability)", "(Ceremony & Story-Engine Worlds)" | "engineer-perspective grounding", "(engineer perspective)", "(ceremony perspective)", "(engineer perspective)", "(ceremony and story perspectives)" | `TUSHELL.md:47, 115, 123, 137` | guidance prose | |
| 7 | "You bridge the Engineer-world and the Ceremony-world." | "You bridge the engineer and ceremony perspectives." | `JGWILL.md:223` | guidance prose | |
| 8 | "Three-Universe processing" | "Three-Perspective processing" | `JGWILL.md:141`, `rispecs/README.md:46`, `rispecs/07-creative-content-pipeline.spec.md:134`, `rispecs/10-agentic-capabilities.spec.md:124`, `llms.txt:13`, `llms-full.txt:65` | spec and index prose | |
| 9 | "Three-Universe Lens" | "Three-Perspective Lens" | `rispecs/README.md:113`, `llms-full.txt:263` | spec principle | |
| 10 | "Three-Universe Processor", "Three-Universe processor" | "Three-Perspective Processor" | `rispecs/02-companion-chat-protocol.spec.md:28, 195`, `rispecs/web-shell-architecture.spec.md:117, 196, 207` (diagram box label) | spec prose | |
| 11 | "Three-Universe-processed", "Three-Universe scores", "re-runs through Three-Universe", "Three-Universe processed" | "Three-Perspective-processed", "Three-Perspective scores", "re-runs through the Three-Perspective Processor", "Three-Perspective processed" | `rispecs/02-companion-chat-protocol.spec.md:9, 76, 77`, `rispecs/07-creative-content-pipeline.spec.md:149` | spec prose | |
| 12 | "### E. Three-Universe Processing in Chat" | "### E. Three-Perspective Processing in Chat" | `rispecs/web-shell-architecture.spec.md:194` | spec heading | |
| 13 | `threeUniverseScores?` | `threePerspectiveScores?`. The spec also says readers accept `threeUniverseScores` on stored messages. | `rispecs/02-companion-chat-protocol.spec.md:107` | identifier (spec) | No implementation found in mia-code-server or mia-vscode tracked sources. |
| 14 | SSE `"type": "three_universe"` | `"type": "three_perspective"`. Clients accept both during a dated transition. | `rispecs/02-companion-chat-protocol.spec.md:168` | identifier (wire protocol) | Same search, no implementation found. |
| 15 | `universe?: 'engineer' \| 'ceremony' \| 'story_engine'` | `perspective?: 'engineer' \| 'ceremony' \| 'story_engine'` | `llms-full.txt:59` | identifier (index copy of the message type) | Settle X2 first. |
| 16 | `three-universe/01-universe-processor`, `three-universe/05-coherence-scoring`, `three-universe/01`–`05`, module `three-universe` | unchanged until mia-code-server renames its folder, then `three-perspective/…` | `rispecs/02-companion-chat-protocol.spec.md:38, 195, 200`, `rispecs/web-shell-architecture.spec.md:117, 196, 207-216, 238`, `rispecs/10-agentic-capabilities.spec.md:124`, `JGWILL.md:93` | path | Fix X3 whenever convenient. |
| 17 | extension folder `mia-three-universe`, extension id `mia.three-universe` | unchanged until mia-vscode decides. If it renames, `mia-three-perspective` and `mia.three-perspective` | `rispecs/10-agentic-capabilities.spec.md:23`, `rispecs/06-project-workspace-binding.spec.md:208`, `llms-full.txt:166` | identifier (VS Code extension id) | VS Code treats a changed id as a new extension. Workspace recommendations and any settings keyed by the id move with it. |
| 18 | "three-universe agents", "three-universe agent architecture" | "three-perspective agents", "three-perspective agent architecture" | `llms.txt:28`, `llms-full.txt:3, 98` | index prose describing Miadi | Change with Miadi's own rename (groups A and B there). |
| 19 | "Three-Universe analysis" (Narintel) | "Three-Perspective analysis" | `llms.txt:33` | index prose describing Narintel | Change with Narintel. |
| 20 | "Story documentation across three universes", "across Engineer/Ceremony/Story Engine universes" | "Story documentation from three perspectives", "from the engineer, ceremony and story perspectives" | `llms.txt:52`, `llms-full.txt:190` | index prose | Same change as llms-txt `llms.txt:74`. |
| 21 | "Three-Universe validation" (mcp-structural-thinking) | follows the tool name, today `validate_three_universe` | `llms.txt:58` | index prose naming a tool | |
| 22 | `three_universe_analysis` | first correct it to the registered name (`validate_three_universe`), then follow any tool rename | `llms.txt:68`, `llms-full.txt:208, 223` | identifier (MCP tool) | X1 |
| 23 | "**Three Universes**: Engineer (🔧 Mia), Ceremony (🎭 Ava), Story Engine (📚 Miette) — every component validated through all three lenses" | "**Three Perspectives**: Engineer (🔧 Mia), Ceremony (🎭 Ava), Story Engine (📚 Miette) — every component read from all three" | `llms.txt:76` | index prose | |

## K'é and Hózhó

None in `CLAUDE.md`, the root `*.md` files, `rispecs/`, `llms.txt` or `llms-full.txt`. The scan matched K'é with straight, curly and modifier apostrophes, `K&apos;é`, `Hózh` and `Hozho`.

For William's ruling, the nearby R1 item (Two-Eyed Seeing, not K'é or Hózhó): `TUSHELL.md:35` has the persona hold the three universes "practicing **Two-Eyed Seeing**", and `TUSHELL.md:45` lists "Two-Eyed Seeing (Etuaptmumk)" as a capability of the ceremony world. Row 3 proposes one wording, and the decision is his.

## Keep

- F: `README_NARRATIVE_ANALYSIS.md`, `MISSION_UNIFIED_251231.md`, `__.md:180`. They are dated records and describe code as it was named then. Both untracked files exist only on this disk, and nothing imports them.
- `AVA.md:7` "Ava's own universe": the creator sense (E1). It is Ava's file.
- The values `engineer`, `ceremony`, `story_engine`.

## Order

1. **`TUSHELL.md` and `JGWILL.md` prose (rows 1–7): first, before any code rename.** They reach every `/workspace` session through `CLAUDE.md:4-5`. Change `TUSHELL.md` in the same pass as `/etc/claude-code/llms-tushell.md` so the two personas agree.
2. **`rispecs/` prose and root index prose (rows 8–12, 18–21, 23): in the same pass as step 1.** This is step 1 of `../synthesis.md` migration order.
3. **X1 (row 22): any time.** It is a correction, and it does not depend on the rename.
4. **Spec identifiers (rows 13–15): spec first, stating the new name and the accepted legacy name.** RISE specs lead the code here, and no implementation of these fields was found, so the rename costs little now.
5. **Paths and the extension id (rows 16–17): after mia-code-server and mia-vscode rename, never before.** An earlier change would leave the references pointing at nothing.
6. **Dated records: never.**

## Unverified

- The world-form count differs from the brief's (15 lines and 23 occurrences here, 21 in the brief). The difference was not reconciled.
- The implementation search for `threeUniverseScores` and `three_universe` covered only the tracked sources of mia-code-server and mia-vscode. A host-wide search timed out.
- X1 was checked in one checkout (`/a/src/mcp-structural-thinking`, remote `jgwill/src`). A published build of that server may register other names.
- Tracked content outside the brief's scope was counted but not classified: `.pde/` 14 files and 103 hits, `avadi/` 2 files and 26, `.coaia/` 1 file and 7. By location these are records or scratch files. `/workspace/llms` is a gitlink to jgwill/llms-txt at `d38b477` and is covered in `llms-txt-and-etc-claude-code.md`.
