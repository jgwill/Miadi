# Consensus Building — Community Decision Protocol

## Desired Outcome
A consensus-building workflow where community voices converge through four natural phases — Review, Dialogue, Synthesis, Agreement — honoring both Indigenous and Western perspectives before any code merge, creating decisions that emerge from relational dialogue rather than majority vote.

## Current Reality
The `POST /api/ceremony/pr/[prNumber]/consensus-update` endpoint records participant viewpoints with perspective type (indigenous/western), agreement level, and concerns. The `consensusBuilder` service from `@/lib/ceremonial-spiral` tracks phase progression, participation rates, and readiness-to-merge. Consensus status is embedded in issue status responses and PR merge prerequisites.

## Structural Tension Resolution
Consensus building transforms PR reviews from approval checkboxes into ceremonial dialogue — each viewpoint advances the community's collective understanding, and the four-phase progression creates natural deepening from initial review through synthesis to genuine agreement.

---

## Four Consensus Phases

| Phase | Purpose | Transition Condition |
|-------|---------|---------------------|
| **Review** | Initial examination of changes | ≥2 viewpoints recorded |
| **Dialogue** | Deep exchange of perspectives | ≥3 viewpoints recorded |
| **Synthesis** | Integration of Indigenous + Western views | Consensus reached |
| **Agreement** | Community alignment confirmed | Ready to merge |

### Phase Progression Flow
\`\`\`
Review → (2+ viewpoints) → Dialogue → (3+ viewpoints) → Synthesis → (consensus reached) → Agreement
\`\`\`

---

## API: `POST /api/ceremony/pr/[prNumber]/consensus-update`

**File**: `Miadi/app/api/ceremony/pr/[prNumber]/consensus-update/route.ts`  
**Auth**: Write access (writer tokens only)

### Request Body: `ConsensusUpdateRequest`
\`\`\`typescript
{
  participant: string;                   // Required — who is contributing
  perspective: "indigenous" | "western"; // Required — perspective type
  consensusStatus: {                     // Required
    viewpoint: {
      agreement: string;                 // Agreement level/statement
      concerns?: string[];               // Outstanding concerns
    }
  }
}
\`\`\`

### Response: `ConsensusUpdateResponse`
\`\`\`typescript
{
  consensusProgress: {
    phase: string;                       // Current consensus phase
    participationRate: string;           // e.g., "67%"
    perspectives: {
      indigenous: string[];              // Indigenous agreement statements
      western: string[];                 // Western agreement statements
    },
    nextPhase: string;                   // Next phase or "Ready to Merge"
    readyToMerge: boolean;
  }
}
\`\`\`

### Processing Logic
\`\`\`typescript
// 1. Record viewpoint
const updatedStatus = await consensusBuilder.updateConsensus(
  ceremonyId,          // "pr-{prNumber}"
  participant,
  perspective,
  agreement,
  concerns?.join(', ')
);

// 2. Calculate participation rate
const rate = Math.round((viewpoints.length / participantCount) * 100);

// 3. Determine phase progression
if (phase === 'Review' && viewpoints.length >= 2) → 'Dialogue'
if (phase === 'Dialogue' && viewpoints.length >= 3) → 'Synthesis'
if (phase === 'Synthesis' && reached) → 'Agreement'

// 4. Determine readiness
nextPhase = reached ? 'Ready to Merge' : currentPhase;
readyToMerge = reached;
\`\`\`

---

## Service: `consensusBuilder`

From `@/lib/ceremonial-spiral`:

### Methods

| Method | Signature | Purpose |
|--------|-----------|---------|
| `initializeConsensus` | `(ceremonyId, participants, minParticipants)` | Start consensus workflow |
| `updateConsensus` | `(ceremonyId, participant, perspective, agreement, concerns?)` | Record viewpoint |
| `getConsensusStatus` | `(ceremonyId)` | Query current status |

### Consensus Status Shape
\`\`\`typescript
{
  phase: string;                         // Current consensus phase
  reached: boolean;                      // Has consensus been reached
  participantCount: number;              // Total expected participants
  viewpoints: Array<{
    participant: string;
    perspective: "indigenous" | "western";
    agreement: string;
    concerns?: string;
  }>;
}
\`\`\`

---

## Perspective Tracking

### Two-Eyed Seeing Integration
The consensus system tracks Indigenous and Western perspectives separately, requiring both before merge — embodying Etuaptmumk (Two-Eyed Seeing) methodology.

### Perspective Collection
\`\`\`
Indigenous perspectives → updatedStatus.viewpoints.filter(v => v.perspective === 'indigenous')
Western perspectives    → updatedStatus.viewpoints.filter(v => v.perspective === 'western')
\`\`\`

### Response Presentation
\`\`\`typescript
perspectives: {
  indigenous: ['Agreement statement 1', 'Agreement statement 2'],
  western: ['Agreement statement 1']
}
\`\`\`

---

## Consensus in PR Lifecycle

### Initialization (PR Create)
\`\`\`typescript
// POST /api/ceremony/pr/create
await consensusBuilder.initializeConsensus(
  ceremonyId,
  ceremony.participants,
  body.ceremonialContext.consensusProcess.minimumParticipants
);
\`\`\`

### Viewpoint Collection (Consensus Update)
\`\`\`typescript
// POST /api/ceremony/pr/[prNumber]/consensus-update
await consensusBuilder.updateConsensus(ceremonyId, participant, perspective, agreement, concerns);
\`\`\`

### Merge Gate (PR Merge)
\`\`\`typescript
// POST /api/ceremony/pr/[prNumber]/merge
const consensusStatus = await consensusBuilder.getConsensusStatus(ceremonyId);
if (!consensusStatus?.reached) {
  return NextResponse.json({ error: 'Community consensus not reached' }, { status: 400 });
}
\`\`\`

### Issue Status Integration
\`\`\`typescript
// GET /api/ceremony/issue/[issueId]/status
const consensusStatus = await consensusBuilder.getConsensusStatus(issueId);
// Included in response.communityConsensus
\`\`\`

---

## Consensus vs. Voting

| Consensus (This System) | Voting (Avoided) |
|---|---|
| All perspectives heard and integrated | Majority wins, minority silenced |
| Four phases deepen understanding | Single binary choice |
| Concerns recorded and addressed | Dissent counted but dismissed |
| Indigenous + Western perspectives required | One perspective sufficient |
| Emergence through dialogue | Decision through counting |
| `readyToMerge` reflects genuine alignment | `approved >= N` reflects threshold |

---

## Data Flow

\`\`\`
PR Created
  → consensusBuilder.initializeConsensus()
  → Consensus phase: "Review"

First viewpoints arrive
  → consensusBuilder.updateConsensus()
  → Perspectives tracked (indigenous/western)
  → Participation rate calculated

Phase advances automatically
  → Review (≥2) → Dialogue (≥3) → Synthesis (reached) → Agreement

Merge requested
  → consensusBuilder.getConsensusStatus()
  → reached === true? → Merge proceeds
  → reached === false? → 400: "Community consensus not reached"
\`\`\`

---

## Advancing Patterns

- **Phase-based deepening**: Four phases create natural progression from surface review to deep agreement
- **Perspective balance**: Indigenous and Western views tracked separately, both required
- **Participation visibility**: Percentage-based participation rate shows community engagement
- **Concern preservation**: Concerns recorded as strings, not discarded — they inform synthesis
- **Architectural gate**: Merge endpoint enforces consensus — it is not advisory, it is structural
- **Ceremony ID pattern**: `pr-{prNumber}` links consensus to specific PR across all operations

## All My Relations 🌿
