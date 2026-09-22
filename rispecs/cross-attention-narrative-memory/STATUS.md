# Cross-Attention Narrative Memory — Status

## Review notes from GUILLAUME/William:

* I have no memory of actually using this so either it would be useful or that would be replaced by something else.  It would be good to know what is the goal of this and how does that serve what we are trying to achieve in the filming/musical-composition process.  Either it gets enhanced and integrated (finished) or replaced.  
* * Potential aread of evaluation for complement or replacement are the 'honcho memory' deployed on eury and locally accessible in `/workspace/repos/miadisabelle/mia-honcho` branch 'deploy/eury-8133' repo github : 'miadisabelle/mia-honcho'
* does the jgwill/Miadi branch 'copilot/add-global-reference-cross-attention' PR `https://github.com/jgwill/Miadi/pull/175` merged into 'main' branch, it semes... for sure, I feel there's lots of considerations to give to this and put it into a defined schedule for the developper attention.

## Implementation Status

| Component | Status | Location |
|-----------|--------|----------|
| TypeScript Types | ✅ Done | `types/cross-attention.ts` |
| Core Service | ✅ Done | `lib/cross-attention-memory.ts` |
| API Route | ✅ Done | `app/api/narrative-bridge/cross-attention/route.ts` |
| **Workbench App Page** | ✅ Done | `app/cross-attention/page.tsx` |
| NCP Story Data | ✅ Done | `stories/catalyst-of-change/story_catalyst_of_change.ncp.json` |
| Story Seed Loader | ✅ Done | `lib/cross-attention-seed-catalyst.ts` |
| RISE Specification | ✅ Done | `rispecs/cross-attention-narrative-memory/00-cross-attention-narrative-memory.spec.md` |
| Interactive Kids Page | ✅ Done | `app/docs/kids/cross-attention-narrative/page.tsx` |
| Kids Garden Hub Entry | ✅ Done | Entry in `app/docs/kids/page.tsx` |
| Multi-Project Pipeline | 🔜 Planned | RISE spec section: Future Development |
| PostgreSQL Schema | 🔜 Planned | RISE spec section: PostgreSQL Relational Schema |

## Architecture

\`\`\`
Text Prompt (new beat)
       ↓
Cross-Attention Query
       ↓
┌──────────────────────────────────────┐
│  Narrative Memory Bank               │
│  ┌────┐ ┌────┐ ┌────┐ ┌────┐        │
│  │ E1 │→│ E2 │→│ E3 │→│ E4 │→ ...   │
│  └────┘ └────┘ └────┘ └────┘        │
│  Scene Embeddings (semantic summary) │
└──────────────────────────────────────┘
       ↓
Attention Scores (which scenes matter most)
       ↓
λ Schedule (text weight vs memory weight)
       ↓
Blended Context = Text × (1-λ) + Memory × λ
       ↓
Three-Perspective Analysis
├── Engineer: structural dependencies
├── Ceremony: relational threads
└── Story Engine: narrative arc patterns
\`\`\`

## Three-Perspective Achievement Views

Each perspective interprets cross-attention results differently. The API's `includeThreePerspective` flag on queries returns per-perspective interpretations:

| Perspective | What It Reveals | Key Metrics |
|----------|----------------|-------------|
| **Engineer** (Mia) | Structural dependencies, λ schedule diagnostics, capacity metrics | Confidence, dependency graph consistency |
| **Ceremony** (Ava8) | Relational threads, emotional tone patterns, connections | Character relationship strength, emotional arc coherence |
| **Story Engine** (Miette) | Act distribution (setup/confrontation/resolution), motif tracking, throughline | Narrative arc balance, motif echo density |

## Key Concepts

- **GRCA**: Global Reference Cross-Attention — training-free, plug-and-play narrative memory
- **λ Schedule**: Linear weight ramp from text-faithful to memory-consistent
- **Memory Bank**: Ordered collection of scene embeddings forming the story spine
- **Scene Embedding**: Semantic summary capturing characters, mood, act, motifs
- **Three-Perspective Analysis**: Every cross-attention result viewed through Engineer, Ceremony, Story Engine lenses

## Redis Key Patterns

\`\`\`
CrossAttention.Bank.{bankId}              - Bank metadata
CrossAttention.Bank.{bankId}.embeddings   - Embedding ID list
CrossAttention.Embedding.{embeddingId}    - Scene data
CrossAttention.Query.{queryId}            - Result cache (24h TTL)
\`\`\`
