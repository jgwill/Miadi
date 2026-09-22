# mcp-structural-thinking — "universe" survey and rename proposal

- Path: `/a/src/mcp-structural-thinking`, a subfolder of the monorepo `/a/src`
- Remote: `git@github.com:jgwill/src.git`, branch `main`, HEAD `652af2b`. The monorepo has 751 unrelated dirty entries. None were touched.
- Folder history: one commit, `0e91a0e` 2026-03-31 "imported jgwill/src#417".
- Measured: 2026-09-22, read-only. Nothing was changed.
- Package: `mcp-structural-thinking` 1.0.0 in `package.json`. **Not on the npm registry** (`npm view` returns 404). `dist/` and `node_modules/` are gitignored (`mcp-structural-thinking/.gitignore:1-2`).
- Counts ("hits" are matching lines, as in `../inventory.md`):
  - "universe": **9 files, 42 lines**, tracked files. The working tree and HEAD agree for tracked files.
  - world form: **0**.
  - untracked in the folder, outside the count: `rispecs/` (9 files, 66 lines) and `STUDY_REPORT.md` (24 lines), both dated 2026-03-31. See Unverified.

```bash
git -C /a/src grep -ic universe -- mcp-structural-thinking
git -C /a/src grep -icE "engineer[_ -]?world|engineer's world|ceremony[_ -]?world|story[_ -]?engine[_ -]?world|three[_ -]?world" -- mcp-structural-thinking
```

## Senses

This package has the same sense as A, with a different set of values. The three readings of one text are the voices
**Mia** (technical), **Miette** (narrative) and **Ava** (relational), not `engineer` / `ceremony` / `story_engine`.
The ruling still covers it, because none of the three cases that keep "universe" applies: a created world, Dramatica's
class, a dated record.

| code | sense | files | hits | disposition |
|---|---|---:|---:|---|
| A | three readings of one text: code, MCP tool, resource and prompt text | 7 | 38 | rename. The MCP tool keeps a deprecated alias |
| B | same sense: README and package description | 2 | 4 | rename with the code |
| C, D, E1, E2, F, G | none | 0 | 0 | none |
| | **total** | 9 | **42** | |

### A — code

| hits | path |
|---:|---|
| 8 | `src/tools/three-universe-validator.ts` |
| 7 | `src/tools/pde-chart-creator.ts` |
| 6 | `src/resources/structural-thinking-guide.ts` |
| 6 | `src/index.ts` |
| 5 | `src/types.ts` |
| 4 | `src/tools/structural-observation.ts` |
| 2 | `src/prompts/structural-thinking-prompts.ts` |

### B — docs and manifest

| hits | path |
|---:|---|
| 3 | `README.md` |
| 1 | `package.json` |

## Outward surfaces

The package is not published, so its surfaces reach only hosts that run it from this checkout. None of the MCP configs
under Miadi `etc/` registers it, and `~/.claude.json` on this host does not name it. `/a/src/.mcp.json` does not exist.

1. **MCP tool `validate_three_universe`**: `src/index.ts:89-104`. The description at `:91` reads "Run three-universe
   validation (Mia/Technical, Miette/Narrative, Ava/Relational) … Returns per-universe scores". The input schema is
   `{ text: string }` (`:92-93`). The output is `ThreeUniverseValidation` `{ mia, miette, ava, consensus, discrepancies }`
   (`src/types.ts:26-44`). None of its output keys contains the word.
2. **MCP tool `create_chart_with_pde`**: `src/index.ts:106-123`. The description at `:108` says "runs three-universe
   validation". The input is `{ desired_outcome, current_reality, action_steps? }`. The output `PDEValidatedChart`
   carries the key `three_universe_consensus` (`src/types.ts:63`, set at `src/tools/pde-chart-creator.ts:68`) and
   questions with a `universe` key (`pde-chart-creator.ts:38,47,56`).
3. **MCP tools `structural_thinking_observe` (`src/index.ts:26`) and `ask_structural_question` (`:43`)** return
   `StructuralQuestion` objects whose key `universe: 'mia' | 'miette' | 'ava'` is set at
   `src/tools/structural-observation.ts:17,30,48,63` (type `src/types.ts:16`).
4. **MCP resource `structural-thinking://question-types`** (`src/index.ts:189`) returns JSON with `universe` keys,
   including the value `'cross-universe'` (`src/resources/structural-thinking-guide.ts:47,53,59,65`).
   **`structural-thinking://pde-template`** (`src/index.ts:177`) returns the comment "Cross-universe: Where do the
   lenses conflict?" (`structural-thinking-guide.ts:36`).
5. **MCP prompt `validate_structural_tension_chart`** (`src/index.ts:217`): description
   `src/prompts/structural-thinking-prompts.ts:38` ("three-universe lenses"), template line `:71` ("Do all three
   universes agree?").
6. **Persisted keys**: none. The server keeps no state. `coaia-narrative/rispecs/relation-to-mcp-structural-thinking.kin.md:48`
   says `three_universe_consensus` would be "Stored as entity metadata". No code in coaia-narrative writes it
   (`git grep three_universe_consensus` in its `src/` returns 0).
7. **Generated guidance files**: none in this folder.
8. **Package metadata**: `package.json:4` description ("three-universe validation"). `README.md:12,25,51`.

## Proposed renames

Naming follows `../synthesis.md` D1. The values `mia`, `miette`, `ava` stay.

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| `validate_three_universe` | `validate_three_perspective` | `src/index.ts:89-104` | MCP tool | register both names on the same handler. The old name's description starts "Deprecated: use validate_three_perspective". Remove the alias in the next major version |
| `validateThreeUniverse` | `validateThreePerspective` | `src/tools/three-universe-validator.ts:104`, `src/index.ts:12,96`, `src/tools/pde-chart-creator.ts:6,61` | function | direct. Unpublished, with no importer outside the folder |
| `ThreeUniverseValidation` | `ThreePerspectiveValidation` | `src/types.ts:26,64`, `src/tools/three-universe-validator.ts:4,7,39,68,104` | type | direct |
| `UniverseLens` | `PerspectiveType` | `src/types.ts:8,16` | type | direct. D1 maps `UniverseType` to `PerspectiveType`, and this is the same kind of type. "Lens" is dropped because D1 notes that a lens implies write-back |
| key `universe` on `StructuralQuestion` | `perspective` | `src/types.ts:16`, `src/tools/structural-observation.ts:17,30,48,63`, `src/tools/pde-chart-creator.ts:38,47,56` | MCP output key | direct, since no reader was found. If William wants a transition, emit both keys for one version (Q6) |
| key `universe` in the question-types resource | `perspective` | `src/resources/structural-thinking-guide.ts:47,53,59,65` | MCP resource key | same as the row above |
| value `'cross-universe'` | `'cross-perspective'` | `src/resources/structural-thinking-guide.ts:65` | resource value | direct |
| key `three_universe_consensus` | `three_perspective_consensus` | `src/types.ts:63`, `src/tools/pde-chart-creator.ts:68` | MCP output key | same as the `universe` key (Q6) |
| `src/tools/three-universe-validator.ts` | `src/tools/three-perspective-validator.ts` | the file. Imports at `src/index.ts:12` and `src/tools/pde-chart-creator.ts:6` | file name | `git mv` in a commit limited to `mcp-structural-thinking/` |
| "three-universe", "per-universe", "Cross-universe", "three universes" | "three-perspective", "per-perspective", "Cross-perspective", "three perspectives" | `src/index.ts:4,91,108`, `src/prompts/structural-thinking-prompts.ts:38,71`, `src/resources/structural-thinking-guide.ts:4,36`, `src/tools/three-universe-validator.ts:1,2,111`, `src/tools/pde-chart-creator.ts:60` | tool, prompt and resource text, comments | direct |
| package description and README | "three-perspective validation" | `package.json:4`, `README.md:12,25,51` | manifest and docs | direct |

The prompt name `validate_structural_tension_chart` does not contain the word and stays.

## K'é and Hózhó

None. No tracked or untracked file in the folder contains K'é, Hózhó, SNBH or their expansions. The relational voice
here is Ava ("Relational Accountability", `src/prompts/structural-thinking-prompts.ts`), with no Diné names. No
test exists in the folder, so none would change.

## Keep

Nothing in the tracked files. All 42 lines are the three-readings sense. `dist/` is build output and follows the
source on the next `npm run build`.

## Order and consumers

1. Rename here first, with the `validate_three_universe` alias. This package defines the key
   `three_universe_consensus` that the kin documents cite.
2. Commit only `mcp-structural-thinking/` paths. The monorepo carries 751 unrelated dirty entries. Rebuild `dist/`.
3. Downstream documents follow. None of them is code:
   - avadisabelle/coaia-narrative: `rispecs/relation-to-mcp-structural-thinking.kin.md:16,29,33,48,58` (covered in `coaia-narrative.md`)
   - jgwill/src: `coaia-planning/rispecs/relation-to-mcp-structural-thinking.kin.md:21,22,39,48` (line 48 names the tool `validate_three_universe`), and `coaia-pde/rispecs/relation-to-mcp-structural-thinking.kin.md:20,35`
   - jgwill/src reports: `coaia-pde/STUDY_REPORT.md` (3 lines) and `coaia-planning/COMPREHENSIVE_REPORT.md` (2 lines). Treat them as F unless their owner says otherwise.
4. jgwill/Miadi has no code or spec that calls these tool names or keys. Its mentions name only the package
   (`rispecs/miadi-code/pde/pde-structural-thinking-automation.rispec.md:25`,
   `archives/rispecs/skills/pde-review-companion/SKILL-v2-evolution.md:20`). Nothing in Miadi follows from this rename.

### Questions for William

- **Q6**: rename the output keys `universe` and `three_universe_consensus` directly, or emit old and new keys together
  for one version? No reader was found, so the direct rename is proposed.
- **Q7**: the untracked `rispecs/` and `STUDY_REPORT.md` (group `jgi`, 2026-03-31). Commit them with the new terms,
  or leave them to their owner?

## Unverified

- The untracked files were counted and not classified line by line. Their forms: `three-universe` (16),
  `validate_three_universe` (12), `ThreeUniverseValidation` (11), `Cross-universe` (9), `UniverseLens` (5),
  `three_universe_consensus` (4), and the file name `rispecs/three-universe-validation.spec.md`. They describe this
  package, so they would take the same renames.
- Hosts outside gaia that register this server from a checkout. Only this host's configs were read.
- The sibling kin documents and reports in jgwill/src were searched only for "universe". They were not read in full.
