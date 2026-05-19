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
| `app/api/narrative-bridge/analyze/route.ts` | Three-universe event analysis (Engineer/Ceremony/Story Engine) | Caches analysis in `ncp:event:{event_id}` with 24h TTL |
| `app/api/narrative-bridge/create-beat/route.ts` | Story beat creation from analysis | Writes `ncp:beats:{YYYY-MM-DD}`, `ncp:beat:{beatId}`, `ncp:beats:current:latest` |
| `app/api/narrative-bridge/beats/route.ts` | Beat retrieval + filtering + pagination | Reads daily beat lists first, hash fallback for legacy |
| `app/api/narrative-bridge/get-position/route.ts` | Narrative position/act/phase summary | Derives position from recent beat lists |
| `app/api/narrative-bridge/reindex/route.ts` | Legacy beat migration utility | Reindexes hash-only beats into daily lists |
| `app/api/narrative-bridge/cross-attention/route.ts` | Cross-attention memory-bank experiments | Separate GRCA memory bank flow; useful for later semantic clustering enrichment |
| `app/api/narrative-performance/route.ts` | Narrative performance session lifecycle | Stores session keys as `performance:<id>` (TS side) |

### Python parity/runtime surfaces

| Path | Role | Parity note |
|---|---|---|
| `miadi_py/routes/narrative_bridge.py` | Bridge info endpoint | Python parity surface for `/api/narrative-bridge` |
| `miadi_py/routes/narrative_bridge_create_beat.py` | Beat creation parity | Mirrors TS beat structure + Redis keys |
| `miadi_py/routes/narrative_bridge_beats.py` | Beat retrieval parity | Mirrors TS query/filter behavior |
| `miadi_py/routes/narrative_performance.py` | Performance session parity core | Uses `performance:session:<id>` prefix (key-pattern mismatch risk vs TS) |
| `miadi_py/routes/narrative_performance_initialize.py` | Performance initialization | Python-only extension around AVEN segmentation |
| `miadi_py/routes/narrative_performance_transition.py` | Performance section transitions | Python-only auxiliary route |
| `miadi_py/routes/narrative_performance_settings.py` | Performance settings updates | Python-only auxiliary route |
| `miadi_py/routes/narrative_performance_status.py` | Performance status updates | Python-only auxiliary route |
| `miadi_py/routes/github_narrative_integration.py` | GitHub event -> narrative performance templates | Narrative triage precursor; stores `github_narrative_<ts>` blobs |
| `miadi_py/main.py` | Route registration authority for Python API | Confirms all narrative parity endpoints are wired |

### MCP tool surfaces

| Path | Role | Notes |
|---|---|---|
| `mcp_server/src/tools/narrative-bridge-tools.ts` | Client wrappers for analyze/create-beat/get-position/list-beats | Consumes API contracts from narrative bridge routes |
| `mcp_server/src/tools/narrative-performance-tools.ts` | Narrative performance MCP wrappers | Delegates to API client, no clustering logic |
| `mcp_server/src/index.ts` | MCP tool registration | Registers `miadi-analyze-narrative-event`, `miadi-create-story-beat`, `miadi-process-webhook-event`, `miadi-get-narrative-position` |
| `mcp_server/src/types.ts` | Shared TS contract types | Defines `ThreeUniverseAnalysis`, `StoryBeat`, `NarrativePosition`, `BeatsQuery` |

### Webhook routing + processing

| Path | Role | Notes |
|---|---|---|
| `.github-hooks/narrative_processor.sh` | Universal webhook->narrative orchestration | Calls `/api/narrative-bridge/analyze` then `/create-beat`, logs and fallback logic |
| `.github-hooks/README.md` | Hook architecture + event flow documentation | Documents issue hook + narrative processor chain |
| `.github-hooks/` | Event-specific scripts (`issues`, `push`, etc.) | Runtime entry for fragment creation before clustering |

### UI/docs surfaces connected to narrative runtime

| Path | Role | Notes |
|---|---|---|
| `app/docs/narrative-beats.md` | Human-facing beat system doc | Documents tri-universe model, Redis keys, retrieval patterns |
| `components/live-story-monitor/narrative-mirror.tsx` | Display/export of live narrative scene | Story display/export, but no clustering/triage metadata yet |

## Specs and design references

| Path | Type | Relevance to #314 |
|---|---|---|
| `rispecs/narrative-clustering-314/story-forms-and-beats-rise.md` | Active issue RISE anchor | Defines Story Form / Story Beat / Narrative Bucket framing |
| `rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json` | Shared contract artifact (draft) | Canonical JSON Schema for normalized event + bucket shape |
| `rispecs/skills/mcp/05-github-narrative-bridge.spec.md` | MCP skill spec | Existing analyze->beat->position pipeline reference |
| `rispecs/skills/mcp/03-narrative-creation.spec.md` | MCP skill spec | Narrative creation/performance capability context |
| `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md` | Experimental spec | Memory-bank and cross-attention ideas for later enrichment |
| `rispecs/coaia-narrative-integration.spec.md` | Integration spec | Submodule/local-mirror boundary pattern relevant for NCP guidance |
| `rispecs/coaia-narrative-integration.kin.md` | Kinship/context spec | Dependency propagation and stewardship model |
| `narrative-map.md` | Branch narrative note | Current storyline snapshot (historical branch framing) |

## Historical attempts / archival docs

| Path | Why classify as historical |
|---|---|
| `archives/NARRATIVE_BEATS_IMPLEMENTATION_SUMMARY.md` | Useful reference for past architecture and key patterns, but not runtime source of truth |
| `archives/NEXT_STEPS_IMPLEMENTATION_SUMMARY.md` | Prior plan material, not an execution contract |
| `MISSION_251231.md` | Historical mission narrative; useful context but stale for active runtime boundaries |

## Samples and payload conventions

| Path | Type | Observed shape |
|---|---|---|
| `samples/issues/*.json` | Stored issue webhook samples | Wrapper object: `{ key, type, value: { type, payload, timestamp }, timestamp }` |
| `samples/push/*.json` | Stored push webhook samples | Same wrapper, with large commit arrays and changed-path evidence |

Representative samples checked:
- `samples/issues/github:webhook:250702104207.json`
- `samples/push/github:webhook:250630200043.json`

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
- Bucket namespace decision for this repair pass:
  - keep phase-1 bucket keys in `ncp:*` (`ncp:bucket:*`, `ncp:buckets:*`, `ncp:bucket:review:queue`)

## Shared contract artifact (selected)

- Canonical contract format: JSON Schema
- Canonical artifact path: `rispecs/narrative-clustering-314/contracts/narrative-bucket.contract.schema.json`
- Runtime-specific TS/Python types should be generated or synchronized from this artifact, not hand-diverged.

## Upstream/submodule references and status in this checkout

| Path | Upstream | Intended role | Current checkout status |
|---|---|---|---|
| `lib/ncp` | `git@github.com:avadisabelle/holisticagnostic-narrative-context-protocol.git` | Upstream schema authority for NCP | Directory exists but content not initialized in this clone (no docs files present locally) |
| `lib/coaia-narrative` | `git@github.com:avadisabelle/coaia-narrative.git` | Upstream reference for COAIA schema/tooling | Submodule path exists but content is not initialized in this clone |

Boundary reminder for #314:
- Keep runtime behavior in Miadi runtime code.
- Keep submodules as schema/reference authorities unless a deliberate boundary change is specified.
