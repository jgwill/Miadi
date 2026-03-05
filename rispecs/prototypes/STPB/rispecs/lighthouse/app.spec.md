# LightHouse Platform - Master Specification

> **RISE Framework Document** | Version 1.0
>
> Complete architecture for the LightHouse & Light ceremonial storytelling platform.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Personal narrative transformation** through a ceremonial process that honors Indigenous wisdom, tracks healing journeys, and enables community witnessing.

### How They'll Know They've Achieved This

- They've moved through the four-phase spiral (Inquiry → Reflection → Insight → Commitment)
- Their wounds have progressed through healing stages
- They've shared stories with community and been witnessed
- They've made and honored commitments (Seven Emerald Rings)
- They've received Elder wisdom relevant to their journey

### What Makes This Valuable

The platform creates a **sacred container** for vulnerability—a space where stories can be told, witnessed, and transformed. It bridges personal healing with collective wisdom.

---

## Structural Tension Dynamics

### Current Reality
People carry wounds and stories without a structured way to process them or be witnessed.

### Desired Outcome
A ceremonial framework that guides healing through spiral progression, community connection, and Indigenous wisdom.

### Natural Progression
Enter → Navigate phases → Create story beats → Share (optionally) → Be witnessed → Make commitments → Receive wisdom → Heal

---

## Technology Stack

| Layer | Technology |
|-------|------------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Database | Neon PostgreSQL (serverless) |
| Auth | NextAuth.js |
| UI | shadcn/ui + Tailwind CSS |
| AI | Eva companion (narrative guidance) |
| Fonts | Inter, Geist, Source Serif 4 |

---

## Application Architecture

### Route Structure

\`\`\`
app/
├── page.tsx                    # Landing page
├── layout.tsx                  # Root layout (fonts, metadata)
├── globals.css                 # Global styles with phase colors
│
├── auth/
│   ├── login/page.tsx         # Sign in
│   └── sign-up/page.tsx       # Create account
│
├── lighthouse/page.tsx         # Personal lighthouse (main dashboard)
├── journey/page.tsx            # Story beats chronicle
│
├── inquiry/page.tsx            # 💛 Yellow Inquiry phase
├── reflection/page.tsx         # 💜 Violet Reflection phase
├── insight/page.tsx            # ✨ White-Gold Insight phase
├── commitment/page.tsx         # 💚 Emerald Commitment phase
│
├── community/page.tsx          # Collective lighthouse & circles
├── healing/page.tsx            # Wound journey tracker
├── wisdom/page.tsx             # Elders' wisdom portal
│
└── api/
    ├── auth/                   # NextAuth endpoints
    ├── story-beats/            # CRUD for story entries
    ├── commitments/            # Commitment management
    ├── community/              # Sharing, circles, witnessing
    ├── healing/                # Wound tracking
    ├── ceremony/               # Wisdom API
    └── eva/                    # AI companion
\`\`\`

---

## Color System

### Phase Colors (CSS Custom Properties)

\`\`\`css
/* Yellow Inquiry - Soft questioning */
--yellow-inquiry: 40 95% 55%;
--yellow-inquiry-dark: 40 90% 45%;

/* Violet Reflection - Deep contemplation */
--violet-reflection: 280 65% 65%;
--violet-reflection-dark: 280 60% 55%;

/* White-Gold Insight - Recognition */
--white-gold-insight: 40 85% 65%;
--white-gold-insight-dark: 40 80% 55%;

/* Emerald Commitment - Sacred promise */
--emerald-commitment: 160 60% 50%;
--emerald-commitment-dark: 160 55% 40%;
\`\`\`

### Phase Styling Pattern

Each phase page uses:
\`\`\`tsx
<div className="min-h-screen bg-gradient-to-br from-{phase-color}/20 to-background">
\`\`\`

Forms use phase-specific borders and focus states:
\`\`\`tsx
className="border-{phase-color}-dark/20 focus:border-{phase-color}-dark"
\`\`\`

---

## Authentication Flow

### Protected Routes

All routes except landing (`/`) and auth routes require authentication:

\`\`\`tsx
const session = await getServerSession(authConfig)
if (!session?.user) {
  redirect("/auth/login")
}
\`\`\`

### Session Structure

\`\`\`typescript
interface Session {
  user: {
    id: string
    email: string
    name?: string
  }
}
\`\`\`

---

## Navigation

### Navigation Component

Renders on all authenticated pages:

\`\`\`tsx
<Navigation />
\`\`\`

Contains links to:
- Lighthouse (home dashboard)
- Four phases (Inquiry, Reflection, Insight, Commitment)
- Journey (story beats)
- Community
- Healing
- Wisdom

---

## Core Data Flow

### Story Beat Creation

\`\`\`
User enters text in phase form
    ↓
POST /api/story-beats
    ↓
Insert into story_beats table with:
  - user_id
  - phase (yellow/violet/white-gold/emerald)
  - text/content
  - color (hex)
  - metadata (optional)
    ↓
If sharing: Open ShareStoryDialog
    ↓
POST /api/community/share-story
    ↓
Insert into shared_stories table
    ↓
Visible on Community Lighthouse
\`\`\`

### Healing Journey Flow

\`\`\`
User acknowledges wound
    ↓
POST /api/healing/wounds
    ↓
Wound enters "acknowledged" stage
    ↓
User moves through stages:
  acknowledged → feeling → understanding → integrating → transformed
    ↓
At "transformed": Record wisdom gained
    ↓
Wound becomes source of medicine for others
\`\`\`

---

## Key Features

### 1. The Four Phases

Each phase is a sacred space for specific work:

| Phase | Purpose | Sound | Color |
|-------|---------|-------|-------|
| Inquiry | Ask what wants to emerge | G Major | #fbbf24 |
| Reflection | Notice patterns | C Minor | #8b5cf6 |
| Insight | Capture breakthrough | C Major 7 | #f59e0b |
| Commitment | Make sacred promise | (varies) | #10b981 |

### 2. Seven Emerald Rings

Relational ethics commitments:
1. Truthful Speaking
2. Deeper Listening
3. Consistent Showing Up
4. Sacred Container Protection
5. Right Timing of Help
6. Reciprocal Obligation
7. Community Empowerment

### 3. Wound Journey

Non-linear healing stages:
1. **Acknowledged** - Named and witnessed
2. **Feeling** - Allowing emotions to surface
3. **Understanding** - Seeing patterns and meaning
4. **Integrating** - Weaving into wholeness
5. **Transformed** - Become medicine for others

### 4. Community Lighthouse

Shared stories visible as "beams of light":
- Scope controls (private, named, group, public)
- Witnessing (non-advice presence)
- Story circles (ceremonial groups)

### 5. Elders' Wisdom

365 days of Indigenous wisdom from Wellbriety:
- Daily wisdom
- Phase-specific guidance
- Ring-specific teachings
- Searchable archive

---

## API Structure

### Story Beats API

\`\`\`
POST /api/story-beats
  Body: { phase, text, color, sound?, metadata?, is_shared? }
  Returns: { id, ...beat }

GET /api/story-beats
  Returns: { beats: [...] }

DELETE /api/story-beats/delete
  Body: { beatId }
\`\`\`

### Community API

\`\`\`
POST /api/community/share-story
  Body: { storyBeatId, scope, options }
  Returns: SharedStory

GET /api/community/lighthouse
  Query: ?theme=&phase=&circle_id=
  Returns: LighthouseBeam[]

POST /api/community/witness
  Body: { sharedStoryId, text? }
  Returns: StoryResponse
\`\`\`

### Healing API

\`\`\`
GET /api/healing/wounds
  Returns: { wounds: [...] }

POST /api/healing/wounds
  Body: { name, category, origin_story? }
  Returns: Wound

POST /api/healing/wounds/[id]/stage
  Body: { stage, notes? }
\`\`\`

### Ceremony API

\`\`\`
GET /api/ceremony/wisdom?type=daily|counsel
  Query: ?keyword=&phase=&ring=
  Returns: WisdomResponse
\`\`\`

---

## Component Architecture

### Page Pattern

\`\`\`tsx
export default async function PhasePage() {
  const session = await getServerSession(authConfig)
  if (!session?.user) redirect("/auth/login")

  return (
    <div className="min-h-screen bg-gradient-to-br from-{phase}/20 to-background">
      <Navigation />
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-3xl mx-auto space-y-8">
          {/* Header */}
          <div className="text-center space-y-4">
            <h1 className="text-4xl font-bold text-{phase}-dark">{Phase Name}</h1>
            <p className="text-lg text-muted-foreground">{Phase description}</p>
          </div>

          {/* Form Card */}
          <Card className="border-{phase}-dark/20 glow-{phase}">
            <CardHeader>...</CardHeader>
            <CardContent>
              <PhaseForm userId={session.user.id} />
            </CardContent>
          </Card>

          {/* Footer message */}
          <div className="text-center text-sm text-muted-foreground">
            <p>{Sacred container reminder}</p>
          </div>
        </div>
      </main>
    </div>
  )
}
\`\`\`

### Form Pattern

\`\`\`tsx
export function PhaseForm({ userId }: { userId: string }) {
  const [text, setText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    const response = await fetch("/api/story-beats", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        phase: "phase-name",
        text,
        color: "#hexcolor",
        sound: "Musical key",
      }),
    })

    if (response.ok) {
      playPhaseSound("phase-name")
      router.push("/lighthouse")
    }

    setIsLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Textarea value={text} onChange={(e) => setText(e.target.value)} />
      <Button type="submit" disabled={isLoading}>
        {isLoading ? "Saving..." : "Save"}
      </Button>
    </form>
  )
}
\`\`\`

---

## Creative Advancement Scenario

### Desired Outcome
User wants to process a difficult experience and find meaning.

### Current Reality
They have pain but no structured way to work with it.

### Natural Progression

1. **Landing** → User creates account
2. **Lighthouse** → Sees empty spiral, clicks "Start Journey"
3. **Inquiry** → Asks "What wants to emerge?" → Creates first story beat
4. **Lighthouse** → Sees beat appear on spiral in yellow
5. **Reflection** → Goes deeper, notices patterns → Creates violet beat
6. **Insight** → "I realize..." → Creates white-gold beat
7. **Commitment** → Selects relevant Emerald Rings → Creates emerald beat
8. **Sharing** → Opens ShareStoryDialog → Shares with community
9. **Community** → Sees their beam on collective lighthouse
10. **Witnessing** → Another user witnesses their story
11. **Healing** → Acknowledges related wound → Begins tracking
12. **Wisdom** → Searches for relevant Elder teaching
13. **Return** → Begins next loop of spiral

**Resolution**: Pain has been witnessed, named, and contextualized within a healing framework.

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the LightHouse platform adequately?**

This spec provides:
1. Complete route structure
2. Technology stack
3. Color system
4. Authentication pattern
5. Data flow
6. API endpoints
7. Component patterns
8. User journey

The platform succeeds when users feel **held in a sacred container** where their stories can safely unfold and transform.

---

## Related Specifications

- [data-model.spec.md](./data-model.spec.md) - Database schema
- [phase-forms.spec.md](./phase-forms.spec.md) - Form components
- [ceremony-service.spec.md](./ceremony-service.spec.md) - Ceremony orchestration
- [community-service.spec.md](./community-service.spec.md) - Sharing & witnessing
