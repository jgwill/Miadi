# Inventory — issue #314 narrative clustering

Traceability: jgwill/Miadi#314

## Classification map

- **Live runtime code (active surfaces)**: Next.js API routes, Python parity routes, MCP tool registrations, webhook hook scripts, UI components.
- **Specs/docs (active guidance)**: rispecs + app/docs that define/describe narrative behavior.
- **Historical attempts / archive references**: `archives/`, older mission docs, one-off summaries.
- **Samples/test fixtures**: `samples/issues/`, `samples/push/` payload captures.
- **Upstream/submodule references**: `lib/ncp`, `lib/coaia-narrative` as schema/reference authorities.

## Live runtime code

### TypeScript app API/runtime

| Path | Role | Storage/contract notes |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/analyze/route.ts` | Three-perspective event analysis (Engineer/Ceremony/Story Engine) | Caches analysis in `ncp:event:{event_id}` with 24h TTL |
| `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/create-beat/route.ts` | Story beat creation from analysis | Writes `ncp:beats:{YYYY-MM-DD}`, `ncp:beat:{beatId}`, `ncp:beats:current:latest` |
| `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/beats/route.ts` | Beat retrieval + filtering + pagination | Reads daily beat lists first, hash fallback for legacy |
| `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/get-position/route.ts` | Narrative position/act/phase summary | Derives position from recent beat lists |
| `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/reindex/route.ts` | Legacy beat migration utility | Reindexes hash-only beats into daily lists |
| `/home/runner/work/Miadi/Miadi/app/api/narrative-bridge/cross-attention/route.ts` | Cross-attention memory-bank experiments | Separate GRCA memory bank flow; useful for later semantic clustering enrichment |
| `/home/runner/work/Miadi/Miadi/app/api/narrative-performance/route.ts` | Narrative performance session lifecycle | Stores session keys as `performance:<id>` (TS side) |

### Python parity/runtime surfaces

| Path | Role | Parity note |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge.py` | Bridge info endpoint | Python parity surface for `/api/narrative-bridge` |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_create_beat.py` | Beat creation parity | Mirrors TS beat structure + Redis keys |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_bridge_beats.py` | Beat retrieval parity | Mirrors TS query/filter behavior |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance.py` | Performance session parity core | Uses `performance:session:<id>` prefix (key-pattern mismatch risk vs TS) |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_initialize.py` | Performance initialization | Python-only extension around AVEN segmentation |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_transition.py` | Performance section transitions | Python-only auxiliary route |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_settings.py` | Performance settings updates | Python-only auxiliary route |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/narrative_performance_status.py` | Performance status updates | Python-only auxiliary route |
| `/home/runner/work/Miadi/Miadi/miadi_py/routes/github_narrative_integration.py` | GitHub event -> narrative performance templates | Narrative triage precursor; stores `github_narrative_<ts>` blobs |
| `/home/runner/work/Miadi/Miadi/miadi_py/main.py` | Route registration authority for Python API | Confirms all narrative parity endpoints are wired |

### MCP tool surfaces

| Path | Role | Notes |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/mcp_server/src/tools/narrative-bridge-tools.ts` | Client wrappers for analyze/create-beat/get-position/list-beats | Consumes API contracts from narrative bridge routes |
| `/home/runner/work/Miadi/Miadi/mcp_server/src/tools/narrative-performance-tools.ts` | Narrative performance MCP wrappers | Delegates to API client, no clustering logic |
| `/home/runner/work/Miadi/Miadi/mcp_server/src/index.ts` | MCP tool registration | Registers `miadi-analyze-narrative-event`, `miadi-create-story-beat`, `miadi-process-webhook-event`, `miadi-get-narrative-position` |
| `/home/runner/work/Miadi/Miadi/mcp_server/src/types.ts` | Shared TS contract types | Defines `ThreePerspectiveAnalysis`, `StoryBeat`, `NarrativePosition`, `BeatsQuery` |

### Webhook routing + processing

| Path | Role | Notes |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/.github-hooks/narrative_processor.sh` | Universal webhook->narrative orchestration | Calls `/api/narrative-bridge/analyze` then `/create-beat`, logs and fallback logic |
| `/home/runner/work/Miadi/Miadi/.github-hooks/README.md` | Hook architecture + event flow documentation | Documents issue hook + narrative processor chain |
| `/home/runner/work/Miadi/Miadi/.github-hooks/` | Event-specific scripts (`issues`, `push`, etc.) | Runtime entry for fragment creation before clustering |

### UI/docs surfaces connected to narrative runtime

| Path | Role | Notes |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/app/docs/narrative-beats.md` | Human-facing beat system doc | Documents three-perspective model, Redis keys, retrieval patterns |
| `/home/runner/work/Miadi/Miadi/components/live-story-monitor/narrative-mirror.tsx` | Display/export of live narrative scene | Story display/export, but no clustering/triage metadata yet |

## Specs and design references

| Path | Type | Relevance to #314 |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/rispecs/narrative-clustering-314/story-forms-and-beats-rise.md` | Active issue RISE anchor | Defines Story Form / Story Beat / Narrative Bucket framing |
| `/home/runner/work/Miadi/Miadi/rispecs/skills/mcp/05-github-narrative-bridge.spec.md` | MCP skill spec | Existing analyze->beat->position pipeline reference |
| `/home/runner/work/Miadi/Miadi/rispecs/skills/mcp/03-narrative-creation.spec.md` | MCP skill spec | Narrative creation/performance capability context |
| `/home/runner/work/Miadi/Miadi/rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md` | Experimental spec | Memory-bank and cross-attention ideas for later enrichment |
| `/home/runner/work/Miadi/Miadi/rispecs/coaia-narrative-integration/coaia-narrative-integration.spec.md` | Integration spec | Submodule/local-mirror boundary pattern relevant for NCP guidance |
| `/home/runner/work/Miadi/Miadi/rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md` | Kinship/context spec | Dependency propagation and stewardship model |
| `/home/runner/work/Miadi/Miadi/narrative-map.md` | Branch narrative note | Current storyline snapshot (historical branch framing) |

## Historical attempts / archival docs

| Path | Why classify as historical |
|---|---|
| `/home/runner/work/Miadi/Miadi/archives/NARRATIVE_BEATS_IMPLEMENTATION_SUMMARY.md` | Useful reference for past architecture and key patterns, but not runtime source of truth |
| `/home/runner/work/Miadi/Miadi/archives/NEXT_STEPS_IMPLEMENTATION_SUMMARY.md` | Prior plan material, not an execution contract |
| `/home/runner/work/Miadi/Miadi/MISSION_251231.md` | Historical mission narrative; useful context but stale for active runtime boundaries |

## Samples and payload conventions

| Path | Type | Observed shape |
|---|---|---|
| `/home/runner/work/Miadi/Miadi/samples/issues/*.json` | Stored issue webhook samples | Wrapper object: `{ key, type, value: { type, payload, timestamp }, timestamp }` |
| `/home/runner/work/Miadi/Miadi/samples/push/*.json` | Stored push webhook samples | Same wrapper, with large commit arrays and changed-path evidence |

Representative samples checked:
- `/home/runner/work/Miadi/Miadi/samples/issues/github:webhook:250702104207.json`
- `/home/runner/work/Miadi/Miadi/samples/push/github:webhook:250630200043.json`

## Storage conventions observed

- Event analysis cache: `ncp:event:{event_id}` (TS analyze route)
- Beat list (daily): `ncp:beats:{YYYY-MM-DD}`
- Individual beat hash: `ncp:beat:{beatId}`
- Latest beat pointer: `ncp:beats:current:latest`
- Python GitHub narrative payload text: `github_narrative_<timestamp_ms>`
- Narrative performance sessions:
  - TS route uses `performance:<id>`
  - Python routes use `performance:session:<id>`
  - This mismatch should be treated as parity debt in #314 planning

## Upstream/submodule references and status in this checkout

| Path | Upstream | Intended role | Current checkout status |
|---|---|---|---|
| `/home/runner/work/Miadi/Miadi/lib/ncp` | `git@github.com:avadisabelle/holisticagnostic-narrative-context-protocol.git` | Upstream schema authority for NCP | Directory exists but content not initialized in this clone (no docs files present locally) |
| `/home/runner/work/Miadi/Miadi/lib/coaia-narrative` | `git@github.com:avadisabelle/coaia-narrative.git` | Upstream reference for COAIA schema/tooling | Available as submodule path; runtime should keep local adapter boundaries |

Boundary reminder for #314:
- Keep runtime behavior in Miadi runtime code.
- Keep submodules as schema/reference authorities unless a deliberate boundary change is specified.
