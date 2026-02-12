# Wellbriety Wisdom Service Specification

> **RISE Framework Document** | Version 1.0
>
> Specifications for Indigenous wisdom integration from the Wellbriety movement.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Connection to ancestral wisdom** that guides their healing journey through Elder teachings.

### How They'll Know They've Achieved This

- They receive daily wisdom relevant to current date
- They can search wisdom by theme
- Wisdom connects to their current phase
- Wisdom supports their Emerald Ring commitments

---

## Structural Tension Dynamics

### Current Reality
Users navigate healing without Elder guidance.

### Desired Outcome
Indigenous wisdom contextualizes and supports their journey.

### Natural Progression
Seek wisdom → Receive teaching → Apply to phase/ring → Integrate into practice

---

## Data Source

### Knowledge Base
`wellbriety_knowledge_base.json`

### Entry Structure
\`\`\`typescript
interface WellbrietyEntry {
  date: string        // "MMDD" format (e.g., "0115" = Jan 15)
  quote: string       // Elder's words
  author: string | null
  reflection: string  // Teaching context
  prayer: string | null
}
\`\`\`

### Size
365 entries (one per day of year)

---

## Service Architecture

### File Location
`lib/ceremony/wellbriety-wisdom.ts`

### Functions

\`\`\`typescript
// Get wisdom for today
export function getTodaysWisdom(): WellbrietyEntry | null

// Get wisdom by specific date
export function getWisdomByDate(monthDay: string): WellbrietyEntry | null

// Get random wisdom
export function getRandomWisdom(): WellbrietyEntry

// Search by keyword
export function searchWisdom(keyword: string): WellbrietyEntry[]

// Get wisdom for narrative phase
export function getWisdomForPhase(phase: NarrativePhase): WellbrietyEntry[]

// Get wisdom for Emerald Ring
export function getWisdomForRing(ring: EmeraldRing): WellbrietyEntry[]

// Get contextual counsel
export function getEldersCounsel(context): { wisdom, counsel_type } | null

// Format for display
export function formatWisdom(entry: WellbrietyEntry): string

// Get ceremonial calendar
export function getCeremonialCalendar(): MonthWisdom[]

// Get phase wellness practice
export function getPhaseWellnessPractice(phase: NarrativePhase): PhasePractice
\`\`\`

---

## Core Functions

### getTodaysWisdom()

**Purpose**: Get wisdom for current date.

**Implementation**:
\`\`\`typescript
export function getTodaysWisdom(): WellbrietyEntry | null {
  const today = new Date()
  const month = String(today.getMonth() + 1).padStart(2, "0")
  const day = String(today.getDate()).padStart(2, "0")
  const dateKey = month + day

  return wellbrietyData.find(e => e.date === dateKey) || null
}
\`\`\`

---

### searchWisdom()

**Purpose**: Find teachings by keyword.

**Implementation**:
\`\`\`typescript
export function searchWisdom(keyword: string): WellbrietyEntry[] {
  const lowercaseKeyword = keyword.toLowerCase()

  return wellbrietyData.filter(entry => {
    const searchText = `${entry.quote} ${entry.reflection} ${entry.prayer || ""} ${entry.author || ""}`.toLowerCase()
    return searchText.includes(lowercaseKeyword)
  })
}
\`\`\`

---

### getWisdomForPhase()

**Purpose**: Get wisdom relevant to narrative phase.

**Phase Keywords**:
\`\`\`typescript
const phaseKeywords: Record<NarrativePhase, string[]> = {
  yellow: ["question", "search", "wonder", "begin", "path", "journey", "seek"],
  violet: ["reflect", "truth", "honesty", "pain", "struggle", "heart", "feel"],
  "white-gold": ["discover", "realize", "understand", "wisdom", "insight", "clarity", "know"],
  emerald: ["commit", "promise", "action", "responsibility", "serve", "community", "give"],
}
\`\`\`

---

### getWisdomForRing()

**Purpose**: Get wisdom for Emerald Ring commitment.

**Ring Keywords**:
\`\`\`typescript
const ringKeywords: Record<EmeraldRing, string[]> = {
  truthful_speaking: ["truth", "honest", "speak", "word", "voice"],
  deeper_listening: ["listen", "hear", "silence", "attend", "present"],
  consistent_showing_up: ["reliable", "present", "honor", "commit", "promise"],
  sacred_container_protection: ["protect", "sacred", "trust", "respect", "honor"],
  right_timing_of_help: ["help", "serve", "support", "give", "assist"],
  reciprocal_obligation: ["reciprocal", "exchange", "balance", "give", "receive"],
  community_empowerment: ["community", "people", "together", "empower", "elevate"],
}
\`\`\`

---

### getEldersCounsel()

**Purpose**: Get contextual wisdom based on user's situation.

**Priority Logic**:
\`\`\`typescript
export function getEldersCounsel(context: {
  phase?: NarrativePhase
  ring?: EmeraldRing
  keyword?: string
}): { wisdom: WellbrietyEntry; counsel_type: string } | null {
  // Priority 1: Specific keyword search
  if (context.keyword) {
    const results = searchWisdom(context.keyword)
    if (results.length > 0) {
      return { wisdom: results[0], counsel_type: "search" }
    }
  }

  // Priority 2: Emerald Ring specific
  if (context.ring) {
    const results = getWisdomForRing(context.ring)
    if (results.length > 0) {
      return { wisdom: randomPick(results), counsel_type: "ring_specific" }
    }
  }

  // Priority 3: Phase specific
  if (context.phase) {
    const results = getWisdomForPhase(context.phase)
    if (results.length > 0) {
      return { wisdom: randomPick(results), counsel_type: "phase_specific" }
    }
  }

  // Priority 4: Today's wisdom
  const todaysWisdom = getTodaysWisdom()
  if (todaysWisdom) {
    return { wisdom: todaysWisdom, counsel_type: "daily" }
  }

  return null
}
\`\`\`

---

### getCeremonialCalendar()

**Purpose**: Get monthly wisdom themes.

**Monthly Themes**:
\`\`\`typescript
const months = [
  { month: "January", theme: "New Beginnings", keywords: ["begin", "new", "path"] },
  { month: "February", theme: "Relationships", keywords: ["love", "relationship", "together"] },
  { month: "March", theme: "Renewal", keywords: ["renew", "spring", "grow"] },
  { month: "April", theme: "Growth", keywords: ["grow", "plant", "nurture"] },
  { month: "May", theme: "Gratitude", keywords: ["thank", "grateful", "honor"] },
  { month: "June", theme: "Community", keywords: ["community", "people", "together"] },
  { month: "July", theme: "Freedom", keywords: ["free", "choice", "will"] },
  { month: "August", theme: "Harvest", keywords: ["harvest", "gather", "abundance"] },
  { month: "September", theme: "Wisdom", keywords: ["wisdom", "elder", "teach"] },
  { month: "October", theme: "Balance", keywords: ["balance", "harmony", "peace"] },
  { month: "November", theme: "Giving", keywords: ["give", "share", "generosity"] },
  { month: "December", theme: "Reflection", keywords: ["reflect", "remember", "honor"] },
]
\`\`\`

---

### getPhaseWellnessPractice()

**Purpose**: Connect phase to wellness practice.

**Practices**:
\`\`\`typescript
const practices: Record<NarrativePhase, { practice: string; keyword: string }> = {
  yellow: {
    practice: "Morning prayer and intention setting. Begin the day with gratitude.",
    keyword: "morning",
  },
  violet: {
    practice: "Silent reflection. Sit with your truth without rushing to action.",
    keyword: "silence",
  },
  "white-gold": {
    practice: "Ceremony and ritual. Honor your breakthroughs with sacred acknowledgment.",
    keyword: "ceremony",
  },
  emerald: {
    practice: "Service to others. Put your commitments into action in community.",
    keyword: "serve",
  },
}
\`\`\`

---

## API Endpoint

### GET /api/ceremony/wisdom

\`\`\`typescript
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const type = searchParams.get("type") || "daily"
  const keyword = searchParams.get("keyword")
  const phase = searchParams.get("phase") as NarrativePhase
  const ring = searchParams.get("ring") as EmeraldRing

  let wisdom: WellbrietyEntry | null = null
  let response: any = { type }

  switch (type) {
    case "daily":
      wisdom = getTodaysWisdom()
      break

    case "random":
      wisdom = getRandomWisdom()
      break

    case "counsel":
      const counsel = getEldersCounsel({ phase, ring, keyword })
      if (counsel) {
        wisdom = counsel.wisdom
        response.counsel_type = counsel.counsel_type
      }
      break

    case "phase":
      const phaseWisdom = getWisdomForPhase(phase)
      return NextResponse.json({ wisdom: phaseWisdom, type, phase })

    case "ring":
      const ringWisdom = getWisdomForRing(ring)
      return NextResponse.json({ wisdom: ringWisdom, type, ring })
  }

  if (wisdom) {
    response.wisdom = wisdom
    response.formatted = formatWisdom(wisdom)
  }

  return NextResponse.json(response)
}
\`\`\`

---

## UI Component: EldersWisdomPortal

### File Location
`components/elders-wisdom-portal.tsx`

### Tabs Structure

\`\`\`tsx
<Tabs defaultValue="today">
  <TabsList>
    <TabsTrigger value="today">Today's Wisdom</TabsTrigger>
    <TabsTrigger value="counsel">Elder's Counsel</TabsTrigger>
    <TabsTrigger value="search">Search Teachings</TabsTrigger>
  </TabsList>

  <TabsContent value="today">
    <WisdomCard wisdom={todaysWisdom} showDate />
  </TabsContent>

  <TabsContent value="counsel">
    <Input placeholder="Enter a theme (trust, healing, forgiveness...)" />
    <QuickBadges: Forgiveness, Balance, Community, Truth, Silence />
    {eldersCounsel && <WisdomCard wisdom={eldersCounsel} />}
  </TabsContent>

  <TabsContent value="search">
    <Input placeholder="Search for wisdom..." />
    {searchResults.map(wisdom => <WisdomCard wisdom={wisdom} />)}
  </TabsContent>
</Tabs>
\`\`\`

### WisdomCard Component

\`\`\`tsx
function WisdomCard({ wisdom, showDate = false }) {
  return (
    <Card className="border-2 border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50">
      <CardHeader>
        {showDate && <Calendar icon /> wisdom.date}
        <CardTitle className="font-serif">"{wisdom.quote}"</CardTitle>
        {wisdom.author && <CardDescription>— {wisdom.author}</CardDescription>}
      </CardHeader>
      <CardContent>
        <p>{wisdom.reflection}</p>
        {wisdom.prayer && (
          <div className="border-l-4 border-amber-400">
            <Heart icon /> Prayer
            <p className="italic">{wisdom.prayer}</p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
\`\`\`

### Styling

- Amber/orange gradient background
- Serif font for quotes
- Warm, reverent aesthetic
- Prayer section highlighted

---

## Cultural Context

The Wellbriety movement:
- Founded by White Bison, Inc.
- Supports sobriety through Indigenous cultural practices
- Daily readings honor multiple Indigenous traditions
- Emphasizes "All My Relations" (Mitákuye Oyás'iŋ)

**Usage Note**: These teachings are shared with respect. The platform honors their source and does not commercialize them.

---

## Creative Advancement Scenario

### Desired Outcome
User seeking guidance on trust after betrayal.

### Current Reality
They feel stuck and need perspective.

### Natural Progression

1. User navigates to `/wisdom`
2. Sees today's daily wisdom
3. Goes to "Elder's Counsel" tab
4. Enters keyword: "trust"
5. Receives relevant Elder teaching
6. Teaching speaks to rebuilding trust slowly
7. User feels witnessed by ancestral wisdom
8. Returns to healing journey with new perspective

**Resolution**: Indigenous wisdom contextualizes personal healing.

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the Wellbriety service adequately?**

This spec provides:
1. Data structure
2. Search algorithms
3. Phase/ring keyword mappings
4. API endpoint
5. UI component structure
6. Cultural context

The service succeeds when users feel **connected to ancestral wisdom** that honors and supports their journey.

---

## Related Specifications

- [wisdom-page.spec.md](./wisdom-page.spec.md) - Page structure
- [ceremony-service.spec.md](./ceremony-service.spec.md) - Ceremony integration
- [seven-emerald-rings.data.md](./seven-emerald-rings.data.md) - Ring definitions
