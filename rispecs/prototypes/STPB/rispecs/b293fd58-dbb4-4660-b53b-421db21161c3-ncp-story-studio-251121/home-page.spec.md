# Home Page Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies the landing page and story library for NCP Story Studio.

---

## Desired Outcome Definition

### What This Enables Users to Create

A **welcoming entry point** that orients users to NCP Story Studio and provides immediate access to their stories.

### How They'll Know They've Achieved This

- Users see their active projects at a glance
- Current story context persists across sessions
- Navigation to story studio is immediate
- Resources (terminology, agent info) are discoverable

### What Makes This Valuable

First impressions matter. The home page sets the tone for the entire experience—creative, powerful, and accessible.

---

## Structural Tension Dynamics

### Current Reality
Users arrive at the application with stories in their heads and urgency to work.

### Desired Outcome
Users immediately see their work, feel oriented, and can dive into creation without friction.

### Natural Progression
The home page acts as a dashboard that remembers context and surfaces the most relevant entry points.

---

## Component Architecture

### File Location
`pages/Home.tsx`

### Dependencies
\`\`\`typescript
import { useStore } from '../store';
import { Link } from 'react-router-dom';
import { Layers, ArrowRight, Book, Sparkles, FileText, Calendar } from 'lucide-react';
\`\`\`

---

## Layout Structure

\`\`\`
┌─────────────────────────────────────────────────────┐
│                    Header Banner                     │
│   "NCP Story Studio"                                │
│   "Structure deeply, collaborate freely..."         │
├─────────────────────────────────────────────────────┤
│         Currently Editing Banner (if active)        │
│   [Story Title]         [Enter Studio Button]       │
├─────────────────────────────────────────────────────┤
│                  Active Projects                    │
│  ┌──────────────┐  ┌──────────────┐                │
│  │  Story Card  │  │  Story Card  │                │
│  │  [Genre]     │  │  [Genre]     │                │
│  │  Title       │  │  Title       │                │
│  │  Logline     │  │  Logline     │                │
│  │  [Date][→]   │  │  [Date][→]   │                │
│  └──────────────┘  └──────────────┘                │
├─────────────────────────────────────────────────────┤
│  ┌────────────────┐  ┌────────────────┐            │
│  │  Terminology   │  │  Agent Info    │            │
│  │  (Link)        │  │  (Display)     │            │
│  └────────────────┘  └────────────────┘            │
└─────────────────────────────────────────────────────┘
\`\`\`

---

## Feature Specifications

### 1. Header Banner

**Purpose**: Brand identity and value proposition

**Elements**:
- Title: "NCP Story Studio" (gradient text: indigo → purple → pink)
- Subtitle: "Structure deeply, collaborate freely. The definitive environment for the Narrative Context Protocol."

**Styling**:
\`\`\`css
/* Title */
text-5xl font-extrabold text-transparent bg-clip-text 
bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400

/* Subtitle */
text-xl text-slate-400 max-w-2xl mx-auto
\`\`\`

---

### 2. Currently Editing Banner

**Purpose**: Persistent context for active story

**Condition**: Only shown when `currentStory` exists in state

**Elements**:
- Label: "Currently Editing" with Sparkles icon
- Story title (h2)
- Story logline (truncated to 1 line)
- "Enter Studio" button → navigates to `/story/:id`

**Styling**:
\`\`\`css
bg-gradient-to-br from-indigo-900/20 to-purple-900/20 
border border-indigo-500/30 rounded-2xl
\`\`\`

**Actions**:
- Click "Enter Studio" → `navigate('/story/' + currentStory.id)`

---

### 3. Active Projects Grid

**Purpose**: Quick access to all available stories

**Data Source**: `storyList` from store

**Card Elements**:
- Icon: FileText in indigo
- Genre badge (top right)
- Title
- Logline (multiline)
- Last modified date with Calendar icon
- "Open" link with arrow

**Card Actions**:
- Click "Open" → `loadStory(story.id)` + navigate to `/story/:id`

**Layout**:
\`\`\`css
grid grid-cols-1 md:grid-cols-2 gap-6
\`\`\`

**Interaction**:
\`\`\`css
/* Hover state */
hover:border-indigo-500/50 transition-all

/* Arrow animation on hover */
group-hover/link:translate-x-1 transition-transform
\`\`\`

---

### 4. Resources Grid

**Purpose**: Secondary navigation to supporting features

**Elements**:

#### Terminology Card (Link)
- Icon: Book (purple)
- Title: "Terminology"
- Description: "Explore Perspectives, Dynamics, and Narrative Functions."
- Link: `/docs`

#### Agent Embodiment Card (Display only)
- Icon: Sparkles (yellow)
- Title: "Agent Embodiment"
- Description mentions Mia 🧠, Miette 🌸, Ava8 🎨
- Visual: Three overlapping avatar circles

**Layout**:
\`\`\`css
grid grid-cols-1 md:grid-cols-2 gap-6
\`\`\`

---

## State Integration

### Read from Store
\`\`\`typescript
const { currentStory, storyList, loadStory } = useStore();
\`\`\`

### Actions
- `loadStory(id)`: Load story into state before navigation

---

## Creative Advancement Scenario

**Desired Outcome**: User wants to quickly resume work on their story.

**Current Reality**: User opens the app after a break.

**Natural Progression**:
1. User sees "Currently Editing" banner with their active story
2. Clicks "Enter Studio"
3. Immediately in Story Studio with previous context

**Resolution**: Zero friction return to creative work.

**Supporting Features**: Persistent current story state, prominent "Enter Studio" button

---

## Accessibility

- All interactive elements are keyboard-accessible
- Link semantics used appropriately
- Icons have labels or are decorative
- Focus states visible

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the functionality adequately?**

This spec provides:
1. Complete layout structure
2. All data bindings to store
3. Styling patterns for each section
4. Interaction behaviors
5. Navigation flows

The home page succeeds when users **feel welcomed and oriented** rather than overwhelmed or lost.

---

## Related Specifications

- [app.spec.md](./app.spec.md) - Application routing context
- [state-management.spec.md](./state-management.spec.md) - Store integration
- [story-studio.spec.md](./story-studio.spec.md) - Where "Enter Studio" navigates
