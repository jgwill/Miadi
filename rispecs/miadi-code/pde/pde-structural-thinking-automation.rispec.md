# RISE Specification: PDE + Structural-Thinking Server-Level Automation

> **Consolidated** from `rispecs/miadi-code-pde/` on 2026-03-06.
> The canonical location for this spec is now `rispecs/miadi-code/pde/`.

## Status: 📋 PROPOSED

**Version**: 0.1.0
**Module**: `miadi-code/src/pde/` + `miadi/api/pde/` + `miadi/mcp_server/`
**Last Updated**: 2026-03-05
**Parent Spec**: [miadi-code PDE SPEC.md](./SPEC.md)

---

## R - Reverse Engineering

### Current State

Three PDE systems exist with incompatible interfaces:

1. **mcp-pde** (standalone): 5 MCP tools, `DecompositionResult` type, `.pde/` filesystem storage
2. **mcp-miadi-code-pde** (embedded): Mirrors mcp-pde + webhook dispatch to `/api/pde/webhook` → Redis
3. **miadi-code local PDE**: 5-layer pattern-based pipeline, `DecomposedPrompt` type (incompatible)

Structural-thinking validation is manual — the `pde-review-companion` skill requires a human to invoke `mcp-structural-thinking` tools separately during the 12-minute review window.

### Identified Opportunities

| Opportunity | Priority | Description |
|-------------|----------|-------------|
| READ API routes | HIGH | Retrieve stored decompositions from Miadi API |
| PDE in MCP server registry | HIGH | Register in the 107-tool registry (category 18) |
| Redis indexing | MEDIUM | Time/session queries beyond direct UUID lookup |
| Unified type system | HIGH | Canonical `DecompositionResult` across all three PDE systems |
| Partner activation | HIGH | Webhook triggers partner session automatically |
| Atomic `pde_decompose_and_store` | MEDIUM | Single-call pipeline replacing 3-step workflow |
| MCP SDK alignment | MEDIUM | miadi-code v0.6.1 → v1.17.0 |
| Webhook confirmation | MEDIUM | Confirm Redis storage success |

---

## I - Intent Extraction

### Primary Intent

Automate the full PDE+Structural-Thinking pipeline at Miadi's server level so that:
1. A main agent decomposes via miadi-code-pde → creates `.pde/` files AND stores JSON in miadi-redis
2. Server-side structural-thinking validation runs automatically on the decomposition
3. A partner LLM/orchestrator session reads validated PDE data from Redis for review

### User Stories

1. **As a main agent**, I call `pde_decompose_and_store(prompt)` and get back a decomposition that has already been structurally validated (reactive patterns flagged, three-perspective cross-check complete).

2. **As a partner agent**, I read `pde:decompositions:{uuid}` from Redis and receive both the decomposition AND the structural-thinking validation results — no separate MCP tool calls needed.

3. **As the Miadi MCP server**, I expose PDE as a new tool category (category 18: "PDE") with role-based access, adding 6 tools alongside the existing 107.

### Success Criteria

- [ ] Unified type system: `DecompositionResult` is the canonical type across all three PDE systems
- [ ] New MCP tool category: PDE (6 tools) registered in `tool-registry.ts`
- [ ] API routes: `GET /api/pde/:uuid`, `GET /api/pde/list`, `POST /api/pde/decompose`
- [ ] Redis indexing: `pde:index:timestamp` sorted set, `pde:sessions:{session_id}` lists
- [ ] Structural-thinking auto-validation: decomposition triggers `structural_thinking_observe` + `detect_reactive_patterns` + `three_perspective_analysis`
- [ ] Validation results stored alongside decomposition in Redis
- [ ] Partner notification via `pde:events:queue` includes validation status

---

## S - Specification

### New MCP Tools (Category 18: PDE)

\`\`\`typescript
// Tool 1: Atomic decompose + validate + store
miadi-pde-decompose-and-store({
  prompt: string,
  options?: { extractImplicit?: boolean, mapDependencies?: boolean },
  sessionId?: string
}) → {
  id: string,
  decomposition: DecompositionResult,
  validation: StructuralValidation,
  storagePaths: { json: string, md: string, redis: string }
}

// Tool 2: Retrieve with validation
miadi-pde-get({ id: string }) → {
  decomposition: StoredDecomposition,
  validation: StructuralValidation
}

// Tool 3: List with summaries
miadi-pde-list({ sessionId?: string, limit?: number }) → PdeSummary[]

// Tool 4: Structural validation on demand
miadi-pde-validate({ id: string }) → StructuralValidation

// Tool 5: Partner review status
miadi-pde-review-status({ id: string }) → ReviewStatus

// Tool 6: Export to partner
miadi-pde-export-for-partner({ id: string }) → PartnerPackage
\`\`\`

### Structural Validation Schema

\`\`\`typescript
interface StructuralValidation {
  timestamp: string;
  reactiveScore: number;              // 0.0–1.0 from detect_reactive_patterns
  reactivePatterns: string[];
  reframingSuggestions: string[];
  threePerspectiveAnalysis: {
    engineer: string;                 // Technical assessment
    ceremony: string;                 // Relational assessment
    storyEngine: string;              // Narrative assessment
    coherenceScore: number;           // 0.0–1.0
  };
  structuralObservation: {
    patterns: string[];
    questions: {
      information: string[];
      clarification: string[];
      implication: string[];
      discrepancy: string[];
    };
    vagueTerms: string[];
  };
  overallConfidence: number;          // 0.0–1.0
}
\`\`\`

### API Routes

\`\`\`
POST /api/pde/decompose    — Full pipeline: decompose + validate + store
GET  /api/pde/:uuid        — Retrieve decomposition + validation
GET  /api/pde/list         — List decompositions (query: ?session=&limit=)
POST /api/pde/validate     — Re-run structural validation on existing decomposition
GET  /api/pde/review/:uuid — Partner review package
\`\`\`

### Redis Schema

\`\`\`
pde:decompositions:{uuid}          — DecompositionResult JSON
pde:validations:{uuid}             — StructuralValidation JSON
pde:sessions:{session_id}          — List of decomposition UUIDs
pde:index:timestamp                — Sorted set (score=timestamp, member=uuid)
pde:events:queue                   — Event queue for partner notification
pde:reviews:{uuid}                 — Review status and partner edits
\`\`\`

### Skill Evolution

The `rise-pde-session` and `pde-review-companion` skills evolve to support the automated flow:

**rise-pde-session v2**:
- Phase 1 uses `miadi-pde-decompose-and-store` instead of separate `pde_decompose` + `pde_parse_response`
- Validation results included in the commit alongside `.pde/` files
- Partner notification via Redis instead of just sleep timer

**pde-review-companion v2**:
- Reads from Redis (`pde:decompositions:{uuid}` + `pde:validations:{uuid}`)
- Structural validation already complete — focuses on human-in-the-loop refinement
- Can dispatch to sub-agents without needing separate MCP tool calls

---

## E - Export Optimization

### Implementation Priority

1. **Unify type system** — Adopt `DecompositionResult` everywhere (deprecate `DecomposedPrompt`)
2. **Add API routes** — `GET /api/pde/:uuid`, `GET /api/pde/list`, `POST /api/pde/decompose`
3. **Register PDE in MCP server** — Category 18 with 6 tools in `tool-registry.ts`
4. **Add Redis indexing** — Sorted set + session lists
5. **Implement auto-validation** — Call structural-thinking tools server-side after decomposition
6. **Partner notification** — Redis event queue with validation status
7. **Upgrade MCP SDK** — Align miadi-code from v0.6.1 to v1.17.0
8. **Evolved skills** — Document v2 skill specifications

### Dependencies

\`\`\`
Unify types → Add API routes → Register MCP tools → Redis indexing
                                                  → Auto-validation → Partner notification
                                                                   → Evolved skills
MCP SDK upgrade (parallel track)
\`\`\`
