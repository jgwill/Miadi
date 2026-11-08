# coaia-narrative — "universe" survey and rename proposal

- Path: `/a/src/coaia-narrative`
- Remote: `git@github.com:avadisabelle/coaia-narrative.git`, branch `main`, HEAD `d72fa3c`
- Measured: 2026-09-22, read-only. Nothing in the repository was changed.
- Published: npm `coaia-narrative` 0.16.2 (`latest`), an MCP server plus the `cnarrative` CLI.
- Counts ("hits" are matching lines, as in `../inventory.md`):
  - "universe": **43 files, 246 lines** in the working tree, `*.jsonl` excluded. At HEAD it is 42 files and 243
    lines. The 3 extra lines are the uncommitted edit to `STCISSUE.md` (the avadisabelle/coaia-narrative#56 mirror), which this lane did not make.
  - world form: **21 files, 216 lines**.
  - both together: 45 files, 439 lines. Two tracked `.jsonl` records add 4 lines outside the count (group F).

```bash
git grep -ic universe -- ':!*.jsonl'
git grep -icE "engineer[_ -]?world|engineer's world|ceremony[_ -]?world|story[_ -]?engine[_ -]?world|three[_ -]?world" -- ':!*.jsonl'
```

The world pattern also matches camelCase identifiers (`ceremonyWorld`, `storyEngineWorld`). It does not match
"storyworld" or "universal" (`Universal_Accountability_Witness` in `handlers/ceremony-world-assessment.ts:231` is not a hit).

## Senses

Group codes follow `../inventory.md`. One code is new here:

- **H** stands for the `universes` field described as fictional timelines. It is E1 wording ("universe/timeline
  identifiers", `main_timeline`, `alternate_universe`, "In-universe timestamp") attached to the key that every
  writer in code fills with perspective values. The schema pass that wrote it landed on 2026-02-13 (`be2904d`). The field
  itself dates from 2025-12-13 (`b241c85`, issue avadisabelle/coaia-narrative#1) and has carried `engineer-world` / `ceremony-world` /
  `story-engine-world` since then.

| code | sense | files | universe lines | world-form lines | disposition |
|---|---|---:|---:|---:|---|
| A | three readings of one event: code and machine contracts | 22 | 75 | 143 | rename, with accept-both on the published surfaces |
| B | same sense: specs, READMEs, agent guidance | 14 | 65 | 37 | rename with the code, then regenerate `llms-full.txt` |
| C | public doc pages | 0 | 0 | 0 | none here. The README is the npm page and is listed under B |
| D | terminal grouping | 0 | 0 | 0 | none |
| E1 | a world a creator makes | 0 | 0 | 0 | only as H, and inside F records |
| E2 | Dramatica class | 0 | 0 | 0 | none |
| H | `universes` documented as fictional timelines | 8 | 34 | 0 | William decides (Q2) |
| F | dated records | 7 | 72 | 36 | never rewrite |
| G | external or generic | 0 | 0 | 0 | none |
| | **total** | 43 / 21 | **246** | **216** | |

Six files are split across groups, so the file column sums to more than 43: `llms-full.txt` (B, H),
`RELATIONAL_PROTOCOL_MAP.md` (B, F: line 6 is William's status note) and the four data-model schema files (A for
the key line, H for the description lines).

### A — code and machine contracts

| universe | world | path | in npm tarball |
|---:|---:|---|---|
| 20 | 35 | `handlers/__tests__/three-universe-integration.test.ts` | no |
| 10 | 47 | `handlers/push-event-handler.ts` | no |
| 9 | 10 | `generated-llm-guidance.ts` | yes (`dist/`) |
| 5 | 2 | `src/tool-definitions.ts` | yes |
| 4 | 1 | `src/graph-manager.ts` | yes |
| 4 | 0 | `src/tool-handlers.ts` | yes |
| 3 | 1 | `schema/tools/narrative/create_narrative_beat.json` | yes |
| 3 | 1 | `schema/tools/narrative/create_narrative_beat.yaml` | yes |
| 3 | 0 | `markdown-export.ts` | yes |
| 2 | 7 | `handlers/story-engine-world-generator.ts` | no |
| 2 | 4 | `src/skill.ts` | yes |
| 2 | 0 | `cli.ts` | yes |
| 1 | 23 | `handlers/issues-event-handler.ts` | no |
| 1 | 0 | `index.ts` | yes |
| 1 | 0 | `schema/data-model-complete.json` (key line 107) | yes |
| 1 | 0 | `schema/data-model-complete.yaml` (key line 98) | yes |
| 1 | 0 | `schema/data-model/entity.json` (key line 102) | yes |
| 1 | 0 | `schema/data-model/entity.yaml` (key line 92) | yes |
| 1 | 0 | `src/jsonl-preservation.ts` | yes |
| 1 | 0 | `src/types.ts` | yes |
| 0 | 11 | `handlers/ceremony-world-assessment.ts` | no |
| 0 | 1 | `test-coaia-narrative.js` | no |

`handlers/` is repository-only. `tsconfig.json` includes only `index.ts`, `cli.ts`, `validation.ts`,
`generated-llm-guidance.ts` and `src/**`. The 0.16.2 tarball (116 files, listed with `npm pack --dry-run`) has no
handler file. `npm test` does not run `handlers/__tests__`, and `vitest` is not installed. Read as written, the folder
would not typecheck: `ceremony-world-assessment.ts:10,19` declares `WebhookEvent` and `CeremonyWorldAssessment`
without `export`, and `push-event-handler.ts:13-14` imports them. I did not compile it.

### B — specs, READMEs, agent guidance

| universe | world | path | in npm tarball |
|---:|---:|---|---|
| 26 | 12 | `llms-full.txt` | no |
| 9 | 9 | `rispecs/narrative_beat_creation.spec.md` | no |
| 5 | 3 | `README.md` | yes |
| 5 | 0 | `rispecs/relation-to-mcp-structural-thinking.kin.md` | no |
| 4 | 12 | `RELATIONAL_PROTOCOL_MAP.md` (all but line 6) | no |
| 4 | 1 | `rispecs/mcp_api_specification.spec.md` | no |
| 3 | 0 | `schema/tools/README.md` | yes |
| 2 | 0 | `rispecs/mmot_evaluation_loop.spec.md` | no |
| 2 | 0 | `schema/README.md` | yes |
| 1 | 0 | `llms.txt` | no |
| 1 | 0 | `rispecs/schema-evolution-and-ecosystem-metadata.spec.md` | no |
| 1 | 0 | `schema/index.json` | yes |
| 1 | 0 | `schema/index.yaml` | yes |
| 1 | 0 | `schema/tools/knowledge-graph/README.md` | yes |

The schema-layer lines here ("multi-universe story beats", "Capture story moments across multiple universes") do not
say timeline, so they are B. The lines that do are H.

### H — `universes` documented as fictional timelines

| universe | world | path | in npm tarball |
|---:|---:|---|---|
| 18 | 0 | `schema/tools/narrative/README.md` | yes |
| 3 | 0 | `schema/data-model/README.md` (72, 150, 151) | yes |
| 3 | 0 | `schema/examples/README.md` (20, 23, 137) | yes |
| 2 | 0 | `llms-full.txt` (4062, 4066) | no |
| 2 | 0 | `schema/data-model-complete.json` (112, 116) | yes |
| 2 | 0 | `schema/data-model-complete.yaml` (103, 107) | yes |
| 2 | 0 | `schema/data-model/entity.json` (107, 111) | yes |
| 2 | 0 | `schema/data-model/entity.yaml` (96, 99) | yes |

The H text does not match the data. Every stored value found is a perspective value (the two tracked `.jsonl` records
hold `engineer-world`, `ceremony-world`, `story-engine-world`). The "In-universe timestamp" description sits on
`timestamp`, which `src/graph-manager.ts:1156` fills with wall-clock `new Date().toISOString()`.
`schema/tools/narrative/README.md:213` documents a `filterByUniverse` argument that `list_narrative_beats` does not
have (its only input is `parentChartId`, `src/tool-definitions.ts:541-549`).

### F — dated records

| universe | world | path |
|---:|---:|---|
| 21 | 14 | `MULTIVERSE_3ACT_ANALYSIS_251231.md` (2026-01-02, `1eb987d`) |
| 21 | 9 | `FOUR_DIRECTIONS_COMPLETION_SUMMARY.md` (2025-12-13, unchanged since) |
| 16 | 6 | `NORTH_DIRECTION_REFLECTION.md` (2025-12-13, unchanged since) |
| 9 | 7 | `WEST_DIRECTION_LESSONS.md` (2025-12-13, unchanged since) |
| 3 | 0 | `STCISSUE.md` (issue mirror, uncommitted edit present) |
| 1 | 0 | `RELATIONAL_PROTOCOL_MAP.md:6` (William's status note, `d72fa3c`, 2026-09-22) |
| 1 | 0 | `feat-21-MMOT--480202e9-9bbd-492c-96bc-ab7fd9f9c54b--2602161348/OBSERVER.md` |

Outside the 246: `samples/miadisabelle.simexp.260102.jsonl` (1) and
`feat-21-MMOT--…--2602161348/.coaia/charts_feat-21-MMOT--…--2602161348.coaia-narrative.jsonl` (3).

## Outward surfaces

1. **npm package** `coaia-narrative` 0.16.2 ships `dist/**`, `schema/**` and `README.md` (`package.json` `files`).
   Everything in A marked "yes" above reaches every install.
2. **MCP server description**: `index.ts:89` "multi-universe story capture".
3. **MCP tool `create_narrative_beat`**
   - description: `src/tool-definitions.ts:486` ("multi-universe perspective … three archetypal universes (engineer-world, ceremony-world, story-engine-world)")
   - input property `universes: string[]`, description "Universe perspectives (engineer-world, ceremony-world, story-engine-world)": `src/tool-definitions.ts:494-498`
   - `universes` is in `required`: `src/tool-definitions.ts:510`
   - server-side rule `universes: { type: 'array', required: true, minLength: 1 }`: `src/tool-handlers.ts:394`. Values are free strings with no enum.
4. **MCP tool `list_narrative_beats`**: description `src/tool-definitions.ts:542` ("multi-universe story progression"), output label `**Universes**:` at `src/tool-handlers.ts:462,467`.
5. **MCP tool `init_llm_guidance`** returns `LLM_GUIDANCE` (`src/tool-handlers.ts:587`) from `generated-llm-guidance.ts`: universe lines 268, 280, 304, 306, 313, 318, 371, 420, 442, and world lines 269-271, 314-316, 327-329, 421. `GUIDANCE_VERSION` is `2025-12-13T21:09:52.672Z` (`:500`).
6. **Shipped JSON Schema**
   - tool schema: `schema/tools/narrative/create_narrative_beat.json:20,25,60` and `.yaml:15,19,45`, maintained by hand
   - data model: `schema/data-model/entity.json:102,107,111`, `schema/data-model-complete.json:107,112,116`. The YAML twins are generated from the JSON by `npm run schema:generate` (`scripts/check-schema-parity.cjs`)
   - index: `schema/index.json:184`, `schema/index.yaml:146`
7. **Persisted data**, written into every JSONL memory store that the server or a consumer writes:
   - key `metadata.universes` on `narrative_beat` entities: `src/graph-manager.ts:1155`, type `EntityMetadata.universes` at `src/types.ts:220`
   - observation string `Universe: <values>`: `src/graph-manager.ts:1149`
   - default value `['engineer-world']` for telescoped sub-beats: `src/graph-manager.ts:1248`
   - the preservation layer lists `universes` in `MUTABLE_METADATA_KEYS` (`src/jsonl-preservation.ts:36`). Its write check fails any rewrite that drops a key a record had before (`src/jsonl-preservation.ts:225-227`), so old records cannot be migrated in place without changing that check.
8. **CLI and export output**: `cli.ts:421,427` (`🌍 Universes:`), `markdown-export.ts:188-193` (`**Universes**:` in exported Markdown).
9. **Installed agent skill**: `src/skill.ts:127,142,225-229` is written by `cnarrative skill install` to `.agents/skills/coaia-narrative` and, with `--yes`, `.claude/skills/coaia-narrative` (`src/skill.ts:280-302`).
10. **Generated guidance files**: `llms-full.txt` (28 universe and 12 world lines, one snapshot from 2026-03-08, `88c1880`) and `llms.txt:34`. Neither ships in the npm tarball. Both are public on GitHub. `llms-full.txt` copies source text (for example `:4850-4874` mirrors `src/tool-definitions.ts:486-510`, `:6555` mirrors `index.ts:89`), so it goes stale when the source changes. I found no generator script in the repo.
11. **Consumer writes, outside this repo** (jgwill/Miadi):
    - `miadi-code/package.json:44` `"coaia-narrative": "^0.16.0"`
    - `miadi-code/src/mcp/coaia-client.ts:61,357,641` calls `create_narrative_beat` with `universes?: Universe[]`, where Miadi's `Universe` is `engineer | ceremony | story_engine`. Miadi sends bare values, while coaia-narrative's own writers send `*-world` values.
    - `miadi-code/src/mcp/file-chart-client.ts:16` imports `coaia-narrative/contract`, and `:420` writes `universes` straight into the JSONL file
    - `miadi-code/src/types/coaia-jsonl.ts:139`
    - `lib/stc/chart-manager.ts:428,470,476` and `app/api/stc/charts/route.ts:195` write beats with `universes` and the `Universe:` observation without using the package.

## Proposed renames

Naming follows `../synthesis.md` D1. Migration follows `../lanes/systems-and-naming.md` (expand, migrate, contract).

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| MCP input `universes` | `perspectives` | `src/tool-definitions.ts:494-498,510`, `src/tool-handlers.ts:394,409`, `schema/tools/narrative/create_narrative_beat.json:20-25,60`, `.yaml:15-19,45` | MCP tool argument, shipped schema | accept both in a minor release. Add `perspectives`, keep `universes` as an optional deprecated alias, and require one of the two in the handler (`validate()` has no one-of rule). Remove `universes` from the input only in a major release |
| `metadata.universes` | `metadata.perspectives` | writer `src/graph-manager.ts:1131,1155,1248`, type `src/types.ts:220`, readers `src/tool-handlers.ts:462`, `cli.ts:421`, `markdown-export.ts:188`, preservation `src/jsonl-preservation.ts:36` | persisted key | readers use `perspectives ?? universes`. Writers emit `perspectives` on new beats only. Old records keep `universes` indefinitely. Keep both keys in `MUTABLE_METADATA_KEYS` |
| values `engineer-world`, `ceremony-world`, `story-engine-world` | `engineer`, `ceremony`, `story_engine` | `src/graph-manager.ts:1248`, `src/tool-definitions.ts:486,497`, `src/skill.ts:127,225-227`, `generated-llm-guidance.ts:269-271,314-316,327-329,421`, schema tool files, handlers (push `:290`, issues `:335`, story `:97`), test `:143,238-240`, `test-coaia-narrative.js:339` | persisted value | readers map `X-world` to `X`. Writers emit the bare value, which matches what `miadi-code` already sends. Needs William's word (Q1) |
| observation `Universe: …` | `Perspectives: …` | `src/graph-manager.ts:1149` | persisted text | new beats only. Old observations are records |
| labels `Universes` | `Perspectives` | `cli.ts:427`, `markdown-export.ts:193`, `src/tool-handlers.ts:467` | output text | direct |
| tool and server descriptions | "three perspectives (engineer, ceremony, story_engine)" | `src/tool-definitions.ts:486,497,542`, `index.ts:89` | MCP description | direct, in the minor release |
| guidance text | perspective wording | `generated-llm-guidance.ts` (lines in surface 5), bump `GUIDANCE_VERSION` `:500` | agent guidance | direct |
| skill text | perspective wording | `src/skill.ts:127,142,225-229` | installed skill | direct. Hosts get it on the next `cnarrative skill install` |
| data-model `universes` + descriptions | `perspectives`, "the perspectives that read this beat (engineer, ceremony, story_engine)" | `schema/data-model/entity.json:102-107`, `schema/data-model-complete.json:107-112`, then `npm run schema:generate` | shipped schema | add `perspectives`, mark `universes` deprecated |
| "In-universe timestamp" | "When the beat was recorded (ISO 8601)" | `schema/data-model/entity.json:111`, `schema/data-model-complete.json:116`, `schema/data-model/README.md:151` | shipped schema text | direct. It corrects the description to what the code writes |
| "multi-universe" in schema docs (B) | "three-perspective" | `schema/README.md:116-117`, `schema/tools/README.md:66,92,229`, `schema/tools/knowledge-graph/README.md:22`, `schema/index.json:184`, `schema/index.yaml:146` | shipped prose | direct |
| timeline examples (H) | see Q2 | `schema/tools/narrative/README.md` (18 lines), `schema/examples/README.md:20,23,137`, `schema/data-model/README.md:72,150` | shipped prose | Q2 |
| `handlers/ceremony-world-assessment.ts` | `handlers/ceremony-perspective-assessment.ts` | imports `push-event-handler.ts:13-14`, `issues-event-handler.ts:17`, test `:19` | file name | `git mv`. Repo-only, so no alias |
| `handlers/story-engine-world-generator.ts` | `handlers/story-engine-perspective-generator.ts` | imports `push-event-handler.ts:15`, `issues-event-handler.ts:18`, test `:20` | file name | same |
| `handlers/__tests__/three-universe-integration.test.ts` | `three-perspective-integration.test.ts` | the file | file name | same |
| `CeremonyWorldAssessment` | `CeremonyPerspectiveAssessment` | ceremony `:19,51,57,240`, push `:14,64,82,83,102,121,252,324`, issues `:17,59,83,84,100,182,271,297`, story `:59`, test `:19,107,136` | type | repo-only, no alias |
| `assessCeremonyWorld`, `processEngineerWorld` | `assessCeremonyPerspective`, `processEngineerPerspective` | ceremony `:53`, push `:96,188` | function | same |
| fields `engineerWorld`, `ceremonyWorld`, `storyEngineWorld` | `engineerPerspective`, `ceremonyPerspective`, `storyEnginePerspective` | `UnifiedPushResponse` push `:57,64,65` and uses `:101-103,155-157,390-406`, `UnifiedIssueResponse` issues `:59,60` and uses `:148,149,389-406`, test (20 lines, 191-513) | field of a return shape | same |
| "three-universe", "Three Universe", "Cross-Universe", "Engineer-World" and similar in logs, comments and prose | "three-perspective", "cross-perspective", "engineer perspective" and similar | push `:3,6-8,76,81,92-137,179,186,319,339-342,381-400`, issues `:96-122,388,405`, story `:2,60,233,242`, ceremony `:2,46,140-153,242`, test headers | prose and log text | direct |
| README | "Three-Perspective Narrative Beat Capture", "engineer perspective" and similar | `README.md:5,70,71,73-75,118,148` | npm page | direct, reaches npm with the next publish |
| specs | perspective wording | `rispecs/narrative_beat_creation.spec.md` (universe 4, 21, 79, 80, 90, 128, 146, 196, 241, world 23, 29, 35, 191-193), `rispecs/mcp_api_specification.spec.md:399,403,425,667,674`, `rispecs/mmot_evaluation_loop.spec.md:137,150`, `rispecs/schema-evolution-and-ecosystem-metadata.spec.md:200` | spec prose | direct, before the code (order step 1) |
| `three_universe_consensus`, "three-universe validation" | `three_perspective_consensus`, "three-perspective validation" | `rispecs/relation-to-mcp-structural-thinking.kin.md:16,29,33,48,58` | spec prose naming an upstream key | follows `mcp-structural-thinking.md` |
| "Three-Universe Relational Protocol Map" and its sections | "Three-Perspective Relational Protocol Map" | `RELATIONAL_PROTOCOL_MAP.md` (universe 1, 41, 162, 330, world 43, 61, 65, 90, 112, 170, 195, 202, 209, 245, 313, 330). Line 6 stays | design prose | direct, if William treats the map as live (Q3) |
| `llms.txt:34`, `llms-full.txt` | regenerate from the changed sources | `llms-full.txt` universe 34, 1554, 1580, 1822, 1829, 2633, 2646, 2662, 2679, 2737, 2738, 2748, 2786, 2804, 2854, 2899, 4057, 4062, 4066, 4330, 4850, 4858, 4861, 4874, 4906, 5447, 5453, 6555, world 1558, 2681, 2687, 2693, 2849-2851 | generated guidance | regenerate last, after the sources |

## K'é and Hózhó

William ruled that the ceremony perspective does not need K'é or Hózhó, nor the SNBH names used with them. Nothing
below has been changed.

### Code sites

The search below finds 23 lines under `handlers/`. It also matches the escaped form `K\'é` used in string literals,
which adds 4 lines to the list in the brief: `issues-event-handler.ts:192,193,316` and the test at `:333`. All of
these sites are repo-only (see A).

```bash
git grep -nP "K\\\\?['’][éÉ]|[Hh][OoÓó][Zz][Hh][OoÓó]|SNBH|Sa'ah|Naagh" -- ':!*.jsonl'
```

| site | what the code does now | after removal |
|---|---|---|
| `handlers/ceremony-world-assessment.ts:7` | header: "Protocol: K'é (Kinship), SNBH (Living in Harmony), Hózhó (Beauty/Balance)" | "Checks: relationship, proportion, coherence" |
| `handlers/ceremony-world-assessment.ts:69-71` | the prompt sent to iaip-mcp `assess_relational_alignment` asks whether the automated response honors K'é, SNBH and Hózhó, one question per name | the same three questions without the names: "Relationship: are we honoring connections with the developer and community?", "Proportion: is the response balanced and proportionate?", "Coherence: does this action create coherence or disruption?" |
| `handlers/ceremony-world-assessment.ts:145` | the `accountabilityRecord.relationalCommitment` string, returned with every assessment, says "I assess its impact through K'é, SNBH, and Hózhó principles" | "I assess its impact on relationship, proportion and coherence." |
| `handlers/ceremony-world-assessment.ts:212-227` | `selectProtocols()` returns labels `K'é_Newcomer_Welcome`, `K'é_Contributor_Recognition` (principle `kinship` or an `issues` event), `SNBH_Balanced_Response`, `SNBH_Proportional_Action` (`harmony` or `push`), `Hózhó_Narrative_Coherence`, `Hózhó_Balanced_Review` (`beauty` or `pull_request`). They are printed at `:262` and at `push-event-handler.ts:398` | the same branching and triggers with neutral labels: `Relationship_Newcomer_Welcome`, `Relationship_Contributor_Recognition`, `Proportion_Balanced_Response`, `Proportion_Scaled_Action`, `Coherence_Narrative`, `Coherence_Balanced_Review`. The `Universal_*` labels at `:231-232` stay |
| `handlers/issues-event-handler.ts:191-193` | `applyIssueRelationalProtocols()` adds `K'é_Issue_Reporter_Welcome` and `K'é_Community_Kinship_Acknowledgment` to every issue event | `Relationship_Issue_Reporter_Welcome`, `Relationship_Community_Acknowledgment` |
| `handlers/issues-event-handler.ts:262` | `generateHonorableAcknowledgment()` builds the text meant for the issue reporter (`communityResponse`). It ends "This is K'é in action—the kinship obligation to speak truth and receive it with honor." | the line is removed. The thank-you lines above it stay. This is the only site whose text addresses a person outside the project |
| `handlers/issues-event-handler.ts:316` | the default issue assessment lists `K'é_Issue_Reporter_Welcome` | `Relationship_Issue_Reporter_Welcome` |
| `handlers/push-event-handler.ts:7` | header: "Ceremony-World: Assesses relational impact, honors K'é" | "Ceremony perspective: assesses relational impact" |
| `handlers/story-engine-world-generator.ts:205` | generated beat prose, stored as the beat's `prose`: "The Ceremony World acknowledges it through the lens of K'é, SNBH, and Hózhó, pausing to ask…" | "The ceremony perspective acknowledges it, pausing to ask: 'What relational obligations does this moment carry?'" |

After removal, the ceremony assessment still scores relational alignment through iaip-mcp, collects four-directions
guidance, decides a sacred pause and writes an accountability record. It only stops naming Diné teachings as the
source of those checks. The trigger words `kinship`, `harmony` and `beauty` come from iaip-mcp's `principles`
output. They are English and can stay (see Unverified).

### Tests that would change

- `handlers/__tests__/three-universe-integration.test.ts:125`: the mock `protocolsApplied: ['K\'é_Kinship', 'SNBH_Harmony', 'Hózhó_Beauty']` becomes the neutral labels.
- `handlers/__tests__/three-universe-integration.test.ts:333`: `expect(protocols.some(p => p.includes('K\'é'))).toBe(true)` becomes a check for the `Relationship_` prefix.
- Neither runs today (no `vitest`, and `npm test` does not include `handlers/`). The suite that does run, `test-coaia-narrative.js`, has no Diné term.

### Doc and spec mentions, listed for William's ruling

| file | lines | kind |
|---|---|---|
| `RELATIONAL_PROTOCOL_MAP.md` | 5, 75, 225-240 (section "K'É in Action"), 241-255 (section "SNBH in Action", which expands SNBH at 243), 256-268 (section "HÓZHÓ in Action") | design map, B |
| `FOUR_DIRECTIONS_COMPLETION_SUMMARY.md` | 17, 110, 111, 112, 263 | record, F |
| `NORTH_DIRECTION_REFLECTION.md` | 64, 145, 243, 248, 335 | record, F |
| `WEST_DIRECTION_LESSONS.md` | 61, 177, 178, 179, 212, 236 | record, F |
| `MULTIVERSE_3ACT_ANALYSIS_251231.md` | 172, 370, 482 | record, F |

`llms-full.txt`, `llms.txt`, `rispecs/`, `README.md` and the shipped `dist/` and `schema/` carry none.

## Keep

- **F records** stay as written: the four session reports at the root, `MULTIVERSE_3ACT_ANALYSIS_251231.md`,
  `STCISSUE.md`, `feat-21-…/OBSERVER.md`, William's status line `RELATIONAL_PROTOCOL_MAP.md:6`, and the two `.jsonl`
  records. `MULTIVERSE_3ACT_ANALYSIS_251231.md:348-353,505` already records William's creator sense as a plan: map the
  abstract universes to the real stories (Tushell, Chimera, Miadi).
- **Stored beats** keep their `universes` key, their `*-world` values and their `Universe:` observation. They are
  history, and the preservation check protects them.
- **E1, if William keeps the timeline use (Q2).** Fictional timelines a writer builds fit his sense of "universe". They
  need a new key (for example `storyworlds` or `timelines`). `universes` cannot be reused for them, because every
  stored record uses that key for perspective values.
- **The word "universal"** (`Universal_*` protocol labels) is not this concept and is not counted.

## Order and consumers

1. Specs, docs and guidance first (B, and the H decision): `rispecs/`, `README.md`, the schema READMEs, `llms.txt`
   and `RELATIONAL_PROTOCOL_MAP.md` get the new term, with the old term named once as historical. No runtime effect.
2. Minor release 0.17.0, expand: add `perspectives` beside `universes` in the MCP input, the schemas and the metadata
   type. Readers accept both keys and both value forms. Writers emit `perspectives` with bare values. Update the tool
   descriptions, `LLM_GUIDANCE` and the skill text. Record the deprecation in `CHANGELOG.md`.
3. Repo-only handlers, at any time: file and type renames, plus the K'é/SNBH/Hózhó removal once William gives the word.
   No publish effect.
4. Regenerate `llms-full.txt` from the changed sources.
5. Consumers follow, in jgwill/Miadi:
   - `miadi-code`: bump `coaia-narrative` to `^0.17.0` (`miadi-code/package.json:44`). Caret on a 0.x version holds
     the minor, so `^0.16.0` never resolves to 0.17.0 and Miadi moves only when bumped. Then switch
     `coaia-client.ts:61`, `file-chart-client.ts:420` and `types/coaia-jsonl.ts:139` to `perspectives`.
   - `lib/stc/chart-manager.ts:428-476` and `app/api/stc/charts/route.ts:195`: write `perspectives` and read both.
     These write JSONL without the package, so the bump does not reach them.
   - Unpinned MCP launches (`npx coaia-narrative`) can pick up 0.17.0 once their npx cache refreshes. They see only additions.
6. Major release 1.0.0, contract: drop `universes` from the MCP input schema. Readers keep accepting it for stored records.

### Questions for William

- **Q1**: normalize stored values to `engineer`, `ceremony`, `story_engine`? The brief keeps these values, but in
  this repo the values carry the world form (`engineer-world`). Miadi already sends the bare form.
- **Q2**: the H text (timelines, `alternate_universe`). Drop it and describe the field as perspectives only, or
  keep timelines as an E1 feature under its own key?
- **Q3**: is `RELATIONAL_PROTOCOL_MAP.md` a live design map (B, renamed) or a 2025-12-13 record like its siblings (F,
  kept)? You wrote your avadisabelle/coaia-narrative#56 status into it on 2026-09-22, so this survey filed it as B.
- **Q4**: the K'é/SNBH/Hózhó doc and spec mentions listed above: remove, annotate, or keep as records?

## Unverified

- The number of stored beats that carry `universes` in the stores in use (`/srv/miadi`, Miadi `.coaia/`, user stores). Only the two tracked `.jsonl` files were read.
- What iaip-mcp `assess_relational_alignment` returns in `principles`. That server was not inspected.
- Whether any host has run `cnarrative skill install`. Neither `~/.agents/skills/coaia-narrative` nor `~/.claude/skills/coaia-narrative` exists on this host (gaia).
- Whether the published 0.16.2 `dist/` matches HEAD. The version numbers agree. The published contents were not diffed.
- Which hosts launch the server unpinned. None of the MCP configs under Miadi `etc/` registers it.
- How `llms-full.txt` was produced. No generator script was found in the repo.
- The `llms` submodule (jgwill/llms-txt at `d38b477`) has 9 universe lines in `llms-narrative-beats.txt` and 1 in its `llms-full.txt`. They are outside this count and belong to the llms-txt survey.
- That `handlers/` fails to typecheck is from reading the code. It was not compiled.
