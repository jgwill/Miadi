# jgwill/Miadi — "universe" survey and rename proposal

- path: `/a/src/Miadi-18` · remote `git@github.com:jgwill/Miadi.git` · branch `main` · measured 2026-09-22
- `universe`: 268 files, 2,486 hits — classified in `../inventory.md`
- "world" form (engineer_world, Engineer's World, ceremony-world, story_engine_world, three-world): 86 files, 481 hits
- `multiverse`: 123 files, 432 hits (not counted by the `universe` search)

Rulings applied (William, 2026-09-22, jgwill/Miadi#676): D1 the three readings are perspectives; D3 the
terminal grouping finishes its move to `domain`; K'é and Hózhó come out of generated ceremony code.
**Nothing below has been renamed. Each row waits for William's go.**

## Senses

| code | sense | `universe` files / hits | world form | `multiverse` | disposition |
|---|---|---|---|---|---|
| A | three readings: code | 58 / 540 | 19 / 74 | 15 / 52 | rename |
| B | three readings: specs, docs | 40 / 272 | 6 / 17 | 7 / 11 | rename |
| C | three readings: public pages | 13 / 133 | 2 / 5 | 4 / 9 | rename, redirect URLs |
| D | terminal grouping | 26 / 233 | — | 18 / 62 | finish `domain` |
| E1 | a world a creator makes | 57 / 668 | 43 / 240 | 40 / 79 | keep |
| E2 | Dramatica / NCP class | 12 / 52 | — | — | keep |
| F | dated records | 60 / 583 | 9 / 138 | 32 / 145 | never rewrite |

Group A for the world form includes `packages/ncp-story-studio/assets/examples/miadi/{keeper-initiation,archive-keeper,bridge-walker}.json`
(27 hits). On 2026-09-22 these were filed with E1 as Miadi story examples. **Revised 2026-10-10, on Guillaume's
word:** the stories' "Engineer-world", "Ceremony-world" and "three worlds" are the three perspectives, not
worlds a creator makes, and reading them as worlds biased an agent's proposal. Their prose and player names now
say perspective in the fixtures and in the studio's store; element ids such as `persp_three_worlds_witness`
keep their spelling, since an id is identity. A universe in the E1 sense, one a creator can switch to with
other characters and another narrative over the same structure, is a separate thing.

## Outward surfaces

| surface | where | proposal |
|---|---|---|
| HTTP field `universe` | `app/api/live-story-monitor/scene/route.ts:67-70`; Android spec `android/storyteller/specs/api_spec.openapi.md:173-175` | accept `perspective` and `universe`, emit `perspective`; Android spec follows |
| MCP arguments `universe` | `mcp_server/src/index.ts:1542`, `:1576` | add `perspective`, keep `universe` as a described alias |
| MCP tool `miadi-get-multiverse-state` | `mcp_server/src/index.ts:1001`; returns "unsupported" (`mcp_server/src/api-client.ts:538-545`) | rename to `miadi-get-perspective-state` or retire with the routes below |
| routes `/api/multiverse/{story/beat,ceremony/log,ci/trigger}` | `app/api/multiverse/*/route.ts` | echo stubs; episode 302 recommended deleting them. Delete or rename: William's call |
| npm `@miadi/code` 0.1.4 | `miadi-code/src/types.ts:110-129`, `miadi-code/package.json:4,22` | types renamed with `@deprecated` aliases in a minor, removed in the next major; keyword `three-perspective` |
| npm `@miadi/hooks-core` 0.5.0 | `packages/hooks-core/src/envelope.ts:22` `universe_id` | D3: `domain_id`, readers accept both |
| persisted keys | `lib/stc/chart-manager.ts:428-476` `universes: ['engineer-world']`; `app/api/stc/charts/route.ts:195`; `lib/pde-types.ts:137` `threeUniverseAnalysis` | writers emit `perspective_types: ['engineer']` and `threePerspectiveAnalysis` (N1: no bare `perspectives` key); readers accept both for a dated transition |
| public URL | `/docs/kids/three-universes` | `/docs/kids/three-perspectives` with a redirect |
| webhook log label | `.github-hooks/stcgoal:46` "Three Universe Interpretation" and sibling hooks | "Three Perspective Interpretation" |
| voice persona text | `packages/voice/src/personas.ts:234,245` (Tushell: "Engineer-world and Ceremony-world", "Cross-world translation") | "the engineer and ceremony perspectives"; the Python engine maps carry persona text too |

## Proposed renames

| current | proposed | where | kind | migration |
|---|---|---|---|---|
| `Universe` | `PerspectiveType` (N1) | `miadi-code/src/types.ts:110` and users | type | `@deprecated` alias |
| `UniverseType` | `PerspectiveType` | `types/live-story-monitor.ts:15`; `mcp_server/src/tools/live-story-monitor-tools.ts:12` | type | alias |
| `UniversePerspective` | `PerspectiveReading` | `miadi-code/src/types.ts:112`; `mcp_server/src/types.ts:10` | type | alias |
| `ThreeUniverseState`, `ThreeUniverseAnalysis`, `ThreeUniverseEvent` | `ThreePerspectiveState`, `ThreePerspectiveAnalysis`, `ThreePerspectiveEvent` | `miadi-code/src/types.ts:122-157`; `mcp_server/src/types.ts:17` | type | alias |
| `leadUniverse`, `lead_universe`, `activeUniverse`, `primaryUniverse`, `suggestedUniverse` | `leadPerspective`, `lead_perspective`, `activePerspective`, `primaryPerspective`, `suggestedPerspective` | `miadi-code/src/`, `mcp_server/src/types.ts:21,39`, `app/api/live-story-monitor/stream/route.ts:129,216` | field | readers accept both |
| `universeState`, `universeAnalysis`, `universeStates` | `perspectiveState`, `perspectiveAnalysis`, `perspectiveStates` | `miadi-code/src/types.ts:87,102,195`; `langchain/tracer.ts:53`; `session.ts:140`; `history.ts:59` | field | readers accept both (session history is stored) |
| `CrossAttentionUniverse`, `ThreeUniverseCrossAttention`, `UniverseAttentionView`, `threeUniverse` | `CrossAttentionPerspective`, `ThreePerspectiveCrossAttention`, `PerspectiveAttentionView`, `threePerspective` | `types/cross-attention.ts:171-281` | type, field | alias |
| `threeUniverseAnalysis` | `threePerspectiveAnalysis` | `lib/pde-types.ts:137`; `app/pde/[uuid]/page.tsx:377-383`; `mcp_server/src/tools/pde-tools.ts:188,204` | persisted field | accept both |
| `universes: ['engineer-world', …]` | `perspective_types: ['engineer', …]` (N1) | `lib/stc/chart-manager.ts:428-476`; `app/api/stc/charts/route.ts:195` | persisted field and values | accept both |
| `miadi-code/src/universes/` | `miadi-code/src/perspectives/` | processor and test | directory | re-export from old path for one minor |
| "three-universe" prose, "Three-Universe Analysis" labels | "three-perspective" | groups B and C, `app/pde/[uuid]/page.tsx:379`, `app/live-story-monitor/page.tsx:9` | prose | none |
| "Engineer's World", "Ceremony World", "Story Engine World" (outside stories) | "the engineer perspective", etc. | group A/B/C world-form files, `.github-hooks/*`, `scripts/generate_milestone_context.sh` | prose | none |
| `app/docs/apis/gpt/page.tsx:11` `universe: "engineer" \| "a2a" \| "narrative"` | `area` or `surface` | a different triple (API areas), not the three perspectives | field | none, docs page |

### D3 — finish the move to `domain` (terminal sense)

| current | proposed | where |
|---|---|---|
| `UniverseFocus = DomainFocus` alias | remove after the transition | `runtime/tide-runtime/tide_runtime/focus.py:107-108` |
| `Workspace = Scene` alias | finish scene → workspace, the other half of jgwill/Miadi#337 | `runtime/tide-runtime/tide_runtime/models.py:434-437` |
| `universe-context-state.v1.schema.json`, `UniverseContextState`, `activeUniverseId` | `domain-context-state.v1.schema.json`, `DomainContextState`, `activeDomainId` | `rispecs/tide-runtime/deep-dive-review/schemas/` |
| "multiverse context" | "multi-domain context" | `rispecs/tide-runtime/multiverse-context-research.md` and 17 other D-group files |
| `universe_id` | `domain_id` | `packages/hooks-core/src/envelope.ts:22`, `packages/hooks-core/docs/*` |
| "pane universe" (jgwill/Miadi#607 title and body) | "pane domain" | issue text, William's word |

## K'é and Hózhó

Generated or served code and API docs:

| where | now | after removal |
|---|---|---|
| `types/cross-attention.ts:180` | doc comment: "relational threads and K'é connections" | "relational threads and connections" |
| `app/docs/apis/gpt/page.tsx:45,79,100,108,117` | the parent→child session handoff is called the "K'é protocol" | "session lineage protocol" |
| `app/docs/apis/a2a-learning.yml:27,384,770` | same handoff in the OpenAPI text | same rename |
| `rispecs/mcp-server/00-mcp-server-master.spec.md:15,84,197` | "K'é five-phase diary protocol" | "five-phase diary protocol" |

For William's ruling, not generated code: the story series under `stories/multiverse_3act_2512012121/`
(episodes s01e01, s01e03, s01e05, s01e06, their `.ncp.enhanced.json`, the series `copilot-instructions.md`
and `MULTIVERSE_3ACT_ANALYSIS_251231.md`) names K'é, SNBH and Hózhó in its narrative. That is creative
content (E1).

## Keep

E1 story content and the Chronicle's own sense of a created world, E2 Dramatica in
`@miadi/ncp-story-studio`, F dated records.

## Order and upstream

`miadi-code/package.json` consumes `coaia-narrative` ^0.16.0 and five `ava-lang*` packages ^0.1.1. So
Miadi renames its own types first behind aliases, and adopts upstream names after
avadisabelle/avalangstack and avadisabelle/coaia-narrative publish theirs. Order inside Miadi: specs and
docs → types with aliases → HTTP and MCP accept both → persisted keys with a dated transition → `@miadi/code`
major → URL redirect → close jgwill/Miadi#337 once D3's table is done.
