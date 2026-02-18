# Cross-Attention Narrative Memory — RISE Specification

## Reverse-Engineer

### What Exists Today

The Miadi platform is building toward processing narrative events through a three-universe framework (Engineer, Ceremony, Story Engine) and storing them in Redis using spiral key patterns. The narrative bridge API has foundational support for analyzing webhook events, creating story beats, and tracking narrative arcs — though this is still at an early, intentional stage. Each new narrative beat is currently generated in relative isolation — there is no mechanism for a new scene to systematically attend to a bank of prior scenes to maintain character consistency, thematic continuity, or stylistic coherence across long sequences.

### Pattern Source: GRCA (Global Reference Cross-Attention)

The GRCA module from Story-Iter demonstrates that a training-free, plug-and-play cross-attention mechanism can stabilize character and style across 100+ frames. Key design choices:

1. **Global embeddings** (CLIP-compressed) represent entire scenes rather than local pixel details
2. **Linear λ schedule** modulates influence: early steps prioritize text, later steps lean on visual memory
3. **Plug-and-play**: reuses existing cross-attention weights, adds only projected reference embeddings
4. **Multi-frame memory** captures character transformations (aging, costume, emotional shifts)

### Adjacent Patterns

- **Event-triggered cross-attention** for text story generation (plan-conditioned)
- **Gated cross-attention (GCA)** for controlling multi-modal signal strength
- **Tree cross-attention (TCA)** for logarithmic subset retrieval
- **DeepCrossAttention** for depth-wise cross-layer attention

## Intent-Extract

### Desired Outcome

A narrative memory system where each new story beat, scene, or generation step can attend to a structured bank of prior scene embeddings through cross-attention. The system preserves character identity, thematic motifs, emotional arcs, and stylistic consistency across arbitrarily long narratives — while remaining training-free and modular.

### Structural Tension

| Current Reality | Desired Outcome |
|-----------------|-----------------|
| Beats generated without prior-scene context | Every beat attends to relevant prior scenes |
| Character consistency depends on prompt repetition | Characters tracked via embedding memory bank |
| No weight schedule for text vs. memory balance | λ schedule controls text-faithfulness vs. continuity |
| Three-universe analysis is per-event only | Three-universe views on cross-attention patterns |
| No reusable memory bank abstraction | Plug-and-play memory banks per story/session |

### Key Design Decisions

1. **Scene embeddings as semantic summaries** — not raw data, but compressed representations capturing who, what, where, mood
2. **Attention schedule (λ)** — linearly increasing from text-primary to memory-primary, echoing GRCA's heuristic
3. **Three-universe integration** — every cross-attention result is analyzed through Engineer, Ceremony, and Story Engine lenses
4. **Capacity management** — sliding window eviction ensures bounded memory
5. **Redis-native storage** — memory banks and embeddings stored using spiral key patterns

## Specify

### Data Model

```
SceneEmbedding
├── id: string
├── sceneId: string
├── timestamp: string
├── semanticSummary: string (scene-level semantics)
├── characters: string[] (who is present)
├── emotionalTone: string (mood descriptor)
├── act: 1 | 2 | 3 (narrative position)
├── motifs?: string[] (thematic patterns)
└── styleDescriptors?: string[] (palette, composition)

AttentionSchedule
├── type: 'linear' | 'stepped' | 'custom'
├── initialWeight: number (0-1, text faithfulness)
├── finalWeight: number (0-1, memory consistency)
├── steps: number
└── customWeights?: number[] (for custom schedules)

NarrativeMemoryBank
├── id: string
├── name: string
├── embeddings: SceneEmbedding[]
├── schedule: AttentionSchedule
├── maxCapacity: number (sliding window)
├── createdAt: string
└── updatedAt: string
```

### API Endpoints

```
POST /api/narrative-bridge/cross-attention?action=create-bank
  Body: { name, schedule?, maxCapacity? }
  Returns: { success, memoryBank }

POST /api/narrative-bridge/cross-attention?action=add-embedding
  Body: { memoryBankId, sceneDescription, characters, emotionalTone, act, motifs? }
  Returns: { success, embedding }

POST /api/narrative-bridge/cross-attention?action=query
  Body: { textPrompt, memoryBankId, currentStep, characterFilter?, includeThreeUniverse? }
  Returns: { success, result: CrossAttentionResult, threeUniverse? }

GET /api/narrative-bridge/cross-attention
  Returns: endpoint documentation
```

### Cross-Attention Computation

1. **Weight calculation**: λ = initialWeight + (finalWeight - initialWeight) × (step / totalSteps)
2. **Attention scoring**: Semantic similarity between prompt and each embedding (word overlap, character match, emotional tone, motif match, recency bias)
3. **Normalization**: Softmax-like distribution over all scores
4. **Context blending**: `[Text×(1-λ)] prompt | [Memory×λ] top-3 scene summaries`
5. **Coherence**: Entropy-based measure of attention distribution

### Three-Universe Analysis

Each cross-attention result is interpreted through:

- **Engineer**: Structural dependencies, data flow validation, schedule diagnostics
- **Ceremony**: Relational threads, K'é connections, character journey honoring
- **Story Engine**: Arc distribution (setup/confrontation/resolution), motif tracking, throughline weaving

### Redis Key Patterns

```
CrossAttention.Bank.{bankId}              - Memory bank metadata (hash)
CrossAttention.Bank.{bankId}.embeddings   - Ordered embedding IDs (list)
CrossAttention.Embedding.{embeddingId}    - Scene embedding data (hash)
CrossAttention.Query.{queryId}            - Query result cache (hash, 24h TTL)
CrossAttention.Session.{sessionId}.bank   - Session-to-bank mapping
```

### Quality Criteria

- [ ] Memory banks can be created and populated with scene embeddings
- [ ] Cross-attention queries return attention scores showing which prior scenes influenced the result
- [ ] λ schedule produces linearly increasing weights from initialWeight to finalWeight
- [ ] Three-universe analysis provides Engineer, Ceremony, and Story Engine interpretations
- [ ] Capacity management evicts oldest embeddings when maxCapacity is exceeded
- [ ] Results are cached in Redis for 24h
- [ ] API gracefully handles missing banks, empty banks, and invalid parameters

## Export

### Implementation Files

| File | Purpose |
|------|---------|
| `types/cross-attention.ts` | TypeScript type definitions for all GRCA concepts |
| `lib/cross-attention-memory.ts` | Core service: bank management, embedding storage, cross-attention query, three-universe analysis |
| `app/api/narrative-bridge/cross-attention/route.ts` | REST API endpoint |
| `app/docs/kids/cross-attention-narrative/page.tsx` | Interactive kids page explaining GRCA concepts |

### Advancement Scenarios

**Scenario: Long-form story pipeline**
Given a writer working on a 50-beat story →
When each new beat is generated with cross-attention to prior beats →
Then characters remain consistent, motifs echo across acts, and emotional arcs build coherently

**Scenario: Multi-session narrative continuity**
Given an AI session that created 20 scenes yesterday →
When a new session queries the same memory bank today →
Then the new session inherits full narrative context through cross-attention embeddings

**Scenario: Event-plan-conditioned generation**
Given a beat sheet (events, pivots, character objectives) →
When each beat is generated with the event plan as text prompt and prior scenes as memory →
Then dialogue and stage directions remain anchored to the macro plan while absorbing visual/narrative memory

**Scenario: Three-universe attention analysis**
Given a cross-attention query result →
When analyzed through three universe perspectives →
Then Engineer sees structural dependencies, Ceremony sees relational threads, Story Engine sees narrative arc patterns

**Scenario: NCP story project — "The Catalyst of Change" (Raven & Linka)**
Given a structured NCP story (characters: Raven, Linka; themes: creative paralysis vs vulnerability, legacy vs individual voice) →
When each narrative beat is loaded into a memory bank as scene embeddings with characters, emotional tones, and motifs →
Then cross-attention queries for new scenes draw on prior beats' thematic tensions (perfectionism, vulnerability, inheritance), maintaining character arcs and emotional coherence across the full chapter →
And this pipeline forms the foundation for future image generation representing each story scene
