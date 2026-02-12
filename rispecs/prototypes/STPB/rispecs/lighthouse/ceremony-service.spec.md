# Ceremony Service Specification

> **RISE Framework Document** | Version 1.0
>
> Specifications for the Four-Movement Vulnerability Ceremony lifecycle.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Structured ceremonial experiences** that guide transformation through preparation, moment, integration, and transmission.

### How They'll Know They've Achieved This

- They've moved through all four movements
- Story beats captured during ceremony
- Commitments made during integration
- Optional sharing in transmission phase
- Celebration message received

---

## Structural Tension Dynamics

### Current Reality
Transformation feels chaotic, without container.

### Desired Outcome
Ceremony provides structure that holds vulnerability safely.

### Natural Progression
Prepare → Center → Set intention → Create → Integrate → Commit → Transmit (optional) → Complete

---

## The Four Movements

\`\`\`
┌─────────────────────────────────────────────────────────────┐
│                    CEREMONY LIFECYCLE                        │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  1. PREPARATION                                              │
│     └─► Centering exercises                                  │
│     └─► Intention setting                                    │
│                                                              │
│  2. MOMENT                                                   │
│     └─► Story beat creation                                  │
│     └─► Vulnerability practice                               │
│                                                              │
│  3. INTEGRATION                                              │
│     └─► Reflection prompts                                   │
│     └─► Commitment making                                    │
│                                                              │
│  4. TRANSMISSION (optional)                                  │
│     └─► Sharing with community                               │
│     └─► Celebration                                          │
│                                                              │
└─────────────────────────────────────────────────────────────┘
\`\`\`

---

## Service Architecture

### File Location
`lib/ceremony/ceremony-orchestrator.ts`

### Class Definition

\`\`\`typescript
export class CeremonyOrchestrator {
  static async initiateCeremony(...)
  static getCenteringExercises()
  static async completePreparation(...)
  static async recordStoryBeat(...)
  static async completeMoment(...)
  static async recordCommitment(...)
  static getIntegrationPrompts()
  static async completeIntegration(...)
  static async completeTransmission(...)
  static async completeCeremony(...)
  static async abandonCeremony(...)
  static async getCurrentSession(...)
  static async getSession(...)
  static async getProgress(...)
}
\`\`\`

---

## Centering Exercises

\`\`\`typescript
const CENTERING_EXERCISES: CenteringExercise[] = [
  {
    type: "breathing",
    instructions: [
      "Find a comfortable seated position",
      "Close your eyes or soften your gaze",
      "Take three deep breaths",
      "Notice where you feel the breath in your body",
      "Let your breathing return to its natural rhythm",
    ],
    duration_seconds: 60,
    optional: false,
  },
  {
    type: "grounding",
    instructions: [
      "Feel your feet on the ground",
      "Notice the weight of your body",
      "Sense the chair or floor supporting you",
      "You are held by the earth",
      "You are safe in this moment",
    ],
    duration_seconds: 45,
    optional: true,
  },
  {
    type: "intention_setting",
    instructions: [
      "What brings you to ceremony today?",
      "What do you hope to discover or release?",
      "Set an intention for this time",
      "This intention can change as you move through the ceremony",
    ],
    duration_seconds: 90,
    optional: false,
  },
]
\`\`\`

---

## Integration Prompts

\`\`\`typescript
const INTEGRATION_PROMPTS: IntegrationPrompt[] = [
  {
    question: "What did you discover about yourself during this ceremony?",
    category: "awareness",
    optional: false,
  },
  {
    question: "What commitments are you making as a result of this journey?",
    category: "commitment",
    optional: false,
  },
  {
    question: "Who or what are you grateful for right now?",
    category: "gratitude",
    optional: true,
  },
  {
    question: "What is one small action you'll take in the next 24 hours?",
    category: "next_steps",
    optional: false,
  },
]
\`\`\`

---

## Core Methods

### initiateCeremony()

**Purpose**: Start a new ceremony session.

**Signature**:
\`\`\`typescript
static async initiateCeremony(
  userId: string,
  ceremonyType: "vulnerability" | "renewal" | "seasonal" = "vulnerability"
): Promise<CeremonySession>
\`\`\`

**Initial State**:
\`\`\`typescript
{
  status: "initiated",
  current_stage: "preparation",
  story_beats_created: [],
  commitments_made: [],
  transmission_shared: false,
  intention: "",
  ceremony_type: ceremonyType
}
\`\`\`

---

### completePreparation()

**Purpose**: Finish preparation and move to moment stage.

**Signature**:
\`\`\`typescript
static async completePreparation(
  sessionId: string,
  intention: string,
  centeringNotes?: string
): Promise<void>
\`\`\`

**Updates**:
- `current_stage = "moment"`
- `preparation_completed_at = NOW()`
- `intention = intention`

---

### recordStoryBeat()

**Purpose**: Track story beat created during ceremony.

**Signature**:
\`\`\`typescript
static async recordStoryBeat(
  sessionId: string,
  storyBeatId: string
): Promise<void>
\`\`\`

**Updates**:
- Appends to `story_beats_created` array

---

### completeMoment()

**Purpose**: Finish moment and move to integration.

**Signature**:
\`\`\`typescript
static async completeMoment(sessionId: string): Promise<void>
\`\`\`

**Updates**:
- `current_stage = "integration"`
- `moment_completed_at = NOW()`

---

### recordCommitment()

**Purpose**: Track commitment made during integration.

**Signature**:
\`\`\`typescript
static async recordCommitment(
  sessionId: string,
  commitmentId: string
): Promise<void>
\`\`\`

---

### completeIntegration()

**Purpose**: Finish integration and move to transmission.

**Signature**:
\`\`\`typescript
static async completeIntegration(
  sessionId: string,
  reflectionNotes?: string
): Promise<void>
\`\`\`

---

### completeTransmission()

**Purpose**: Finish transmission stage.

**Signature**:
\`\`\`typescript
static async completeTransmission(
  sessionId: string,
  shared: boolean
): Promise<void>
\`\`\`

**Updates**:
- `transmission_shared = shared`

---

### completeCeremony()

**Purpose**: Finalize entire ceremony.

**Signature**:
\`\`\`typescript
static async completeCeremony(
  sessionId: string
): Promise<CeremonyCompletion>
\`\`\`

**Returns**:
\`\`\`typescript
interface CeremonyCompletion {
  session_id: string
  completed_at: string
  duration_minutes: number
  stages_completed: CeremonyStage[]
  story_beats_created: number
  commitments_made: number
  insights_gained: number
  transmission_shared: boolean
  next_ceremony_suggested_date: string
  celebration_message: string
}
\`\`\`

**Next Ceremony Suggestion**:
- Vulnerability: 30 days
- Renewal: 7 days

---

### getProgress()

**Purpose**: Get current ceremony progress.

**Signature**:
\`\`\`typescript
static async getProgress(sessionId: string): Promise<CeremonyProgress>
\`\`\`

**Returns**:
\`\`\`typescript
interface CeremonyProgress {
  session_id: string
  current_stage: CeremonyStage
  stages_completed: CeremonyStage[]
  can_advance: boolean
  next_stage?: CeremonyStage
  completion_percentage: number
  time_in_ceremony: number
}
\`\`\`

**Advancement Rules**:
- Preparation → Moment: Requires intention
- Moment → Integration: Requires ≥1 story beat
- Integration → Transmission: Requires ≥1 commitment

---

## Celebration Messages

\`\`\`typescript
private static getCelebrationMessage(
  ceremonyType: string,
  stagesCompleted: number
): string {
  if (stagesCompleted === 4) {
    return ceremonyType === "vulnerability"
      ? "You have moved through the full spiral. Your vulnerability is a gift. Your commitments are your strength. All my relations. 🕯️"
      : "The ceremony is complete. You have renewed your vows to yourself and community. Walk in beauty. 🌿"
  } else {
    return `You have completed ${stagesCompleted} of 4 movements. Each step is sacred. Honor your journey. 🌙`
  }
}
\`\`\`

---

## Types

\`\`\`typescript
type CeremonyStage = "preparation" | "moment" | "integration" | "transmission"

type CeremonyStatus = "initiated" | "in_progress" | "completed" | "abandoned"

interface CeremonySession {
  id: string
  user_id: string
  ceremony_type: "vulnerability" | "renewal" | "seasonal"
  current_stage: CeremonyStage
  status: CeremonyStatus
  intention: string
  story_beats_created: string[]
  commitments_made: string[]
  transmission_shared: boolean
  started_at: string
  preparation_completed_at?: string
  moment_completed_at?: string
  integration_completed_at?: string
  transmission_completed_at?: string
  completed_at?: string
  abandoned_at?: string
  pre_ceremony_centering?: string
  post_ceremony_reflection?: string
  created_at: string
  updated_at: string
}

interface CenteringExercise {
  type: "breathing" | "grounding" | "intention_setting"
  instructions: string[]
  duration_seconds: number
  optional: boolean
}

interface IntegrationPrompt {
  question: string
  category: "awareness" | "commitment" | "gratitude" | "next_steps"
  optional: boolean
}
\`\`\`

---

## UI Component: CeremonyProgress

### File Location
`components/ceremony-progress.tsx`

### Structure

\`\`\`tsx
export function CeremonyProgress({ sessionId }) {
  const [progress, setProgress] = useState<CeremonyProgress | null>(null)

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ceremony Journey</CardTitle>
      </CardHeader>
      <CardContent>
        {/* Stage indicators */}
        <div className="flex justify-between">
          {["preparation", "moment", "integration", "transmission"].map(stage => (
            <StageIndicator
              key={stage}
              stage={stage}
              completed={progress.stages_completed.includes(stage)}
              current={progress.current_stage === stage}
            />
          ))}
        </div>

        {/* Progress bar */}
        <Progress value={progress.completion_percentage} />

        {/* Current stage guidance */}
        <StageGuidance stage={progress.current_stage} />

        {/* Advance button */}
        {progress.can_advance && (
          <Button onClick={advanceToNextStage}>
            Continue to {progress.next_stage}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
\`\`\`

---

## Creative Advancement Scenario

### Desired Outcome
User wants to do deep personal work in ceremony.

### Current Reality
They have things to process but no structure.

### Natural Progression

1. User initiates vulnerability ceremony
2. **Preparation**:
   - Breathing exercise (60s)
   - Grounding (45s)
   - Sets intention: "Release fear of abandonment"
3. **Moment**:
   - Goes to Reflection phase
   - Writes about childhood memory
   - Story beat created and linked to ceremony
4. **Integration**:
   - Answers prompts:
     - Awareness: "I push people away first"
     - Commitment: Consistent Showing Up ring
     - Next step: "Call my sister today"
5. **Transmission**:
   - Shares story with community (anonymous)
6. **Completion**:
   - Receives celebration message
   - Suggested next ceremony: 30 days

**Resolution**: Deep work held in ceremonial container, integrated with commitments.

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the ceremony service adequately?**

This spec provides:
1. Four-movement structure
2. Centering exercises
3. Integration prompts
4. Progress tracking
5. Advancement rules
6. Celebration messages
7. TypeScript types

The ceremony service succeeds when users feel **held in a sacred process** that guides transformation safely.

---

## Related Specifications

- [data-model.spec.md](./data-model.spec.md) - Session schema
- [healing-service.spec.md](./healing-service.spec.md) - Wound integration
- [community-service.spec.md](./community-service.spec.md) - Transmission
