# Healing Service Specification

> **RISE Framework Document** | Version 1.0
>
> Specifications for wound tracking and healing journey management.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Documented healing journeys** that track wounds through non-linear stages of transformation.

### How They'll Know They've Achieved This

- Wounds are named and categorized
- Progress through healing stages is tracked
- Wounds can be linked to ceremony sessions and story beats
- Transformed wounds become sources of wisdom

---

## Structural Tension Dynamics

### Current Reality
Wounds exist unacknowledged, healing feels random.

### Desired Outcome
Wounds are witnessed, tracked, and transformed into medicine.

### Natural Progression
Acknowledge → Feel → Understand → Integrate → Transform → Offer medicine

---

## The Healing Spiral (Non-Linear)

\`\`\`
                 ┌─────────────────┐
                 │   TRANSFORMED   │
                 │ Become medicine │
                 └────────▲────────┘
                          │
         ┌────────────────┼────────────────┐
         │                │                │
    ┌────┴────┐      ┌────┴────┐      ┌────┴────┐
    │INTEGRATING│    │UNDERSTANDING│   │ FEELING │
    │Weaving   │◄───►│Seeing       │◄─►│Allowing │
    │wholeness │    │patterns     │   │emotions │
    └────▲────┘      └────▲────┘      └────▲────┘
         │                │                │
         └────────────────┼────────────────┘
                          │
                 ┌────────▼────────┐
                 │  ACKNOWLEDGED   │
                 │ Named & witnessed│
                 └─────────────────┘
\`\`\`

**Key Principle**: Healing is NOT linear. Users may move between stages as needed.

---

## Service Architecture

### File Location
`lib/healing/wound-tracker.ts`

### Class Definition

\`\`\`typescript
export class WoundTracker {
  static async createWound(...)
  static async bringToCeremony(...)
  static async updateStage(...)
  static async linkToStoryBeat(...)
  static async addWitness(...)
  static async recordWisdom(...)
  static async createMilestone(...)
  static async getWound(...)
  static async getUserWounds(...)
  static async getWoundsByCategory(...)
  static async getWoundsByStage(...)
  static async getProgress(...)
  static async getTransformedWounds(...)
  static async shareWithCircle(...)
}
\`\`\`

---

## Wound Categories

\`\`\`typescript
type WoundCategory =
  | "betrayal"      // Trust broken
  | "abandonment"   // Left/rejected
  | "shame"         // Deep unworthiness
  | "grief"         // Loss
  | "injustice"     // Unfairness
  | "trauma"        // Overwhelming experience
  | "ancestral"     // Inherited pain
  | "spiritual"     // Soul wounds
\`\`\`

---

## Healing Stages

\`\`\`typescript
type HealingStage =
  | "acknowledged"  // Named and witnessed
  | "feeling"       // Allowing emotions to surface
  | "understanding" // Seeing patterns and meaning
  | "integrating"   // Weaving into wholeness
  | "transformed"   // Become medicine for others
\`\`\`

---

## Core Methods

### createWound()

**Purpose**: Acknowledge and name a wound.

**Signature**:
\`\`\`typescript
static async createWound(
  userId: string,
  name: string,
  category: WoundCategory,
  originStory?: string
): Promise<Wound>
\`\`\`

**Initial State**:
\`\`\`typescript
{
  current_stage: "acknowledged",
  stage_history: [{
    stage: "acknowledged",
    entered_at: now,
    notes: "Wound has been named and witnessed"
  }],
  brought_to_ceremony: false,
  ceremony_sessions: [],
  story_beats: [],
  witnessed_by: [],
  visibility: "private"
}
\`\`\`

---

### updateStage()

**Purpose**: Move wound to a different healing stage.

**Signature**:
\`\`\`typescript
static async updateStage(
  woundId: string,
  newStage: HealingStage,
  notes?: string
): Promise<void>
\`\`\`

**Process**:
1. Fetch current wound
2. Add new stage entry to history
3. Update current_stage
4. If `transformed`, set `integrated_at`

**Stage History Entry**:
\`\`\`typescript
{
  stage: newStage,
  entered_at: new Date().toISOString(),
  notes
}
\`\`\`

---

### bringToCeremony()

**Purpose**: Link wound to a ceremony session.

**Signature**:
\`\`\`typescript
static async bringToCeremony(
  woundId: string,
  ceremonySessionId: string
): Promise<void>
\`\`\`

**Updates**:
- `brought_to_ceremony = true`
- Appends to `ceremony_sessions` array

---

### linkToStoryBeat()

**Purpose**: Connect wound to story work.

**Signature**:
\`\`\`typescript
static async linkToStoryBeat(
  woundId: string,
  storyBeatId: string
): Promise<void>
\`\`\`

---

### addWitness()

**Purpose**: Record that someone witnessed this healing.

**Signature**:
\`\`\`typescript
static async addWitness(
  woundId: string,
  witnessId: string,
  note?: string
): Promise<void>
\`\`\`

**Updates**:
- Appends to `witnessed_by` array
- If note provided, adds to `witness_notes` JSONB

---

### recordWisdom()

**Purpose**: Capture wisdom gained from wound.

**Signature**:
\`\`\`typescript
static async recordWisdom(
  woundId: string,
  wisdom: string,
  medicine?: string
): Promise<void>
\`\`\`

**Fields**:
- `wisdom_gained`: What you learned
- `medicine_offered`: What you can offer others

---

### getProgress()

**Purpose**: Get healing progress metrics.

**Signature**:
\`\`\`typescript
static async getProgress(woundId: string): Promise<WoundProgress>
\`\`\`

**Returns**:
\`\`\`typescript
interface WoundProgress {
  wound_id: string
  stages_visited: HealingStage[]
  time_in_current_stage: number  // milliseconds
  ceremonies_attended: number
  story_beats_created: number
  witnesses_count: number
  is_transformed: boolean
}
\`\`\`

---

### getTransformedWounds()

**Purpose**: Get wounds that have become wisdom.

**Signature**:
\`\`\`typescript
static async getTransformedWounds(userId: string): Promise<Wound[]>
\`\`\`

**Query**:
\`\`\`sql
WHERE user_id = userId
  AND current_stage = 'transformed'
  AND wisdom_gained IS NOT NULL
ORDER BY integrated_at DESC
\`\`\`

---

## API Endpoints

### GET /api/healing/wounds

\`\`\`typescript
export async function GET(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return unauthorized()

  const wounds = await WoundTracker.getUserWounds(session.user.id)
  return NextResponse.json({ wounds })
}
\`\`\`

### POST /api/healing/wounds

\`\`\`typescript
export async function POST(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return unauthorized()

  const { name, category, origin_story } = await request.json()

  const wound = await WoundTracker.createWound(
    session.user.id,
    name,
    category,
    origin_story
  )

  return NextResponse.json(wound)
}
\`\`\`

### POST /api/healing/wounds/[id]/stage

\`\`\`typescript
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return unauthorized()

  const { stage, notes } = await request.json()

  await WoundTracker.updateStage(params.id, stage, notes)

  return NextResponse.json({ success: true })
}
\`\`\`

---

## UI Component: WoundJourney

### File Location
`components/wound-journey.tsx`

### Structure

\`\`\`tsx
export function WoundJourney() {
  const [wounds, setWounds] = useState<Wound[]>([])

  // Group wounds by stage
  const woundsByStage = wounds.reduce((acc, wound) => {
    if (!acc[wound.current_stage]) acc[wound.current_stage] = []
    acc[wound.current_stage].push(wound)
    return acc
  }, {})

  return (
    <div className="space-y-6">
      {/* Header with Create button */}
      {/* Healing Spiral Overview (5 stages) */}
      {/* Wounds grouped by stage */}
    </div>
  )
}
\`\`\`

### Stage Colors

\`\`\`typescript
const stages = [
  { key: "acknowledged", color: "bg-slate-500" },
  { key: "feeling", color: "bg-blue-500" },
  { key: "understanding", color: "bg-violet-500" },
  { key: "integrating", color: "bg-amber-500" },
  { key: "transformed", color: "bg-emerald-500" },
]
\`\`\`

### Category Colors

\`\`\`typescript
const categoryColors: Record<WoundCategory, string> = {
  betrayal: "border-red-500",
  abandonment: "border-orange-500",
  shame: "border-purple-500",
  grief: "border-blue-500",
  injustice: "border-yellow-500",
  trauma: "border-pink-500",
  ancestral: "border-indigo-500",
  spiritual: "border-teal-500",
}
\`\`\`

### WoundCard Component

\`\`\`tsx
function WoundCard({ wound, onUpdated }) {
  const progress = (stageIndex + 1) / 5 * 100

  return (
    <Card className={`${categoryColors[wound.category]} border-l-4`}>
      <CardHeader>
        <CardTitle>{wound.name}</CardTitle>
        <Badge>{wound.category}</Badge>
      </CardHeader>
      <CardContent>
        {wound.origin_story && <p>{wound.origin_story}</p>}
        <Progress value={progress} />
        <span>{wound.ceremony_sessions?.length || 0} ceremonies</span>
        {wound.wisdom_gained && (
          <p>💚 {wound.wisdom_gained}</p>
        )}
        <UpdateStageDialog wound={wound} onUpdated={onUpdated} />
      </CardContent>
    </Card>
  )
}
\`\`\`

---

## Creative Advancement Scenario

### Desired Outcome
User wants to track healing from a betrayal.

### Current Reality
The wound exists but feels overwhelming.

### Natural Progression

1. User navigates to `/healing`
2. Clicks "Acknowledge a Wound"
3. Names it: "Trust broken by father"
4. Category: `betrayal`
5. Origin story: "When I was 12..."
6. Wound created in `acknowledged` stage
7. Later, user attends ceremony
8. Brings wound to ceremony (linked)
9. Updates stage to `feeling`
10. Creates story beat about the anger
11. Links story beat to wound
12. Updates to `understanding`
13. Sees pattern: "I push people away before they can hurt me"
14. Updates to `integrating`
15. Makes commitments around trust
16. Updates to `transformed`
17. Records wisdom: "Trust is built slowly and that's okay"
18. Records medicine: "I can help others rebuild trust"

**Resolution**: Wound transformed into wisdom and medicine.

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the healing service adequately?**

This spec provides:
1. Non-linear healing model
2. Complete method signatures
3. Stage progression logic
4. API endpoints
5. UI component structure
6. Visual design (colors)

The healing service succeeds when users feel **witnessed in their pain** and **empowered to transform**.

---

## Related Specifications

- [data-model.spec.md](./data-model.spec.md) - Wounds table
- [ceremony-service.spec.md](./ceremony-service.spec.md) - Ceremony integration
- [healing-page.spec.md](./healing-page.spec.md) - Page structure
