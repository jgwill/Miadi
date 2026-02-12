# Story Views Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies all story visualization components: Overview, Perspectives, Players, Storypoints, Storybeats.

---

## Desired Outcome Definition

### What These Enable Users to Create

**Multi-dimensional views** of the same narrative data, each revealing different structural aspects while maintaining connection to the whole.

### How They'll Know They've Achieved This

- Same data appears differently based on selected lens
- Each view highlights relationships relevant to that perspective
- Users can drill down into details without losing context
- Inline editing available where appropriate

### What Makes This Valuable

Different views answer different questions about a story. "Who are the players?" is distinct from "How does tension build?" — each view optimizes for its question.

---

## Component Architecture

### File Locations
- `components/Story/Overview.tsx`
- `components/Story/Subtext.tsx` (exports multiple components)

---

## 1. Overview Component

### Purpose
Display story metadata and high-level summary.

### Props
\`\`\`typescript
interface OverviewProps {
  story: Story;
}
\`\`\`

### Content Structure
\`\`\`
┌─────────────────────────────────────────────┐
│ Story Title                                 │
│ Genre Badge          Created Date           │
├─────────────────────────────────────────────┤
│ Logline                                     │
│ (Full text)                                 │
├─────────────────────────────────────────────┤
│ Narratives Count                            │
│ Quick Stats                                 │
└─────────────────────────────────────────────┘
\`\`\`

### Implementation Notes
- Uses `story.title`, `story.genre`, `story.logline`, `story.created_at`
- Shows count of narratives
- Entry point for understanding the story before diving into structure

---

## 2. SubtextPerspectives Component

### Purpose
Display the four throughline perspectives of the narrative.

### Props
\`\`\`typescript
interface SubtextPerspectivesProps {
  narrative: Narrative;
}
\`\`\`

### Data Source
`narrative.subtext.perspectives`

### Layout
\`\`\`
┌────────────────────┐ ┌────────────────────┐
│ Perspective Card   │ │ Perspective Card   │
│ [Summary]          │ │ [Summary]          │
│ POV: i             │ │ POV: you           │
│ [Storytelling...]  │ │ [Storytelling...]  │
└────────────────────┘ └────────────────────┘
┌────────────────────┐ ┌────────────────────┐
│ Perspective Card   │ │ Perspective Card   │
│ POV: we            │ │ POV: they          │
└────────────────────┘ └────────────────────┘
\`\`\`

### Card Elements
- Header: `perspective.summary` (title)
- Badge: `POV: ${perspective.pov}` (uppercase, indigo)
- Body: `perspective.storytelling || "No description provided."`

### Styling
\`\`\`css
/* Grid */
grid grid-cols-1 md:grid-cols-2 gap-4

/* Card */
bg-slate-900 border border-slate-800 p-5 rounded-xl 
hover:border-indigo-500/50 transition-colors

/* POV Badge */
px-2 py-1 bg-slate-950 rounded text-xs font-mono text-indigo-400 uppercase border border-slate-800
\`\`\`

---

## 3. SubtextPlayers Component

### Purpose
Display characters and their narrative roles.

### Props
\`\`\`typescript
interface SubtextPlayersProps {
  narrative: Narrative;
}
\`\`\`

### Data Source
`narrative.subtext.players`

### Layout
\`\`\`
┌─────────────────────────────────────────────┐
│ [Avatar] Player Name                        │
│          ROLE (uppercase)                   │
│          Summary text...                    │
│          🎨 Visual description (if exists)  │
└─────────────────────────────────────────────┘
\`\`\`

### Card Elements
- Avatar: Circle with Users icon
- Name: `player.name` (bold)
- Role: `player.role` (uppercase, indigo, tracking-wider)
- Summary: `player.summary`
- Visual: `player.visual` (italic, with 🎨 prefix, left border)

### Styling
\`\`\`css
/* Container */
space-y-4

/* Card */
flex gap-4 bg-slate-900 border border-slate-800 p-4 rounded-xl

/* Avatar */
w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center shrink-0

/* Role */
text-xs text-indigo-400 mb-2 uppercase tracking-wider

/* Visual quote */
text-xs text-slate-500 italic border-l-2 border-slate-700 pl-2 my-2
\`\`\`

---

## 4. SubtextPoints Component

### Purpose
Display key structural moments (storypoints) of the narrative.

### Props
\`\`\`typescript
interface SubtextPointsProps {
  narrative: Narrative;
}
\`\`\`

### Data Source
`narrative.subtext.storypoints`

### Layout
\`\`\`
┌─────────────────────────────────┐ ┌─────────────────────────────────┐
│ [APPRECIATION]   [function]     │ │ [APPRECIATION]   [function]     │
│ Summary Title                   │ │ Summary Title                   │
│                                 │ │                                 │
│ Storytelling text...            │ │ Storytelling text...            │
│                                 │ │                                 │
│ → "illustration"                │ │ → "illustration"                │
└─────────────────────────────────┘ └─────────────────────────────────┘
\`\`\`

### Card Elements
- Appreciation label: `storypoint.custom_appreciation || storypoint.appreciation`
- Narrative function badge: `storypoint.narrative_function`
- Summary: `storypoint.summary` (title)
- Storytelling: `storypoint.storytelling`
- Illustration: `storypoint.illustration` (with arrow prefix)

### Styling
\`\`\`css
/* Grid */
grid grid-cols-1 lg:grid-cols-2 gap-6

/* Card */
bg-slate-900 border border-slate-800 rounded-xl p-6 
hover:border-indigo-500/30 transition-all group relative overflow-hidden flex flex-col

/* Left accent bar (on hover) */
absolute top-0 left-0 w-1 h-full 
bg-gradient-to-b from-indigo-500 to-purple-500 
opacity-0 group-hover:opacity-100

/* Appreciation label */
text-[10px] uppercase tracking-widest text-slate-500 font-bold

/* Function badge */
text-[10px] font-mono text-indigo-400 bg-indigo-500/10 px-2 py-1 rounded border border-indigo-500/20

/* Illustration */
pt-3 border-t border-slate-800 flex items-center gap-2 text-xs text-slate-500 italic
\`\`\`

---

## 5. SubtextBeats Component

### Purpose
Display temporal progression of storybeats in a timeline.

### Props
\`\`\`typescript
interface SubtextBeatsProps {
  narrative: Narrative;
  focusedBeatId?: string | null;
}
\`\`\`

### Data Source
`narrative.subtext.storybeats`

### Layout
\`\`\`
          Timeline Line (vertical)
               │
    ┌──────────┴──────────┐
    │ [1] ──── Beat Card  │ (odd: right side)
    │                     │
    │ Beat Card ──── [2]  │ (even: left side)
    │                     │
    │ [3] ──── Beat Card  │
    │                     │
    │ Beat Card ──── [4]  │
    └─────────────────────┘
\`\`\`

### Beat Card Elements
- Sequence circle: Number badge
- Appreciation label: `signpost`, `progression`, or `event`
- Narrative function badge
- Summary (editable title)
- Illustration (editable, italic)
- Storytelling (editable, multiline)
- Tones (if exist): Abstraction, Spatial, Temporal badges

### Tones Display
\`\`\`
┌──────────────────────────────────────┐
│ A: situation  S: potential  T: expression │
└──────────────────────────────────────┘
\`\`\`

### Focus Behavior
When `focusedBeatId` matches a beat:
1. Scroll beat into view with `scrollIntoView({ behavior: 'smooth', block: 'center' })`
2. Apply focus styling: `border-indigo-500 ring-1 ring-indigo-500/50 shadow-[0_0_20px_rgba(99,102,241,0.15)]`
3. Scale up sequence circle

### Edit Mode
Each beat card supports inline editing:

**Edit Button**: Appears on hover (Edit2 icon, top-right)

**Edit State**:
\`\`\`typescript
const [isEditing, setIsEditing] = useState(false);
const [data, setData] = useState({
  summary: beat.summary || '',
  illustration: beat.illustration || '',
  storytelling: beat.storytelling || ''
});
\`\`\`

**Edit Form Fields**:
1. Summary: Single-line input
2. Illustration: Single-line input
3. Storytelling: Textarea (h-32)

**Actions**:
- Save → `updateStorybeat(beat.id, data)` → exit edit mode
- Cancel → reset data to original → exit edit mode

### Timeline CSS
\`\`\`css
/* Timeline line */
before:absolute before:inset-0 before:ml-5 before:-translate-x-px 
md:before:mx-auto md:before:translate-x-0 
before:h-full before:w-0.5 
before:bg-gradient-to-b before:from-transparent before:via-slate-700 before:to-transparent

/* Alternating layout */
md:odd:flex-row-reverse
md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2
\`\`\`

---

## State Integration

### Read from Store
\`\`\`typescript
const { updateStorybeat } = useStore();
\`\`\`

### Update Beat
\`\`\`typescript
updateStorybeat(beatId: string, updates: Partial<StoryBeat>)
\`\`\`

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to refine a weak storybeat.

**Current Reality**: They sense the beat doesn't carry enough weight.

**Natural Progression**:
1. User navigates to Storybeats view
2. Scrolls through timeline, finds the weak beat
3. Hovers over card, sees Edit button
4. Clicks Edit or clicks on any text field
5. Form appears with current values
6. User revises storytelling text
7. Clicks Save
8. Beat updates immediately in timeline
9. User continues reviewing other beats

**Resolution**: Beat refined without leaving context.

**Supporting Features**: Inline editing, immediate state update, visual feedback

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the views adequately?**

This spec provides:
1. Complete prop interfaces
2. Data source mapping
3. Layout structure for each view
4. Styling patterns
5. Interactive behaviors (editing, focusing)
6. State integration points

Each view succeeds when it **answers its specific structural question clearly** while maintaining connection to the narrative whole.

---

## Related Specifications

- [ncp-schema.spec.md](./ncp-schema.spec.md) - Data structures displayed
- [story-studio.spec.md](./story-studio.spec.md) - Parent container
- [state-management.spec.md](./state-management.spec.md) - Update patterns
