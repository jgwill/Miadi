# medicine-wheel — "universe" survey and rename proposal

- path: `/workspace/repos/jgwill/medicine-wheel`
- remote: `git@github.com:jgwill/medicine-wheel.git`
- branch: `main`, HEAD `550b375` (2026-09-21, "cleanup, old stuff")
- worktree: 13 dirty entries before this survey (3 modified, 10 untracked). The modified files (`.coaia/jgwill-medicine-wheel.jsonl`, `STC.md`, `STCISSUE.md`) contain no hits. The counts are the same at HEAD.
- measured: 2026-09-22, read-only. Nothing in the repository was changed.
- search rule, the same as `../inventory.md`:
  `git grep -icE 'universe' -- ':!*.jsonl' ':!pnpm-lock.yaml' ':!package-lock.json' ':!tsconfig.tsbuildinfo'`
- **universe: 6 files, 15 hits** (lines). Removing the exclusions changes nothing.
- **world form: 1 file, 1 hit** (`rispecs/narrative-beats-lifecycle.spec.md:51`), with the same regex as the mia-code survey.

## Senses

| group | sense | files | hits | disposition |
|---|---|---:|---:|---|
| **A** | three readings: code (a UI string) | 1 | 1 | rename the display text |
| **B** | same sense: specs | 2 | 9 | Rename the prose. Quoted identifiers and keys owned by other repos follow those repos. |
| **C** | public doc pages | 0 | 0 | — |
| **D** | terminal grouping | 0 | 0 | — |
| **E1** | a world a creator makes | 0 | 0 | — |
| **E2** | Dramatica / NCP class | 0 | 0 | — |
| **F** | dated records | 1 | 1 | never rewrite |
| **G** | generic text: the cosmos, a figure of speech | 2 | 4 | none |
| | **total** | **6** | **15** | |

`components/workspaces-panel.tsx` "Universes" is sense A. The blurb describes the IAIP platform's "Three Universes multi-agent orchestration", which is the Mia / Miette / Ava three-reading model. The panel lists workspaces by Medicine Wheel direction, and nothing in it calls a workspace a universe, so it is not the terminal-grouping sense D.

### A

| hits | path |
|---:|---|
| 1 | `components/workspaces-panel.tsx` (line 19, the `blurb` of the `iaip` entry in `WORKSPACES`) |

### B

| hits | path |
|---:|---|
| 7 | `rispecs/KINSHIP.md` (lines 26, 49, 63, 69, 74, 100, 128) |
| 2 | `rispecs/narrative-beats-lifecycle.spec.md` (lines 51, 681) |

World form in B: `rispecs/narrative-beats-lifecycle.spec.md:51`. It quotes coaia-narrative 0.14.0's values `engineer-world / ceremony-world / story-engine-world`.

### F

| hits | path |
|---:|---|
| 1 | `.pde/2604041906--8302628d-f031-4724-b59b-4337c3e24bf0/mmot-review.md` (line 306, the MCP tool name `mino_validate_three_universe` in a 2026-04-05 review) |

### G

| hits | path |
|---:|---|
| 3 | `output/research-ontological-alignment.md` (lines 89, 253, 348: "the more-than-human universe" in Wilson's "cosmos" relation, meaning the cosmos itself) |
| 1 | `docs/codedocs/architecture.md` (line 105: "instead of defining a separate universe", a figure of speech) |

## Outward surfaces

- **Published package `@medicine-wheel/app` 0.15.2** (registry gitHead `b6bb586`, an ancestor of HEAD). Its `files` includes `components/**/*`, and the string "Three Universes multi-agent orchestration" is at `components/workspaces-panel.tsx:19` in that commit. It renders in the workspaces panel (`components/navigation.tsx:8` imports `WORKSPACES`). It is display text in a `blurb` field, not a key.
- Exported types: none carry the term.
- CLI output strings (`mw`, `mwsrv`): none.
- HTTP routes and MCP tools: none. `mino_validate_three_universe` appears only in the F record.
- Persisted keys: none. The local `.mw/store` files and the package sources under `src/*/src` contain no "universe" (checked with `grep -ri`).

## Proposed renames

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| "Three Universes multi-agent orchestration" | "Three-perspective multi-agent orchestration" | `components/workspaces-panel.tsx:19` | UI text in `@medicine-wheel/app` | None needed. It ships at the next app release. It should match the wording jgwill/iaip uses for itself. |
| "Three-Universe Terminal" (diagram) | "Three-Perspective Terminal" | `rispecs/KINSHIP.md:26` | spec prose | none |
| "the battle-tested Three-Universe terminal agent" | "the three-perspective terminal agent" | `rispecs/KINSHIP.md:49` | spec prose | none |
| "Three-Universe perspective analysis" | "three-perspective analysis" | `rispecs/KINSHIP.md:63` | spec prose | none |
| "operates the Three-Universe processor (Engineer/Ceremony/Story)" | "operates the three-perspective processor (engineer / ceremony / story)" | `rispecs/KINSHIP.md:69` | spec prose | none |
| `ThreeUniverseProcessor` (quoted) | `ThreePerspectiveProcessor` | `rispecs/KINSHIP.md:69,128` | quoted upstream identifier | after `ava-langgraph-narrative-intelligence` renames it |
| "persists Three-Universe state" | "persists three-perspective state" | `rispecs/KINSHIP.md:74` | spec prose | none |
| "**Three-Universe coherence** — The Engineer/Ceremony/Story universe model" | "**Three-perspective coherence** — the engineer / ceremony / story perspective model" | `rispecs/KINSHIP.md:100` | spec prose | none |
| `universes` across `engineer-world / ceremony-world / story-engine-world` | unchanged. When coaia-narrative renames the key and values, add the new names beside the old. | `rispecs/narrative-beats-lifecycle.spec.md:51` | quote of coaia-narrative 0.14.0's persisted key and values | follows avadisabelle/coaia-narrative#56. The sentence describes version 0.14.0 and stays true for it. |
| "multi-universe perspectives" | "multiple perspectives" | `rispecs/narrative-beats-lifecycle.spec.md:681` | spec prose | none |

## K'é and Hózhó

### Code sites

None. No file outside `.pde/` mentions K'é or Hózhó.

### Doc and spec mentions, for William's ruling

- `.pde/2604041906--8302628d-f031-4724-b59b-4337c3e24bf0/deep-search/ds1-wilson-relational-ontology.md:80`: a dated deep-search record. It cites a 2024 Preprints.org paper that names "Navajo (Hózhó — harmony)" as a design principle for AI governance. It is a citation, and no program uses it.

## Keep

- **G**: `output/research-ontological-alignment.md:89,253,348` mean the cosmos (Wilson's "cosmos" relation). `docs/codedocs/architecture.md:105` is a figure of speech. Neither is the three-reading sense.
- **F**: `.pde/2604041906--…/mmot-review.md:306` is a record.
- `rispecs/narrative-beats-lifecycle.spec.md:51` keeps coaia-narrative's `universes` key and `*-world` values as long as it describes coaia-narrative 0.14.0.

## Order and consumers

1. Nothing in medicine-wheel code depends on the term. The B hits describe other repos: miadi-code (Miadi), avalangstack, coaia-narrative. The prose can change in the same pass as Miadi's group B (migration step 1 in `../synthesis.md`).
2. The quoted `ThreeUniverseProcessor` changes after avalangstack. The quoted `universes` key changes after coaia-narrative.
3. The panel blurb follows jgwill/iaip's own wording and ships with the next `@medicine-wheel/app` release. It reaches whoever runs that package.
4. **Name clash to settle before any three-reading field reaches the wheel.** `perspective` is already a required key with a different meaning here. It is the schema version of a plan-perspective record, with the value `1`. It appears in `src/storage-provider/src/interface.ts:133` (`PlanPerspectiveRecord.perspective: 1`, published in `@medicine-wheel/storage-provider` 0.15.2), `mcp/src/tools/plan-perspectives.ts:12,136` (required in the MCP tool schema), `mcp/src/http-store.ts:150`, `mcp/src/jsonl-store.ts:170`, and `app/api/plan-perspectives/route.ts:95-96` ("Plan Perspective record requires perspective: 1"). `PlanPerspective*` types and the `/api/plan-perspectives` route also name a plan-insight concept. So any Miadi or coaia-narrative record written to the wheel must not carry the three-reading value in a top-level key called `perspective`. Use `lead_perspective` or `perspective_type`.

## Unverified

- Whether jgwill/iaip still calls its model "Three Universes". That repo was not surveyed.
- Whether the ilex wheel runs `@medicine-wheel/app` (and so shows the blurb) or only the storage and MCP packages.
- Two untracked generated files, `.miadi/rispecs/full/all.md` and `.miadi/rispecs/per-subfolder/_root.md`, carry 9 hits each. They were built by `@miadi/rispecs-builder@0.1.0` on 2026-08-26 from `rispecs/` and say "do not hand-edit". They are not counted above. A rebuild after the spec edits updates them.
