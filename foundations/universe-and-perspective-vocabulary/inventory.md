# Inventory — "universe" in jgwill/Miadi

Measured 2026-09-22 on `main` at `46512959` (`/a/src/Miadi-18`). Inventory only: nothing listed
here was changed.

## Search rule

```bash
git grep -icE 'universe' -- ':!*.jsonl' ':!pnpm-lock.yaml' ':!package-lock.json' \
  ':!tsconfig.tsbuildinfo' ':!foundations/universe-and-perspective-vocabulary'
```

Case-insensitive substring over tracked files, so it counts `universes`, `three-universe`,
`leadUniverse`, `UniverseType`, `universe_id`. It does not count `universal`, and it does **not**
count `multiverse`, which does not contain the string "universe" (correction 2026-09-22). The
`multiverse` form and the "world" form of the same three readings are counted in
`cross-repo/miadi.md`.
Two excluded `.jsonl` stores also match, both dated records: `.coaia/jgwill-Miadi.jsonl` (issue
titles) and one `.pde/2604240931--387dffad…/sessions/pva/` transcript. Result: **268 files, 2,486 hits**.

## One word, four senses

The inventory found four different meanings carried by the same word. That is the main finding.

| code | sense | example | files | hits | proposed disposition |
|---|---|---|---:|---:|---|
| **A** | three readings of one event (engineer / ceremony / story_engine): code | `miadi-code/src/types.ts:110` `type Universe = 'engineer' \| 'ceremony' \| 'story_engine'` | 58 | 540 | rename to the perspective term, with deprecated aliases |
| **B** | same sense: specs, READMEs, agent-facing docs | `rispecs/live-story-monitor/01-types.spec.md` | 40 | 272 | rename with the code |
| **C** | same sense: public doc pages | `app/docs/kids/three-universes/page.tsx` | 13 | 133 | rename, keep a redirect for the URL |
| **D** | terminal grouping of repos/projects (hnavig, tide-runtime, pane events) | `packages/hooks-core/src/envelope.ts:22` `universe_id?: string` | 26 | 233 | already moving to `domain` (jgwill/Miadi#337); finish the envelope field |
| **E1** | a world a creator makes: story series, TV-series universe, storyworld | `stories/multiverse_3act_2512012121/` | 57 | 668 | keep: this is William's sense of the word |
| **E2** | Dramatica / NCP class "Universe" (Universe, Physics, Mind, Psychology) | `packages/ncp-story-studio/assets/terminology.json:2872` `"dramatica": "Universe"` | 12 | 52 | keep: external standard vocabulary |
| **F** | dated records: `.pde/`, `.mia/`, `.miette/`, `.tushell/`, `archives/`, issue mirrors | `STCISSUE.md:2` (mirror of jgwill/Miadi#337) | 60 | 583 | never rewrite: they are history |
| **G** | external or generic text | `foundations/sources/HAWK/2507.04067v1.pdf` | 2 | 5 | none |

Groups A + B + C (111 files, 945 hits) are the scope of avadisabelle/coaia-narrative#56.

## The code already says "perspective"

The authors reached for "perspective" while keeping "universe" in the name:

- `miadi-code/src/types.ts:112` — `interface UniversePerspective`; `ThreeUniverseState` holds three of them (lines 122-129).
- `mcp_server/src/types.ts:10` — the same `UniversePerspective`, held three times by `ThreeUniverseAnalysis` (line 17).
- `types/live-story-monitor.ts:13` — "The three narrative universes/perspectives".
- `mcp_server/src/index.ts:1542` — MCP argument `universe` described as `'Universe perspective'`.
- `docs/milestone-chain-orchestration.md:631` — "Three-universe perspectives on milestone-close".
- `rispecs/community/00-community-layer-overview.rispec.md:82` — "three-universe Engineer perspective".
- `stories/multiverse_3act_2512012121/README.md:4` — William, 2025-12-13 (commit `d31024db`): the three
  worlds "are not direct stories/universes in themselves but more the abstract class types (in OOP
  terms)", with "Tushell's Journey", "Miadi Chronicles" and "Project Chimera" named as the concrete
  stories, held at a high level of abstraction "following Robert Fritz's delaying resolution principle".

## Surfaces that cost a migration

A rename of these reaches past this repo, so each needs a deprecated alias or a versioned change.

1. **HTTP** `POST /api/live-story-monitor/scene` requires `universe` ∈ `ENGINEER | CEREMONY | STORY_ENGINE`
   (`app/api/live-story-monitor/scene/route.ts:67-70`). The Android client is specified against it
   (`android/storyteller/specs/api_spec.openapi.md:173-175`).
2. **MCP tools** in `mcp_server`: `universe` arguments on the live-story-monitor tools
   (`mcp_server/src/index.ts:1542`, `:1576`). Agents learn the word from these schemas.
3. **Published npm** `@miadi/code` (0.1.4 on the registry, 0.1.5 in tree): types `Universe`,
   `UniversePerspective`, `ThreeUniverseState` and the keyword `three-universe` (`miadi-code/package.json:22`).
4. **Published npm** `@miadi/hooks-core` 0.5.0: `universe_id` on the terminal event source
   (`packages/hooks-core/src/envelope.ts:22`). Terminal sense (D), not the three readings.
5. **Persisted data**: STC beat metadata `universes: ['engineer-world']` (`lib/stc/chart-manager.ts:428-476`,
   `app/api/stc/charts/route.ts:195`); PDE validation `threeUniverseAnalysis` (`lib/pde-types.ts:137`),
   stored in `.pde/*.json`. Old records keep the old key, so readers must accept both.
6. **Public URL** `/docs/kids/three-universes`.
7. **Shared app types**: `types/live-story-monitor.ts:15` `UniverseType`; `types/cross-attention.ts:171-198`
   `CrossAttentionUniverse`, `ThreeUniverseCrossAttention`, `UniverseAttentionView`.

## Precedents in this repo for changing a word

- tide-runtime moved `universe` to `domain` and kept an alias:
  `runtime/tide-runtime/tide_runtime/focus.py:107-108` (`UniverseFocus = DomainFocus`), and reserved the
  word in `rispecs/tide-runtime/00-tide-runtime-master.spec.md:43-45`: "Historical `universe` terminology
  is reserved for narrative-domain frameworks outside this Tide Runtime surface".
- `rispecs/capture-vocabulary.spec.md:131` deprecates a borrowed word "by name".
- jgwill/Miadi#337 action step 4: deprecated aliases kept for one release cycle.

## Outside this repo (not searched here)

avadisabelle/coaia-narrative (origin of the handlers, avadisabelle/coaia-narrative#5), the llms-txt
guidance files, `@medicine-wheel/*`, and the chronicle ledger. Paths to add are listed in the README.

## File lists

### A — three readings: code

| hits | path |
|---:|---|
| 46 | `miadi-code/src/cli.ts` |
| 39 | `types/live-story-monitor-speclang-events.ts` |
| 37 | `miadi-code/src/prompt/intelligence.ts` |
| 35 | `miadi-code/src/universes/processor.ts` |
| 31 | `types/live-story-monitor-data.ts` |
| 27 | `components/live-story-monitor/live-story-monitor.tsx` |
| 27 | `app/api/live-story-monitor/scene/route.ts` |
| 26 | `miadi-code/src/formatting.ts` |
| 24 | `mcp_server/src/tools/live-story-monitor-tools.ts` |
| 21 | `types/cross-attention.ts` |
| 21 | `miadi-code/src/langchain/tracer.ts` |
| 19 | `miadi-code/src/types.ts` |
| 17 | `miadi-code/src/identity.test.ts` |
| 17 | `.github-hooks/narrative_processor.sh` |
| 15 | `mcp_server/src/types.ts` |
| 13 | `miadi-code/src/index.ts` |
| 12 | `miadi-code/src/identity.ts` |
| 11 | `types/live-story-monitor.ts` |
| 10 | `miadi-code/src/universes/processor.test.ts` |
| 7 | `components/live-story-monitor/event-detail-modal.tsx` |
| 7 | `app/api/live-story-monitor/stream/route.ts` |
| 6 | `components/live-story-monitor/context-stream.tsx` |
| 6 | `app/api/live-story-monitor/archive/route.ts` |
| 5 | `mcp_server/src/index.ts` |
| 5 | `app/pde/[uuid]/page.tsx` |
| 4 | `miadi-code/src/session.ts` |
| 4 | `mcp_server/src/index-remote.ts` |
| 3 | `scripts/LAUNCH/PRELAUNCH__session_id__issue_115_NewRepoWebHookAdded_2512102322.sh` |
| 3 | `scripts/LAUNCH/LAUNCH__session_id__issue_115_NewRepoWebHookAdded_2512102322.sh` |
| 3 | `miadi-code/src/commands.ts` |
| 3 | `lib/stc/chart-manager.ts` |
| 2 | `scripts/generate_milestone_context.sh` |
| 2 | `miadi-code/src/mcp/coaia-client.ts` |
| 2 | `miadi-code/src/history.ts` |
| 2 | `miadi-code/package.json` |
| 2 | `mcp_server/src/tools/pde-tools.ts` |
| 2 | `.github-hooks/stc` |
| 2 | `.github-hooks/ping` |
| 2 | `.github-hooks/newsessionuuid` |
| 2 | `.github-hooks/handlers/generate_milestone_context.sh` |
| 1 | `scripts/test-stc-integration.sh` |
| 1 | `miadi-code/src/types/coaia-jsonl.ts` |
| 1 | `miadi-code/src/mcp/file-chart-client.ts` |
| 1 | `miadi-code/src/hooks.ts` |
| 1 | `miadi-code/src/engines/runner.ts` |
| 1 | `mcp_server/src/tools/integration-tools.ts` |
| 1 | `mcp_server/src/api-client.ts` |
| 1 | `lib/stc-bot-detector.ts` |
| 1 | `lib/pde-types.ts` |
| 1 | `.github-hooks/stcmastery` |
| 1 | `.github-hooks/stckin` |
| 1 | `.github-hooks/stcissue` |
| 1 | `.github-hooks/stcgoal` |
| 1 | `.github-hooks/push` |
| 1 | `components/live-story-monitor/narrative-mirror.tsx` |
| 1 | `app/live-story-monitor/page.tsx` |
| 1 | `app/api/stc/store-mention/route.ts` |
| 1 | `app/api/stc/charts/route.ts` |

### B — three readings: specs and docs

| hits | path |
|---:|---|
| 33 | `rispecs/live-story-monitor/02-speclang-events-integration.spec.md` |
| 27 | `rispecs/live-story-monitor/05-integration-points.spec.md` |
| 22 | `rispecs/live-story-monitor/01-types.spec.md` |
| 20 | `miadi-code/rispecs/pde-inquiry-routing.spec.md` |
| 17 | `rispecs/live-story-monitor/00-live-story-monitor-master.spec.md` |
| 16 | `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md` |
| 13 | `rispecs/mcp-server/00-mcp-server-master.spec.md` |
| 13 | `miadi-code/MISSION_251231.md` |
| 12 | `rispecs/live-story-monitor/README.md` |
| 10 | `rispecs/miadi-code/stc/SPEC.md` |
| 10 | `rispecs/live-story-monitor/STATUS.md` |
| 8 | `rispecs/miadi-code/SPEC.md` |
| 8 | `miadi-code/rispecs/app.specs.md` |
| 7 | `rispecs/github-hooks/MIGRATION.md` |
| 5 | `rispecs/cross-attention-narrative-memory/STATUS.md` |
| 4 | `rispecs/README.md` |
| 4 | `miadi-code/README.md` |
| 4 | `android/storyteller/specs/system_instructions.txt` |
| 3 | `rispecs/pde-web-ui/SPEC.md` |
| 3 | `rispecs/narrative-clustering-314/inventory.md` |
| 3 | `rispecs/miadi-code/pde/pde-structural-thinking-automation.rispec.md` |
| 3 | `miadi-code/ROADMAP.md` |
| 3 | `.github-hooks/README.md` |
| 3 | `android/storyteller/specs/api_spec.openapi.md` |
| 2 | `rispecs/Storytelling_Lattice.spec.md` |
| 2 | `rispecs/stc-bot-monitoring/STATUS.md` |
| 2 | `rispecs/edgehub-ava/agent-system/STATUS.md` |
| 2 | `rispecs/capture-vocabulary.spec.md` |
| 2 | `mcp_server/README.md` |
| 1 | `rispecs/pde-web-ui/STATUS.md` |
| 1 | `rispecs/miadi-code/STATUS.md` |
| 1 | `rispecs/miadi-code/pde/SPEC.md` |
| 1 | `rispecs/mcp-server/STATUS.md` |
| 1 | `rispecs/community/00-community-layer-overview.rispec.md` |
| 1 | `rispecs/ceremony/COMPATIBILITY.md` |
| 1 | `packages/stcbots/HANDLERS.md` |
| 1 | `mcp_server/ROLES.md` |
| 1 | `.hermes/codex-wave/runtime-contracts/runtime-map.md` |
| 1 | `docs/milestone-chain-orchestration.md` |
| 1 | `app/api/CLAUDE.md` |

### C — three readings: public doc pages

| hits | path |
|---:|---|
| 27 | `app/docs/apis/playful_pedagogue_iii.yml` |
| 23 | `app/docs/kids/three-universes/page.tsx` |
| 21 | `app/docs/kids/coherence-scoring/page.tsx` |
| 12 | `app/docs/kids/story-live-monitor/page.tsx` |
| 11 | `app/docs/kids/narrative-bridge-interactive/page.tsx` |
| 9 | `app/docs/apis/gpt/page.tsx` |
| 8 | `app/docs/kids/cross-attention-narrative/page.tsx` |
| 6 | `app/docs/kids/page.tsx` |
| 6 | `app/docs/kids/narrative-lattice-interactive/page.tsx` |
| 6 | `app/docs/apis/a2a-learning.yml` |
| 2 | `app/docs/miadi-agent/page.tsx` |
| 1 | `app/docs/story-studio/_data.ts` |
| 1 | `app/docs/apis/page.tsx` |

### D — terminal grouping

| hits | path |
|---:|---|
| 58 | `rispecs/tide-runtime/multiverse-context-research.md` |
| 36 | `rispecs/tide-runtime/deep-dive-review/02-proposed-multiverse-context-spec-additions.md` |
| 23 | `rispecs/tide-runtime/deep-dive-review/05-miadi-wiki-upgrade-proposal.md` |
| 18 | `rispecs/tide-runtime/13-tmuxai-observe-act-harness.spec.md` |
| 18 | `rispecs/tide-runtime/00-tide-runtime-v1.spec.md` |
| 15 | `rispecs/tide-runtime/deep-dive-review/01-deep-dive-review.md` |
| 14 | `rispecs/tide-runtime/deep-dive-review/schemas/universe-context-state.v1.schema.json` |
| 11 | `rispecs/tide-runtime/deep-dive-review/06-application-checklist.md` |
| 7 | `foundations/tide-runtime-tmuxai/intent-understanding.md` |
| 5 | `foundations/tide-runtime-tmuxai/synthesis.md` |
| 3 | `rispecs/tide-runtime/proposals/named-sessions-first-class-surface.proposal.md` |
| 3 | `rispecs/tide-runtime/deep-dive-review/schemas/session-continuity-payload.v1.schema.json` |
| 3 | `rispecs/tide-runtime/deep-dive-review/04-miadi-code-parity-matrix.md` |
| 3 | `rispecs/tide-runtime/deep-dive-review/00-index.md` |
| 2 | `rispecs/tide-runtime/deep-dive-review/schemas/approval-proposal.v1.schema.json` |
| 2 | `rispecs/tide-runtime/deep-dive-review/schemas/a2a-task-request.v1.schema.json` |
| 2 | `rispecs/tide-runtime/00-tide-runtime-master.spec.md` |
| 2 | `packages/hooks-core/docs/distributed-event-architecture.md` |
| 1 | `runtime/tide-runtime/tide_runtime/focus.py` |
| 1 | `rispecs/tide-runtime/STATUS.md` |
| 1 | `rispecs/tide-runtime/deep-dive-review/03-a2a-runtime-contract-recommendations.md` |
| 1 | `packages/hooks-core/src/envelope.ts` |
| 1 | `packages/hooks-core/docs/event-taxonomy.md` |
| 1 | `foundations/tide-runtime-tmuxai/source-ledger.yaml` |
| 1 | `foundations/tide-runtime-tmuxai/context-layer.md` |
| 1 | `foundations/terminal-workspace-orchestration/context-layer.md` |

### E1 — a world a creator makes

| hits | path |
|---:|---|
| 44 | `stories/multiverse_3act_2512012121/episodes/s01e03-spiral-complete.ncp.json` |
| 43 | `stories/multiverse_3act_2512012121/auto-generator/generate_episode.py` |
| 30 | `stories/multiverse_3act_2512012121/episodes/SESSION-claude-ai-agent-emergence-251214.json` |
| 26 | `stories/multiverse_3act_2512012121/episodes/s01e04-live-story-monitor-emergence.ncp.json` |
| 25 | `stories/multiverse_3act_2512012121/episodes/s01e02-cross-session-coherence.ncp.json` |
| 23 | `stories/multiverse_3act_2512012121/episodes/s01e01-pilot.ncp.json` |
| 22 | `stories/multiverse_3act_2512012121/episodes/s01e04-live-story-monitor-emergence.md` |
| 21 | `stories/multiverse_3act_2512012121/MULTIVERSE_3ACT_ANALYSIS_251231.md` |
| 21 | `stories/multiverse_3act_2512012121/episodes/s01e05-newsessionuuid-handler-emergence.ncp.enhanced.json` |
| 20 | `stories/multiverse_3act_2512012121/episodes/s01e03-spiral-complete.ncp.enhanced.json` |
| 19 | `stories/multiverse_3act_2512012121/sessions/5baaad5e-009c-4947-ae83-68204df888aa/EMERGING_PATTERNS.md` |
| 19 | `stories/multiverse_3act_2512012121/episodes/s01e01-pilot.ncp.enhanced.json` |
| 18 | `stories/multiverse_3act_2512012121/episodes/s01e06-the-crucible-of-conversation.ncp.json` |
| 18 | `stories/multiverse_3act_2512012121/episodes/s01e03-spiral-complete.md` |
| 16 | `stories/multiverse_3act_2512012121/sessions/5baaad5e-009c-4947-ae83-68204df888aa/SESSION_SUMMARY.md` |
| 16 | `stories/multiverse_3act_2512012121/episodes/SESSION-IMPORT-GUIDE.md` |
| 16 | `stories/multiverse_3act_2512012121/episodes/s01e05-newsessionuuid-handler-emergence.md` |
| 15 | `stories/multiverse_3act_2512012121/episodes/.series-continuity-guide.md` |
| 15 | `app/articles/files/tv-series-universe-analysis-technical-storytelling-framework.md` |
| 14 | `stories/multiverse_3act_2512012121/sessions/eef01cad-7b05-48b7-af3a-afe8225bc076/NCPSESSION.md` |
| 14 | `stories/multiverse_3act_2512012121/sessions/5baaad5e-009c-4947-ae83-68204df888aa/s01e04-live-story-monitor-emergence.md` |
| 14 | `stories/multiverse_3act_2512012121/episodes/.github/copilot-instructions.md` |
| 13 | `stories/multiverse_3act_2512012121/episodes/s01e06-the-crucible-of-conversation.ncp.enhanced.json` |
| 13 | `stories/multiverse_3act_2512012121/episodes/s01e02-cross-session-coherence.ncp.enhanced.json` |
| 13 | `stories/multiverse_3act_2512012121/BOOTSTRAP-SERIES-CONTEXT.md` |
| 12 | `stories/multiverse_3act_2512012121/sessions/5baaad5e-009c-4947-ae83-68204df888aa/TRACE_OBSERVATION_FINAL.md` |
| 12 | `stories/multiverse_3act_2512012121/sessions/3644594f-5784-4564-a2de-a790b16e318f/CLAUDE.md` |
| 11 | `stories/multiverse_3act_2512012121/episodes/s01e06-perplexity-protocol.md` |
| 10 | `stories/multiverse_3act_2512012121/sessions/5baaad5e-009c-4947-ae83-68204df888aa/NARRATIVE_BEATS.md` |
| 10 | `archives/stories/catalyst-of-change/story_catalyst_of_change.ncp.json` |
| 9 | `stories/multiverse_3act_2512012121/sessions/3644594f-5784-4564-a2de-a790b16e318f/OBSERVATIONS.md` |
| 9 | `stories/multiverse_3act_2512012121/3ACT.md` |
| 8 | `stories/multiverse_3act_2512012121/episodes/EPISODE-TEMPLATE.md` |
| 7 | `stories/multiverse_3act_2512012121/PRELAUNCHING_NARRATIVE.md` |
| 7 | `stories/multiverse_3act_2512012121/JUNG_ARCHETYPAL_TOOLS.md` |
| 6 | `stories/multiverse_3act_2512012121/scratchpads/251208-GUILLAUME.md` |
| 6 | `stories/multiverse_3act_2512012121/episodes/OPERATIONAL-ARTIFACTS-SUMMARY.md` |
| 5 | `stories/multiverse_3act_2512012121/sessions/98c18eda-7539-46a2-8d73-fd6dc7070f7b/README.md` |
| 5 | `stories/multiverse_3act_2512012121/episodes/s01e01-pilot.md` |
| 4 | `stories/multiverse_3act_2512012121/sessions/3644594f-5784-4564-a2de-a790b16e318f/output/251213081023.txt` |
| 4 | `stories/multiverse_3act_2512012121/scenarios/newsession-webhook-integration.md` |
| 4 | `stories/multiverse_3act_2512012121/README.md` |
| 4 | `stories/multiverse_3act_2512012121/episodes/s02e02-the-western-fire.ncp.json` |
| 4 | `stories/multiverse_3act_2512012121/episodes/s02e01-the-southern-gate.ncp.json` |
| 3 | `stories/multiverse_3act_2512012121/sessions/5baaad5e-009c-4947-ae83-68204df888aa/README.md` |
| 3 | `stories/multiverse_3act_2512012121/episodes/s01e06-the-crucible-of-conversation.md` |
| 3 | `stories/multiverse_3act_2512012121/episodes/s01e02-cross-session-coherence.md` |
| 2 | `stories/multiverse_3act_2512012121/sessions/810428ec-4ca2-4175-afa5-03aec7256356/raw_input_launch.sh` |
| 2 | `stories/multiverse_3act_2512012121/sessions/3644594f-5784-4564-a2de-a790b16e318f/coaia-narrative/output/251213085314.txt` |
| 2 | `stories/multiverse_3act_2512012121/scenarios/firekeeper-usage.md` |
| 2 | `stories/multiverse_3act_2512012121/episodes/s01e05-session-becomes-visible.md` |
| 1 | `stories/multiverse_3act_2512012121/STPB/CLAUDE.md` |
| 1 | `stories/multiverse_3act_2512012121/sessions/3644594f-5784-4564-a2de-a790b16e318f/810428ec-4ca2-4175-afa5-03aec7256356/output/251213081541.txt` |
| 1 | `stories/multiverse_3act_2512012121/schema/ncp-schema.json` |
| 1 | `stories/multiverse_3act_2512012121/PRELAUNCHING_CEREMONIAL.md` |
| 1 | `stories/multiverse_3act_2512012121/CLAUDE.md` |
| 1 | `foundations/narrative-studies-and-digital-storytelling/field.md` |

### E2 — Dramatica / NCP class

| hits | path |
|---:|---|
| 15 | `packages/ncp-story-studio/mia-ncp-studio-enhancements-260820-rispecs-45cdd676-ba35-47bb-ab1e-cc52997eeff1-app-overview-perplexity.md` |
| 13 | `packages/ncp-story-studio/assets/examples/miadi/catalyst-of-change.json` |
| 6 | `packages/ncp-story-studio/src/terminology/generated.ts` |
| 6 | `packages/ncp-story-studio/assets/terminology.json` |
| 3 | `packages/ncp-story-studio/assets/examples/the-shawshank-redemption.json` |
| 2 | `packages/ncp-story-studio/src/schema/read.ts` |
| 2 | `packages/ncp-story-studio/PHASES.md` |
| 1 | `packages/ncp-story-studio/src/schema/generated.ts` |
| 1 | `packages/ncp-story-studio/src/schema/generated-terms.ts` |
| 1 | `packages/ncp-story-studio/assets/ncp-schema.json` |
| 1 | `packages/ncp-story-studio/AGENTS.md` |
| 1 | `app/ncp/components/studio-client.tsx` |

### F — dated records

| hits | path |
|---:|---|
| 127 | `samples/logs/logs-webhook-output.log` |
| 72 | `archives/MISSION_251231.md` |
| 58 | `.mia/multiverse-context--deep-search--report--perplexity--2604291402--28ec34ab-0855-4d51-b381-011b6e34253e.md` |
| 30 | `archives/NARRATIVE_BEATS_IMPLEMENTATION_SUMMARY.md` |
| 28 | `archives/KIDS_DOCUMENTATION_UPGRADE_PLAN.md` |
| 24 | `archives/NARRATIVE_BEATS_RETRIEVAL.md` |
| 23 | `archives/IMPLEMENTATION_SUMMARY_NARRATIVE_FEATURES.md` |
| 19 | `archives/DOCUMENTATION_INDEX.md` |
| 18 | `.mia/multiverse-context-spec.md` |
| 18 | `archives/VISITOR_EXPERIENCE_PREVIEW.md` |
| 10 | `.pde/jgwill/src/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/deep-search/stc-hooks-analysis.md` |
| 10 | `.pde/2604291417--d9bd4072-b512-4989-8c05-267572d2d69e/pde-d9bd4072-b512-4989-8c05-267572d2d69e.json` |
| 9 | `.pde/2604291417--d9bd4072-b512-4989-8c05-267572d2d69e/pde-d9bd4072-b512-4989-8c05-267572d2d69e.md` |
| 9 | `.mia/260429191911.claude-pr-267-review-01.txt` |
| 8 | `.pde/2604291405--c8768ccc-78e0-4b05-97e2-565215da610a/pde-c8768ccc-78e0-4b05-97e2-565215da610a.md` |
| 8 | `.pde/2604291405--c8768ccc-78e0-4b05-97e2-565215da610a/pde-c8768ccc-78e0-4b05-97e2-565215da610a.json` |
| 7 | `ROADMAP.md` |
| 6 | `miadi-code/issue---miadisabelle--workspace-24--miadi-code-testing-2601230639--19b3b1ae-5276-4f52-adec-7dfa4e35dae2/NEXT_STEPS.md` |
| 6 | `.mia/2604291951--miadi-pr-267_rispecs_hermes-navigator_______Produc.perplexity.md` |
| 6 | `archives/rispecs/skills/mcp/05-github-narrative-bridge.spec.md` |
| 5 | `.pde/2603060653--0d8de795-5e39-4b5e-b333-cf870bd815ee/deep-search/findings.md` |
| 5 | `miadi-code/issue---miadisabelle--workspace-24--miadi-code-testing-2601230639--19b3b1ae-5276-4f52-adec-7dfa4e35dae2/MIA.md` |
| 4 | `.pde/jgwill/src/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/deep-search/schema-compatibility.md` |
| 4 | `.pde/0d8de795-5e39-4b5e-b333-cf870bd815ee.md` |
| 4 | `.pde/0d8de795-5e39-4b5e-b333-cf870bd815ee.json` |
| 4 | `miadi-code/issue---miadisabelle--workspace-24--miadi-code-testing-2601230639--19b3b1ae-5276-4f52-adec-7dfa4e35dae2/miadi-prompt-structural-improvements.md` |
| 4 | `archives/rispecs/context-layer.kin.md` |
| 4 | `archives/DOCUMENTATION_CHECKLIST.md` |
| 3 | `TUG.md` |
| 3 | `.miette/260912.md` |
| 3 | `miadi-code/issue---miadisabelle--workspace-24--miadi-code-testing-2601230639--19b3b1ae-5276-4f52-adec-7dfa4e35dae2/MMOT.md` |
| 3 | `archives/rispecs/skills/rise-pde-session-multi-agents/SKILL-v2-evolution.md` |
| 3 | `archives/rispecs/context-layer.spec.md` |
| 2 | `STCISSUE.md` |
| 2 | `STCGOAL.md` |
| 2 | `.pde/jgwill/src/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/miette/CLAUDE.md` |
| 2 | `.pde/jgwill/src/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/deep-search/rispecs-survey.md` |
| 2 | `.pde/2604291405--c8768ccc-78e0-4b05-97e2-565215da610a/steers/260429141059.md` |
| 2 | `.pde/2604291405--c8768ccc-78e0-4b05-97e2-565215da610a/steers/260429140950.md` |
| 2 | `.pde/2604291405--c8768ccc-78e0-4b05-97e2-565215da610a/steers/260429140811.md` |
| 2 | `.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/PLATFORM-NEEDS.md` |
| 2 | `.mia/hermes-navigator-terminator-first-proof/README.md` |
| 2 | `miadi-code/issue---miadisabelle--workspace-24--miadi-code-testing-2601230639--19b3b1ae-5276-4f52-adec-7dfa4e35dae2/MIETTE.md` |
| 2 | `archives/rispecs/skills/pde-review-companion/SKILL-v2-evolution.md` |
| 1 | `.tushell/260301.md` |
| 1 | `.pde/jgwill/src/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/mia/CLAUDE.md` |
| 1 | `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/copilot-wave2-session.md` |
| 1 | `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/copilot-wave1-session.md` |
| 1 | `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/COPILOT-WAVE1-REPORT.md` |
| 1 | `.pde/2605190203--6f129af3-0c46-473f-a55e-391d35f801e3/LAUNCH.copilot-orchestration.sh` |
| 1 | `.pde/2604291809--90706a5d-d54c-41b2-8de2-a8bb6d976c33--orchestration-prep/context-pack.md` |
| 1 | `.pde/2604291405--c8768ccc-78e0-4b05-97e2-565215da610a/steers/260430181005.md` |
| 1 | `.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/TUSHELL.md` |
| 1 | `.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/deep-search/SOUTH-SYNTHESIS.md` |
| 1 | `.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/deep-search/hook-behavior-and-charting-api.md` |
| 1 | `.pde/2603060653--validation-checklist.md` |
| 1 | `.miette/260329.md` |
| 1 | `.mia/hermes-navigator-wezterm-lua-adapter/README.md` |
| 1 | `archives/WHAT_IS_NEW.md` |
| 1 | `archives/rispecs/skills/rise-pde-session/SKILL-v2-evolution.md` |

### G — external or generic

| hits | path |
|---:|---|
| 4 | `foundations/sources/HAWK/2507.04067v1.pdf` |
| 1 | `packages/review-service/skills/miadi-review/cache/GPT_6_Astra_Autonomous_Computer_Use_and_Engineering_Review.54cdcc10-f0a8-4d40-bad6-851ec8b0dbe2.latest.md` |

