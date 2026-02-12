# Story Studio Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies the main story editing workspace of NCP Story Studio.

---

## Desired Outcome Definition

### What This Enables Users to Create

A **unified workspace** where writers can explore and edit their narrative structure through multiple views while collaborating with AI agents.

### How They'll Know They've Achieved This

- They can switch between views instantly without losing context
- They can see the same story through different structural lenses
- They can edit elements inline with immediate feedback
- They can chat with AI agents who understand the story's current state
- They can navigate from chat references directly to story elements

### What Makes This Valuable

The Story Studio makes the invisible visible. Writers can finally see the structural dynamics of their stories and manipulate them directly.

---

## Structural Tension Dynamics

### Current Reality
Writers work on stories without seeing the structural relationships between elements.

### Desired Outcome
Every structural element is visible, connected, and editable within a unified workspace.

### Natural Progression
The tabbed interface allows progressive exploration—start with Overview, drill into specific aspects, return to the whole.

---

## Component Architecture

### File Location
`pages/StoryStudio.tsx`

### Dependencies
\`\`\`typescript
import { useParams } from 'react-router-dom';
import { useStore } from '../store';
import Overview from '../components/Story/Overview';
import { SubtextPerspectives, SubtextPlayers, SubtextBeats, SubtextPoints } from '../components/Story/Subtext';
import StoryGraph from '../components/Story/StoryGraph';
import AgentInterface from '../components/Chat/AgentInterface';
\`\`\`

---

## Layout Structure

\`\`\`
┌─────────────────────────────────────────────────────────────────────┐
│                         Tab Navigation                               │
│  [Overview] [Storypoints] [Perspectives] [Players] [Storybeats] [Graph] │
├──────────────────────────────────────────────┬──────────────────────┤
│                                              │                      │
│                                              │    Agent Interface   │
│            Content Area                      │                      │
│         (View-specific)                      │    ┌────────────┐   │
│                                              │    │ Chat Panel │   │
│                                              │    │            │   │
│                                              │    │ Mia 🧠     │   │
│                                              │    │ Miette 🌸  │   │
│                                              │    │ Ava8 🎨    │   │
│                                              │    │            │   │
│                                              │    └────────────┘   │
├──────────────────────────────────────────────┴──────────────────────┤
│ (Mobile: FAB to toggle chat)                                        │
└─────────────────────────────────────────────────────────────────────┘
\`\`\`

---

## Feature Specifications

### 1. Route Handling

**Route**: `/story/:storyId`

**On Mount**:
\`\`\`typescript
useEffect(() => {
  if (storyId && (!currentStory || currentStory.id !== storyId)) {
    loadStory(storyId);
  }
}, [storyId, currentStory, loadStory]);
\`\`\`

**Loading State**: Show "Loading Lattice..." while story loads

---

### 2. Tab Navigation

**Purpose**: Switch between structural views

**Tabs**:
| Tab | View Mode | Icon | Component |
|-----|-----------|------|-----------|
| Overview | `overview` | Eye | `<Overview />` |
| Storypoints | `storypoints` | Target | `<SubtextPoints />` |
| Perspectives | `perspectives` | Grid | `<SubtextPerspectives />` |
| Players | `players` | Users | `<SubtextPlayers />` |
| Storybeats | `storybeats` | Activity | `<SubtextBeats />` |
| Graph | `graph` | Network | `<StoryGraph />` |

**Active State**:
\`\`\`css
/* Active tab */
border-indigo-500 text-white

/* Inactive tab */
border-transparent text-slate-500 hover:text-slate-300 hover:border-slate-700
\`\`\`

**Actions**:
- Click tab → `setViewMode(tabId)`
- Active tab determined by `viewMode` from store

---

### 3. Content Area

**Purpose**: Display the selected view

**Rendering Logic**:
\`\`\`typescript
const renderContent = () => {
  switch(viewMode) {
    case 'overview': return <Overview story={currentStory} />;
    case 'storypoints': return <SubtextPoints narrative={currentNarrative} />;
    case 'perspectives': return <SubtextPerspectives narrative={currentNarrative} />;
    case 'players': return <SubtextPlayers narrative={currentNarrative} />;
    case 'storybeats': return <SubtextBeats narrative={currentNarrative} focusedBeatId={focusedBeatId} />;
    case 'graph': return <StoryGraph narrative={currentNarrative} onBeatClick={handleBeatClick} />;
    default: return <Overview story={currentStory} />;
  }
};
\`\`\`

**Narrative Access**: `currentStory.narratives[0]` (simplified for MVP)

**Styling**:
- Regular views: scrollable with padding
- Graph view: full-height, no overflow (handles its own scrolling)

---

### 4. Agent Interface Panel

**Purpose**: AI collaboration sidebar

**Props**:
\`\`\`typescript
<AgentInterface 
  mobileIsOpen={isMobileChatOpen} 
  onClose={() => setIsMobileChatOpen(false)} 
/>
\`\`\`

**Responsive Behavior**:
- Desktop: Always visible as right sidebar
- Mobile: Hidden by default, shown via FAB toggle

---

### 5. Mobile Chat FAB

**Purpose**: Toggle agent interface on mobile

**Condition**: Only shown when `!isMobileChatOpen`

**Styling**:
\`\`\`css
md:hidden fixed bottom-6 right-6 z-40 
w-14 h-14 bg-indigo-600 rounded-full 
shadow-[0_4px_20px_rgba(79,70,229,0.5)]
\`\`\`

**Icon**: Sparkles

**Action**: `setIsMobileChatOpen(true)`

---

### 6. Beat Focus Navigation

**Purpose**: Navigate from graph/chat to specific beat

**Handler**:
\`\`\`typescript
const handleBeatClick = (beatId: string) => {
  setFocusedBeatId(beatId);
  setViewMode('storybeats');
};
\`\`\`

**Effect in SubtextBeats**:
- Scroll focused beat into view
- Highlight with ring and shadow

---

## State Integration

### Read from Store
\`\`\`typescript
const { 
  currentStory, 
  loadStory, 
  viewMode, 
  setViewMode, 
  focusedBeatId, 
  setFocusedBeatId 
} = useStore();
\`\`\`

### Local State
\`\`\`typescript
const [isMobileChatOpen, setIsMobileChatOpen] = useState(false);
\`\`\`

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to understand how their story's beats connect.

**Current Reality**: They see beats as isolated events.

**Natural Progression**:
1. User opens Story Studio
2. Clicks "Graph" tab
3. Sees visual network of beats and their relationships
4. Clicks a specific beat node
5. View switches to Storybeats with that beat focused and scrolled into view
6. User edits the beat inline
7. Returns to Graph to see how it fits

**Resolution**: User understands story structure spatially and temporally.

**Supporting Features**: Graph visualization, beat click navigation, focus highlighting, inline editing

---

## Accessibility

- Tab navigation keyboard-accessible
- Focus management on view changes
- Mobile FAB has aria-label
- Content areas have proper heading hierarchy

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the functionality adequately?**

This spec provides:
1. Complete layout structure with responsive behavior
2. Tab navigation with state binding
3. Content rendering logic
4. Navigation flow between views
5. Mobile-specific behavior

The Story Studio succeeds when users can **explore their story from any angle** and return to the whole without losing context.

---

## Related Specifications

- [story-views.spec.md](./story-views.spec.md) - Individual view components
- [agent-interface.spec.md](./agent-interface.spec.md) - Chat panel details
- [graph-visualization.spec.md](./graph-visualization.spec.md) - Graph component
- [state-management.spec.md](./state-management.spec.md) - View mode state
