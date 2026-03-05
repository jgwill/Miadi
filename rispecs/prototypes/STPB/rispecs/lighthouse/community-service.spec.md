# Community Service Specification

> **RISE Framework Document** | Version 1.0
>
> Specifications for community sharing, witnessing, and story circles.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Collective wisdom sharing** where stories can be witnessed, resonated with, and woven into community understanding.

### How They'll Know They've Achieved This

- Stories appear as "lighthouse beams" visible to community
- Others can witness without giving advice
- Story circles form for deeper work
- Collective insights emerge from shared stories

---

## Structural Tension Dynamics

### Current Reality
Stories stay private, healing happens in isolation.

### Desired Outcome
Stories can be safely shared, witnessed, and become medicine for others.

### Natural Progression
Private story → Share decision → Scope configuration → Visible on lighthouse → Witnessed → Collective wisdom

---

## Service Architecture

### File Location
`lib/community/community-service.ts`

### Class Definition

\`\`\`typescript
export class CommunityService {
  static async shareStory(...)
  static async getLighthouseBeams(...)
  static async getAccessibleStories(...)
  static async createCircle(...)
  static async joinCircle(...)
  static async witnessStory(...)
  static async createCollectiveInsight(...)
  static async getCircle(...)
  static async getUserCircles(...)
  static async initiateCommunityCeremony(...)
}
\`\`\`

---

## Core Methods

### shareStory()

**Purpose**: Share a story beat with community.

**Signature**:
\`\`\`typescript
static async shareStory(
  storyBeatId: string,
  userId: string,
  scope: ShareScope,
  options: {
    essence?: string
    theme?: string
    show_author?: boolean
    can_respond?: boolean
    can_witness?: boolean
    shared_with_users?: string[]
    shared_with_groups?: string[]
    expires_in_days?: number
  } = {}
): Promise<SharedStory>
\`\`\`

**Process**:
1. Fetch story beat by ID
2. Get author name from users table
3. Generate essence (first 100 chars if not provided)
4. Calculate expiration date if set
5. Build SharedStory object
6. Insert into `shared_stories` table
7. Return created shared story

**Key Logic**:
\`\`\`typescript
const essence = options.essence || beat.text.substring(0, 100) + (beat.text.length > 100 ? "..." : "")

const expiresAt = options.expires_in_days
  ? new Date(Date.now() + options.expires_in_days * 24 * 60 * 60 * 1000).toISOString()
  : null
\`\`\`

---

### getLighthouseBeams()

**Purpose**: Get shared stories as visual "beams" for lighthouse display.

**Signature**:
\`\`\`typescript
static async getLighthouseBeams(
  userId: string,
  filters?: {
    theme?: string
    phase?: string
    circle_id?: string
  }
): Promise<LighthouseBeam[]>
\`\`\`

**LighthouseBeam Type**:
\`\`\`typescript
interface LighthouseBeam {
  id: string
  shared_story_id: string
  color: string
  intensity: number      // 0-100 based on engagement
  height: number         // Visual height
  x: number              // Grid position
  y: number
  timestamp: string
  theme_cluster?: string
  can_hover: boolean
  can_click: boolean
  hover_text: string     // Story essence
}
\`\`\`

**Process**:
1. Call `getAccessibleStories()` with filters
2. Map each story to a LighthouseBeam
3. Position beams in grid (x, y)
4. Return array

---

### getAccessibleStories()

**Purpose**: Get stories user has permission to see.

**Signature**:
\`\`\`typescript
static async getAccessibleStories(
  userId: string,
  filters?: {
    theme?: string
    phase?: string
    circle_id?: string
  }
): Promise<SharedStory[]>
\`\`\`

**Access Rules**:
\`\`\`sql
WHERE is_active = true
  AND (expires_at IS NULL OR expires_at > NOW())
  AND (
    scope = 'public_anonymized'
    OR (scope = 'shared_with_named' AND shared_with_users @> [userId])
    OR user_id = userId  -- Own stories always visible
  )
\`\`\`

---

### witnessStory()

**Purpose**: Record a witnessing response to a shared story.

**Signature**:
\`\`\`typescript
static async witnessStory(
  sharedStoryId: string,
  userId: string,
  text?: string
): Promise<StoryResponse>
\`\`\`

**Key Values**:
\`\`\`typescript
{
  response_type: "witness",
  is_advice: false,  // Witnessing is NOT advice
  is_witnessing: true
}
\`\`\`

**Note**: The `is_advice` field should be validated by Companionship Protocol in future (detecting if response contains unsolicited advice).

---

### createCircle()

**Purpose**: Create a new story circle.

**Signature**:
\`\`\`typescript
static async createCircle(
  facilitatorId: string,
  name: string,
  options: {
    circle_type?: CircleType
    capacity?: number
    agreements?: string[]
    commitment_rings?: string[]
    is_public?: boolean
    requires_invitation?: boolean
  } = {}
): Promise<StoryCircle>
\`\`\`

**Defaults**:
\`\`\`typescript
{
  capacity: 12,
  circle_type: "ongoing",
  is_public: false,
  requires_invitation: true,
  participants: [facilitatorId]  // Creator is first participant
}
\`\`\`

---

### joinCircle()

**Purpose**: Add user to a story circle.

**Signature**:
\`\`\`typescript
static async joinCircle(circleId: string, userId: string): Promise<void>
\`\`\`

**Validation**:
1. Check circle exists
2. Check capacity not exceeded
3. Check invitation (if required)

**SQL for JSONB update**:
\`\`\`sql
UPDATE story_circles
SET
  participants = participants || [userId]::jsonb,
  invited = invited - userId,
  updated_at = NOW()
WHERE id = circleId
\`\`\`

---

### createCollectiveInsight()

**Purpose**: Synthesize wisdom from multiple shared stories.

**Signature**:
\`\`\`typescript
static async createCollectiveInsight(
  circleId: string,
  patternObserved: string,
  wisdomEmerged: string,
  storyBeatIds: string[],
  contributedBy: string[],
  synthesizedBy?: string
): Promise<CollectiveInsight>
\`\`\`

**Synthesis Methods**:
- `human` - Person synthesized
- `ai_assisted` - AI helped
- `emergent` - No single author

---

### initiateCommunityCeremony()

**Purpose**: Start a community ceremony session.

**Signature**:
\`\`\`typescript
static async initiateCommunityCeremony(
  facilitatorId: string,
  ceremonyType: CeremonyType,
  title: string,
  intention: string,
  circleId?: string
): Promise<CommunityCeremonySession>
\`\`\`

**Ceremony Types**:
- `witnessing_circle`
- `collective_inquiry`
- `healing_ritual`
- `celebration`

---

## API Endpoints

### POST /api/community/share-story

\`\`\`typescript
// route.ts
export async function POST(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return unauthorized()

  const { storyBeatId, scope, ...options } = await request.json()

  const sharedStory = await CommunityService.shareStory(
    storyBeatId,
    session.user.id,
    scope,
    options
  )

  return NextResponse.json(sharedStory)
}
\`\`\`

### GET /api/community/lighthouse

\`\`\`typescript
export async function GET(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return unauthorized()

  const { searchParams } = new URL(request.url)
  const filters = {
    theme: searchParams.get("theme") || undefined,
    phase: searchParams.get("phase") || undefined,
    circle_id: searchParams.get("circle_id") || undefined,
  }

  const beams = await CommunityService.getLighthouseBeams(
    session.user.id,
    filters
  )

  return NextResponse.json({ beams })
}
\`\`\`

### POST /api/community/witness

\`\`\`typescript
export async function POST(request: NextRequest) {
  const session = await getServerSession(authConfig)
  if (!session?.user) return unauthorized()

  const { sharedStoryId, text } = await request.json()

  const response = await CommunityService.witnessStory(
    sharedStoryId,
    session.user.id,
    text
  )

  return NextResponse.json(response)
}
\`\`\`

---

## Share Scope Explained

| Scope | Visibility | Use Case |
|-------|------------|----------|
| `private` | Only creator | Draft or personal reference |
| `shared_with_named` | Specific users by ID | Sharing with trusted individuals |
| `shared_with_group` | Story circle members | Circle-specific sharing |
| `public_anonymized` | Everyone | Open sharing, optionally anonymous |

---

## Witnessing vs. Advice

**Witnessing** is:
- Pure presence
- "I see you"
- Holding space
- Non-fixing

**Advice** is:
- Offering solutions
- "You should..."
- Trying to fix
- (Detected and flagged)

The platform encourages witnessing and gently discourages unsolicited advice.

---

## Creative Advancement Scenario

### Desired Outcome
User wants to share a vulnerable story safely.

### Current Reality
They have a story but fear judgment.

### Natural Progression

1. User creates reflection in Violet phase
2. Unchecks "Keep Private"
3. Saves story beat
4. ShareStoryDialog opens
5. Selects scope: `public_anonymized`
6. Sets `show_author: false` (anonymous)
7. Sets `can_witness: true`, `can_respond: false`
8. Sets `expires_in_days: 30`
9. Submits
10. Story appears on Community Lighthouse as anonymous beam
11. Others see essence, can witness
12. User receives witness count
13. After 30 days, story auto-hides

**Resolution**: Vulnerable story shared safely, witnessed, time-limited.

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the community service adequately?**

This spec provides:
1. Complete method signatures
2. Access control logic
3. JSONB update patterns
4. API endpoint structure
5. Scope explanations
6. Witnessing philosophy

The community service succeeds when users feel **safe enough to be vulnerable** and **witnessed without being fixed**.

---

## Related Specifications

- [data-model.spec.md](./data-model.spec.md) - Database schema
- [share-story-dialog.spec.md](./share-story-dialog.spec.md) - UI component
- [collective-lighthouse.spec.md](./collective-lighthouse.spec.md) - Display component
