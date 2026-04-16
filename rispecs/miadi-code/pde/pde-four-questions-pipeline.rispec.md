# RISE Specification: PDE Four Questions Pipeline — miaco→miadi Port

## Status: 📋 PROPOSED

**Version**: 0.1.0
**Module**: `miadi-code/src/pde/` + `miadi-code/src/mcp-pde/`
**Last Updated**: 2025-07-14
**Related**: jgwill/src#440, structural-thinking-interactive-protocol.rispec.md
**Source Implementation**: `mia-code/miaco/src/commands/pde-to-st.ts`, `mia-code/miaco/src/commands/qmd-inquiry-decompose.ts`

---

## R — Reverse Engineering

### What Exists in miaco (source)

Three new commands implemented and tested (10 cycles, 5 diverse PDE inputs):

1. **`miaco qmd search|query`** — Docker-aware wrapper for qmd knowledge base. Executes `docker exec mia-qmd /usr/bin/qmd <mode> <query>`. Two modes: `search` (fast BM25) and `query` (semantic expansion + reranking, slow on CPU).

2. **`miaco qmd-inquiry-decompose run --pde <uuid>`** — Extracts facets from a PDE decomposition (primary action, secondary intents, ambiguities, action items), runs them as `qmd search` queries (fast) and optionally `qmd query` on ambiguities (semantic). Writes `pde-inquiry-enrichment.md` alongside PDE files.

3. **`miaco pde-to-st run --pde <uuid>`** — Reads PDE markdown (+ optional enrichment), wraps with a structural thinking system prompt encoding the Four Questions discipline, sends to engine, cleans output, writes `pde-four-questions.md`. Handles legacy flat and new folder PDE formats. Truncates large PDEs (>6KB) and enrichments (>3KB). Auto-strips code fences and preamble from engine output.

### Structural Qualities Worth Preserving

- **Trigger-driven question generation**: Each question type has explicit trigger conditions (vague pictures → Information, undefined terms → Clarification, hedging language → Implication, contradictions → Discrepancy)
- **Source tracing**: Every question cites its PDE source (`[from ambiguity: "..."]`, `[from intent: "..."]`)
- **Dual-mode enrichment**: Fast keyword search + slow semantic search, with graceful timeout handling for CPU-bound environments
- **Engine-agnostic**: Same engine dispatch as `miaco decompose run` with fallback and cost guards

---

## I — Intent Extraction

### Desired Outcome

Miadi's MCP PDE server generates Four Questions from decompositions, stores them in Redis alongside the PDE, and serves them through the web UI at `@Miadi/app/api/pde` and `@Miadi/app/pde`.

### Intent: Extend MCP PDE server

Add two new MCP tools to `miadi-code/src/mcp-pde/mcp-server.ts`:

| Tool | Input | Output |
|------|-------|--------|
| `pde_enrich` | `{ id, workdir? }` | Enrichment results from qmd (requires qmd docker access) |
| `pde_four_questions` | `{ id, engine?, model?, workdir? }` | Four Questions markdown generated from PDE + optional enrichment |

### Intent: Redis storage

Store companion artifacts (enrichment, four-questions) in Redis alongside the decomposition, keyed by PDE UUID:
- `pde:<uuid>:enrichment` — enrichment markdown
- `pde:<uuid>:four-questions` — Four Questions markdown
- `pde:<uuid>:meta` — metadata including timestamps, engine used, hit counts

### Intent: Storage format alignment

Adopt miaco's `.pde/<YYMMDDHHmm>--<uuid>/` folder convention. Currently miadi-code's MCP PDE may store differently. Align before adding new artifacts.

### Intent: Web UI endpoints

- `GET /api/pde/:uuid/four-questions` — returns Four Questions markdown
- `GET /api/pde/:uuid/enrichment` — returns enrichment data
- Page at `/pde/:uuid` shows full decomposition + enrichment + Four Questions in tabs

---

## S — Specification

### Architecture

\`\`\`
miadi-code MCP PDE Server
├── pde_decompose        (existing)
├── pde_parse_response   (existing)
├── pde_get              (existing)
├── pde_list             (existing)
├── pde_export_markdown  (existing)
├── pde_enrich           (NEW — qmd integration)
└── pde_four_questions   (NEW — Four Questions generation)

Redis Keys
├── pde:<uuid>:result         (existing DecompositionResult)
├── pde:<uuid>:enrichment     (NEW)
├── pde:<uuid>:four-questions  (NEW)
└── pde:<uuid>:meta           (NEW)

@Miadi/app
├── /api/pde/:uuid             (existing)
├── /api/pde/:uuid/enrichment  (NEW)
├── /api/pde/:uuid/four-questions (NEW)
└── /pde/:uuid                 (existing page, add tabs)
\`\`\`

### System Prompt

Port the Four Questions system prompt from `miaco/src/commands/pde-to-st.ts::buildFourQuestionsPrompt()`. Key elements:
- Step 2 (Picture What Is Said) applied to PDE
- Four trigger conditions for each question type
- Source tracing requirement
- Output format (markdown with sections per question type + structural picture summary)
- Discipline: questions only from PDE picture, not external models

### QMD Integration

Port the docker-based qmd execution from `miaco/src/commands/qmd.ts::qmdExec()`. In miadi-code, this may run within the same docker network or require network-mode configuration.

---

## E — Export

### Acceptance Criteria

1. `pde_four_questions` tool generates valid Four Questions markdown with source tracing
2. `pde_enrich` tool runs qmd search/query and stores results
3. Both tools store results in Redis and filesystem (dual-write)
4. Web UI shows Four Questions in a tab alongside the decomposition
5. Storage format uses `.pde/<YYMMDDHHmm>--<uuid>/` convention
6. Four Questions honor the trigger-driven discipline (no question type forced if no trigger exists)

### Migration Path

1. Align `.pde/` folder format with miaco convention
2. Add `pde_enrich` and `pde_four_questions` MCP tools
3. Add Redis keys for new artifacts
4. Add API endpoints
5. Add web UI tab
6. Test with the interactive annotation protocol from `structural-thinking-interactive-protocol.rispec.md`
