# Miadi-Code "Mighty Eagle" — PDE + Inquiry-Routing Specification

> RISE Framework Specification v1.0
> Document: miadi-code/rispecs/pde-inquiry-routing.spec.md
> Status: PROPOSED
> Lineage: IAIP/lib/pde → mcp-pde → miadi-code/src/mcp-pde → miadi-code/src/inquiry-routing (new)

## Creative Intent

Mighty Eagle enables developers to create multi-perspective inquiry flows where each decomposition generates questions enriched through three interpretive perspectives: Mia (Engineer) adds technical precision, Miette (Story) adds narrative coherence, and Ava (Ceremony) adds relational accountability. Users create inquiry batches that carry three-dimensional understanding rather than flat keyword queries.

## Structural Tension Analysis

**Current Reality:**
- miadi-code has a full embedded copy of mcp-pde under `src/mcp-pde/` (engine.ts, parser.ts, storage.ts, types.ts, prompts.ts, webhook.ts)
- `src/perspectives/processor.ts` provides Three-Perspective analysis (Mia/Miette/Ava lenses) — currently applied only to direct prompts
- `src/types/coaia-jsonl.ts` defines TypeScript types for coaia-narrative JSONL (CoaiaEntity, CoaiaRelation)
- `src/mcp-pde/webhook.ts` dispatches DecompositionResult to Miadi server via fire-and-forget
- Multi-engine support exists: Claude (default), Gemini (`--gemini`), Ollama (`--ollama`)
- Decompositions stop at storage — no inquiry generation, no perspective-enriched questions
- DecompositionResult types are identical to mcp-pde v2 canonical schema (same interface shape)

**Desired Outcome:**
- `src/inquiry-routing/` module generates inquiries from DecompositionResult
- Each inquiry is enriched through Three-Perspective lenses before routing
- Webhook dispatch extends to send InquiryBatch alongside DecompositionResult
- CLI path: `miadi decompose → miadi inquire → miadi stc`
- The Three-Perspective enrichment is Mighty Eagle's distinctive contribution

## Architecture

### New Module: `src/inquiry-routing/`

\`\`\`
src/inquiry-routing/
├── index.ts              — Module exports + convenience pipeline
├── generator.ts          — DecompositionResult → Inquiry[] (from directions, ambiguities, assumptions)
├── perspective-enricher.ts  — Three-Perspective lens enrichment per inquiry
├── router.ts             — Channel classification (qmd-local, deep-search, workspace-scan)
├── formatter.ts          — Output formatting (JSON, markdown, webhook payload)
└── types.ts              — Inquiry, InquiryBatch, PerspectiveEnrichment interfaces
\`\`\`

### Key Types

\`\`\`typescript
interface PerspectiveEnrichment {
  mia: {
    technical_angle: string;       // How Mia (Engineer) refines this inquiry
    precision_score: number;        // 0-1: technical precision of the question
    code_relevance: string[];       // Related code paths or patterns
  };
  miette: {
    narrative_angle: string;        // How Miette (Story) frames this inquiry
    coherence_score: number;        // 0-1: narrative coherence with session arc
    story_connections: string[];    // Related narrative beats or arcs
  };
  ava: {
    relational_angle: string;       // How Ava (Ceremony) validates this inquiry
    accountability_score: number;   // 0-1: relational accountability assessment
    ceremony_required: boolean;     // Does this inquiry touch ceremonial domain?
    indigenous_lens?: string;       // Two-Eyed Seeing indigenous perspective
    western_lens?: string;          // Two-Eyed Seeing western perspective
  };
}

interface MightyEagleInquiry {
  id: string;
  direction: "east" | "south" | "west" | "north";
  channel: "qmd-local" | "deep-search-academic" | "workspace-scan";
  query: string;
  status: "pending" | "routed" | "completed" | "ceremony_hold";
  origin: "directional_insight" | "ambiguity_flag" | "context_assumption";
  confidence: number;
  perspectiveEnrichment: PerspectiveEnrichment;
  webhookDispatched: boolean;
}

interface MightyEagleInquiryBatch {
  pdeId: string;
  timestamp: string;
  inquiries: MightyEagleInquiry[];
  perspectiveConsensus: {
    mia_priority_inquiries: string[];     // IDs Mia considers most critical
    miette_narrative_thread: string;       // Miette's story of what these inquiries seek
    ava_ceremony_holds: string[];          // IDs Ava flags for relational review
  };
}
\`\`\`

### Three-Perspective Enrichment Logic

Each inquiry passes through all three perspectives:

| Perspective | Direction Affinity | Enrichment Focus |
|----------|-------------------|------------------|
| 🧠 Mia (Engineer) | NORTH | Technical precision: "Is this question specific enough? What code paths relate?" |
| 🌸 Miette (Story) | EAST | Narrative coherence: "Does this question advance the session's story arc?" |
| 🌿 Ava (Ceremony) | WEST | Relational accountability: "Does this question honor its relations? Ceremony needed?" |

The `ceremony_hold` status triggers when:
- Ava's `ceremony_required` is true (Indigenous content, sacred knowledge)
- `accountability_score < 0.5` (insufficient relational grounding)
- Keywords match: `indigenous`, `ceremony`, `sacred`, `elder`, `medicine wheel`, `sovereign`, `treaty`

### Webhook Extension

Current webhook dispatch sends DecompositionResult. Extended to also send InquiryBatch:

\`\`\`typescript
// In src/mcp-pde/webhook.ts — extended
export async function sendToMiadi(
  decomposition: StoredDecomposition,
  inquiryBatch?: MightyEagleInquiryBatch
): Promise<void> {
  const payload = {
    type: inquiryBatch ? 'decomposition_with_inquiries' : 'decomposition',
    decomposition,
    inquiries: inquiryBatch || null,
    timestamp: new Date().toISOString()
  };
  // Fire-and-forget to PDE_MIADI_WEBHOOK
}
\`\`\`

### Integration with Existing Systems

| System | Current | With Inquiry-Routing |
|--------|---------|---------------------|
| `src/mcp-pde/engine.ts` | Decompose → store → webhook | Decompose → store → inquire → webhook |
| `src/perspectives/processor.ts` | Process prompts through 3 lenses | Also enriches inquiries through 3 lenses |
| `src/mcp-pde/webhook.ts` | Send decomposition | Also send InquiryBatch |
| `src/types/coaia-jsonl.ts` | Entity/Relation types | Unchanged — STC conversion uses these |
| `src/dashboard.ts` | Display session state | Display inquiry status + routing |

## Compatibility

### With ava-langchain-inquiry-routing
- `MightyEagleInquiry` extends the base `Inquiry` concept from ava-langchain
- ava-langchain's `ceremony_hold` maps to Ava's ceremony perspective's `ceremony_required`
- Mighty Eagle adds `perspectiveEnrichment` (three-dimensional perspective)
- Both produce output consumable by QMD and deep-search channels

### With mia-code/miaco
- miaco's `Inquiry` type is a simpler version (no perspective enrichment)
- Both share the same `DecompositionResult` input schema
- miaco is CLI-native; Mighty Eagle adds webhook dispatch and perspective lenses
- Both store artifacts in `.pde/` with consistent naming conventions

## Natural Progression

The Mighty Eagle refactoring advances through creative phases:

1. **Germination**: rispecs document current architecture and Mighty Eagle vision
2. **Assimilation**: `src/inquiry-routing/` module integrates with existing Three-Perspective processor
3. **Completion**: Full CLI pipeline with dashboard visibility and webhook dispatch

The Three-Perspective pattern creates advancing rather than oscillating patterns: technical, narrative, and relational perspectives compound on each inquiry. An inquiry that Mia scores as technically precise, Miette weaves into the session narrative, and Ava validates for relational accountability — that inquiry carries three-dimensional understanding into whatever channel receives it.
