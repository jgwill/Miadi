# Phase Forms Specification

> **RISE Framework Document** | Version 1.0
>
> Specifications for the four phase forms: Inquiry, Reflection, Insight, Commitment.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Story beats** that capture their narrative journey through each phase of the healing spiral.

### How They'll Know They've Achieved This

- Text is saved and appears on their spiral visualization
- Phase-appropriate sound plays
- They can navigate to the next phase or return to lighthouse

---

## Structural Tension Dynamics

### Current Reality
User has something to express but needs a structured container.

### Desired Outcome
Their expression is captured, colored by phase, and woven into their journey.

### Natural Progression
Enter phase → Write in sacred container → Submit → Hear resonant sound → See on spiral

---

## Common Form Pattern

All four phase forms share this structure:

\`\`\`tsx
"use client"

interface PhaseFormProps {
  userId: string
}

export function PhaseForm({ userId }: PhaseFormProps) {
  const [text, setText] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch("/api/story-beats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phase: "PHASE_NAME",
          text,
          color: "PHASE_HEX",
          sound: "PHASE_SOUND",
          // ... phase-specific fields
        }),
      })

      if (!response.ok) throw new Error("Failed to save")

      playPhaseSound("PHASE_NAME")
      router.push("/lighthouse")
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred")
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Form fields */}
      {error && <p className="text-sm text-destructive">{error}</p>}
      <div className="flex gap-4">
        <Button type="submit" disabled={isLoading} className="flex-1 bg-PHASE-dark">
          {isLoading ? "Saving..." : "Save"}
        </Button>
        <Button type="button" variant="outline" onClick={() => router.push("/lighthouse")}>
          Return to Lighthouse
        </Button>
      </div>
    </form>
  )
}
\`\`\`

---

## 💛 Inquiry Form

### File Location
`components/inquiry-form.tsx`

### Phase Configuration

| Property | Value |
|----------|-------|
| Phase | `yellow` |
| Color | `#fbbf24` |
| Sound | `G Major` |
| Prompt | "What wants to emerge through you?" |

### Form Elements

\`\`\`tsx
<Label htmlFor="inquiry-text">Your Inquiry</Label>
<Textarea
  id="inquiry-text"
  placeholder="What wants to emerge through you? What questions are calling for your attention?"
  value={text}
  onChange={(e) => setText(e.target.value)}
  rows={8}
  className="resize-none bg-yellow-inquiry/5 border-yellow-inquiry-dark/20 focus:border-yellow-inquiry-dark"
  required
/>
\`\`\`

### Button Styling

\`\`\`tsx
className="bg-yellow-inquiry-dark hover:bg-yellow-inquiry-dark/90"
\`\`\`

### Submission Payload

\`\`\`json
{
  "phase": "yellow",
  "text": "user's inquiry text",
  "color": "#fbbf24",
  "sound": "G Major"
}
\`\`\`

---

## 💜 Reflection Form

### File Location
`components/reflection-form.tsx`

### Phase Configuration

| Property | Value |
|----------|-------|
| Phase | `violet` |
| Color | `#8b5cf6` |
| Sound | `C Minor` |
| Prompt | "What patterns are present?" |

### Unique Features

**Privacy Toggle**:
\`\`\`tsx
<div className="flex items-center justify-between p-4 rounded-lg bg-muted">
  <div className="space-y-0.5">
    <Label htmlFor="privacy-toggle">Keep Private</Label>
    <p className="text-sm text-muted-foreground">
      {isPrivate
        ? "Your reflection will only be visible to you"
        : "You'll be able to share this with the community"}
    </p>
  </div>
  <Switch id="privacy-toggle" checked={isPrivate} onCheckedChange={setIsPrivate} />
</div>
\`\`\`

**Share Dialog Integration**:
- If user unchecks "Keep Private", after save:
  1. Store `savedBeatId`
  2. Show `ShareStoryDialog`
  3. Navigate to `/community` after sharing

### State

\`\`\`tsx
const [isPrivate, setIsPrivate] = useState(true)
const [savedBeatId, setSavedBeatId] = useState<string | null>(null)
const [showShareDialog, setShowShareDialog] = useState(false)
\`\`\`

### Conditional Render

\`\`\`tsx
if (showShareDialog && savedBeatId) {
  return (
    <div className="space-y-4">
      <p>Your reflection has been saved. Now choose how to share it.</p>
      <ShareStoryDialog
        storyBeatId={savedBeatId}
        storyText={text}
        onShare={() => router.push("/community")}
      >
        <Button>Configure Sharing</Button>
      </ShareStoryDialog>
      <Button variant="outline" onClick={() => router.push("/community")}>
        Skip Sharing
      </Button>
    </div>
  )
}
\`\`\`

### Submission Payload

\`\`\`json
{
  "phase": "violet",
  "text": "user's reflection text",
  "color": "#8b5cf6",
  "sound": "C Minor",
  "is_shared": false
}
\`\`\`

---

## ✨ Insight Form

### File Location
`components/insight-form.tsx`

### Phase Configuration

| Property | Value |
|----------|-------|
| Phase | `white-gold` |
| Color | `#f59e0b` |
| Sound | `C Major 7` |
| Prompt | "What new meaning appears?" |

### Unique Features

**Summary Field** (title for the insight):

\`\`\`tsx
<div className="space-y-2">
  <Label htmlFor="insight-summary">Insight Summary</Label>
  <Input
    id="insight-summary"
    placeholder="A brief title for your insight..."
    value={summary}
    onChange={(e) => setSummary(e.target.value)}
    className="bg-white-gold-insight/5 border-white-gold-insight-dark/20"
    required
  />
</div>

<div className="space-y-2">
  <Label htmlFor="insight-text">Full Insight</Label>
  <Textarea
    id="insight-text"
    placeholder="What new understanding has emerged?"
    value={text}
    onChange={(e) => setText(e.target.value)}
    rows={8}
    className="bg-white-gold-insight/5 border-white-gold-insight-dark/20"
    required
  />
</div>
\`\`\`

### State

\`\`\`tsx
const [text, setText] = useState("")
const [summary, setSummary] = useState("")
\`\`\`

### Submission Payload

\`\`\`json
{
  "phase": "white-gold",
  "text": "user's full insight text",
  "color": "#f59e0b",
  "sound": "C Major 7",
  "insight": {
    "summary": "insight title"
  }
}
\`\`\`

---

## 💚 Commitment Form

### File Location
`components/commitment-form.tsx`

### Phase Configuration

| Property | Value |
|----------|-------|
| Phase | `emerald` |
| Color | `#10b981` |
| Sound | (varies) |
| Prompt | "What will you honor?" |

### Unique Features

**Seven Emerald Rings Selection**:

\`\`\`tsx
const EMERALD_RINGS = [
  {
    name: "truthful_speaking",
    label: "Truthful Speaking",
    description: "I commit to speaking my truth with care and courage",
  },
  {
    name: "deeper_listening",
    label: "Deeper Listening",
    description: "I commit to listening beyond words to what wants to be heard",
  },
  {
    name: "consistent_showing_up",
    label: "Consistent Showing Up",
    description: "I commit to being present even when it's difficult",
  },
  {
    name: "sacred_container_protection",
    label: "Sacred Container Protection",
    description: "I commit to honoring the privacy and safety of shared stories",
  },
  {
    name: "right_timing_of_help",
    label: "Right Timing of Help",
    description: "I commit to offering support when it serves, not when it soothes my discomfort",
  },
  {
    name: "reciprocal_obligation",
    label: "Reciprocal Obligation",
    description: "I commit to honoring the give and take of relationship",
  },
  {
    name: "community_empowerment",
    label: "Community Empowerment",
    description: "I commit to strengthening the collective, not just myself",
  },
]
\`\`\`

**Ring Selection UI**:

\`\`\`tsx
<div className="space-y-4">
  {EMERALD_RINGS.map((ring) => (
    <div
      key={ring.name}
      className="flex items-start space-x-3 p-4 rounded-lg border border-emerald-commitment-dark/20 hover:bg-emerald-commitment/5"
    >
      <Checkbox
        id={ring.name}
        checked={selectedRings.has(ring.name)}
        onCheckedChange={() => toggleRing(ring.name)}
      />
      <div className="flex-1 space-y-1">
        <Label htmlFor={ring.name} className="font-semibold cursor-pointer">
          {ring.label}
        </Label>
        <p className="text-sm text-muted-foreground">{ring.description}</p>
      </div>
    </div>
  ))}
</div>
\`\`\`

**Reflection Textarea** (optional):

\`\`\`tsx
<div className="space-y-2">
  <Label htmlFor="commitment-reflection">Commitment Reflection (Optional)</Label>
  <Textarea
    id="commitment-reflection"
    placeholder="What do these commitments mean to you?"
    value={reflectionText}
    onChange={(e) => setReflectionText(e.target.value)}
    rows={6}
    className="bg-emerald-commitment/5 border-emerald-commitment-dark/20"
  />
</div>
\`\`\`

### State

\`\`\`tsx
const [selectedRings, setSelectedRings] = useState<Set<string>>(new Set())
const [reflectionText, setReflectionText] = useState("")

const toggleRing = (ringName: string) => {
  const newSelected = new Set(selectedRings)
  if (newSelected.has(ringName)) {
    newSelected.delete(ringName)
  } else {
    newSelected.add(ringName)
  }
  setSelectedRings(newSelected)
}
\`\`\`

### Submit Button

Disabled until at least one ring selected:

\`\`\`tsx
<Button
  type="submit"
  disabled={isLoading || selectedRings.size === 0}
  className="bg-emerald-commitment-dark hover:bg-emerald-commitment-dark/90"
>
  {isLoading ? "Saving..." : "Affirm Commitments"}
</Button>
\`\`\`

### API Endpoint

Uses `/api/commitments` instead of `/api/story-beats`:

\`\`\`tsx
const response = await fetch("/api/commitments", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    rings: Array.from(selectedRings),
    reflection: reflectionText,
  }),
})
\`\`\`

---

## Sound Integration

### Sound Function

\`\`\`tsx
import { playPhaseSound } from "@/lib/sound"

// After successful save:
playPhaseSound("yellow")  // G Major
playPhaseSound("violet")  // C Minor
playPhaseSound("white-gold")  // C Major 7
playPhaseSound("emerald")  // (varies)
\`\`\`

### Sound Library Location

`lib/sound.ts`

---

## Creative Advancement Scenario

### Desired Outcome
User wants to capture a moment of clarity.

### Current Reality
They had an insight but haven't recorded it.

### Natural Progression

1. User navigates to `/insight`
2. Sees White-Gold Insight page with warm gradient
3. Enters summary: "My fear is actually about control"
4. Writes full insight in textarea
5. Clicks "Capture Insight"
6. C Major 7 plays
7. Redirects to Lighthouse
8. Sees new white-gold beat on spiral

**Resolution**: Insight captured and integrated into journey.

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the phase forms adequately?**

This spec provides:
1. Common form pattern
2. Phase-specific configurations
3. Unique features per form
4. Styling patterns
5. API payloads
6. Sound integration

The forms succeed when users feel they're **entering a sacred container** appropriate to each phase's energy.

---

## Related Specifications

- [app.spec.md](./app.spec.md) - Page structure
- [data-model.spec.md](./data-model.spec.md) - Story beat schema
- [share-story-dialog.spec.md](./share-story-dialog.spec.md) - Sharing controls
