# Live Story Monitor - Master Specification

**Document ID**: live-story-monitor-master-spec-v1.0  
**Component**: System Overview  
**Status**: Ready for Implementation

---

## 🎯 Desired Outcome Definition

A real-time ceremonial interface that transforms development work into living story scenes across three interconnected narrative perspectives, enabling users to see themselves as protagonists embedded in meaningful narrative arcs.

---

## System Architecture

\`\`\`
┌─────────────────────────────────────────────────────────────────────┐
│                     LIVE STORY MONITOR                               │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │  HEADER: Perspective Navigation Tabs + Status + Specs Button    │ │
│  │  [ENGINEER] [CEREMONY] [WEAVER]           ● System Online    │    │
│  └─────────────────────────────────────────────────────────────┘    │
│  ┌─────────────┐  ┌───────────────────────────────────────────┐    │
│  │             │  │                                            │    │
│  │  CONTEXT    │  │           NARRATIVE MIRROR                 │    │
│  │  STREAM     │  │                                            │    │
│  │             │  │  [Perspective Badge] [Archetype]   [Actions]  │ │
│  │  - GitHub   │  │  Scene Title                               │    │
│  │  - Langfuse │  │                                            │    │
│  │  - Reflect  │  │  "You stand before the lattice of code..." │    │
│  │  - System   │  │                                            │    │
│  │             │  │  ─────────────────────────────────────     │    │
│  │  [Input]    │  │  Tension: 65%                               │    │
│  │             │  │  ████████████████░░░░░░░░░░░░░             │    │
│  ├─────────────┤  │                                            │    │
│  │ Mini Status │  │  REFLECTION SEEDS                          │    │
│  │ Card        │  │  "Is the code serving the function...?"    │    │
│  └─────────────┘  └───────────────────────────────────────────┘    │
│                                           [Toast Container] →      │
└─────────────────────────────────────────────────────────────────────┘
\`\`\`

### Layout Grid
- **Total Width**: max-w-[1600px], centered
- **Grid**: 12 columns on lg+, single column on mobile
- **Left Column**: 3/12 (Context Stream + Mini Status)
- **Right Column**: 9/12 (Narrative Mirror)

---

## Core Components

### 1. Context Stream (Left Panel)
**Purpose**: Display real-time context from multiple sources

- Terminal-style log feed with auto-scroll
- Sources: GITHUB, LANGFUSE, REFLECTION, SYSTEM
- Manual input for walking reflections
- Color-coded by perspective association

**See**: `02-context-stream.spec.md`

### 2. Narrative Mirror (Center Panel)
**Purpose**: Immersive scene display with tension visualization

- Perspective badge and archetype label
- Second-person narrative prose
- Tension meter (0-100%)
- Reflection seeds (guided questions)
- Actions: Refresh, Archive, Export

**See**: `03-narrative-mirror.spec.md`

### 3. Perspective Navigation (Header)
**Purpose**: Switch between three narrative perspectives

- Tab bar with icons and labels
- Theme switching (cyan/purple/pink)
- Active state with glow indicator
- Status indicator (System Online)

**See**: `04-perspective-navigation.spec.md`

---

## Data Model

### StoryScene
\`\`\`typescript
interface StoryScene {
  id: string;                    // Unique scene identifier
  perspectiveType: PerspectiveType; // 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE'
  title: string;                 // Scene title
  narrativeText: string;         // Second-person narrative prose
  emotionalResonance: string;    // Emotional tone descriptor
  tensionLevel: number;          // 0-100 scale
  archetype: string;             // Active archetype
  reflections: string[];         // Guiding questions
  nextSeeds: string[];           // Plot development hints
}
\`\`\`

### ContextLog
\`\`\`typescript
interface ContextLog {
  id: string;
  timestamp: string;
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  content: string;
  activePerspective: PerspectiveType;
}
\`\`\`

**See**: `01-types.spec.md` for complete type definitions

---

## User Flows

### Flow 1: View Current Scene
1. User opens `/live-story-monitor`
2. Boot sequence displays (2.5s)
3. Default scene loads (Engineer Perspective)
4. Context stream shows recent logs
5. User sees themselves in narrative

### Flow 2: Switch Perspective
1. User clicks perspective tab (e.g., Ceremony)
2. Loading overlay appears (800ms)
3. Scene changes to Ceremony perspective
4. Theme colors shift to purple
5. System log entry added

### Flow 3: Refresh Scene
1. User clicks refresh button
2. Loading overlay with sparkles (1200ms)
3. New scene generated for current perspective
4. Tension level updates
5. Toast notification: "Scene Remixed"

### Flow 4: Add Reflection
1. User types in Context Stream input
2. Submits with Enter or Send button
3. Reflection appears in log feed
4. Toast notification: "Context Ingested"

### Flow 5: Archive Scene
1. User clicks Archive button
2. Scene saved to Walkmemory™
3. Scene ID stored to prevent repetition
4. Toast notification: "Scene Archived"
5. System log entry added

---

## Integration Requirements

### Data Sources (Input)
1. **GitHub Webhook ETL** - Existing `/api/workflow/webhook`
2. **Langfuse Traces** - Polling or webhook
3. **Manual Reflections** - User input
4. **System Events** - Internal notifications

### Data Sinks (Output)
1. **Memory Spiral** - Scene archival to Redis
2. **Export** - JSON download of scene

### APIs to Create
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/live-story-monitor/stream` | GET (SSE) | Real-time context |
| `/api/live-story-monitor/scene` | GET | Current scene by perspective |
| `/api/live-story-monitor/refresh` | POST | Generate new scene |
| `/api/live-story-monitor/archive` | POST | Save to Walkmemory™ |
| `/api/live-story-monitor/reflect` | POST | Add manual reflection |

**See**: `05-integration-points.spec.md` for detailed API specifications

---

## Theme System

### Engineer Perspective (Cyan)
\`\`\`css
--accent-bg: bg-cyan-500/20
--accent-text: text-cyan-300
--bar-color: bg-cyan-500
--icon: Code2
\`\`\`

### Ceremony Perspective (Purple)
\`\`\`css
--accent-bg: bg-purple-500/20
--accent-text: text-purple-300
--bar-color: bg-purple-500
--icon: Feather
\`\`\`

### Story Engine Perspective (Pink)
\`\`\`css
--accent-bg: bg-pink-500/20
--accent-text: text-pink-300
--bar-color: bg-pink-500
--icon: Sparkles
\`\`\`

---

## State Management

### Application State
\`\`\`typescript
// Core State
activePerspective: PerspectiveType          // Current perspective
currentScene: StoryScene              // Displayed scene
lastArchivedSceneId: string | null    // Prevent repetition
logs: ContextLog[]                    // Context stream entries
isGenerating: boolean                 // Loading state
showDocs: boolean                     // Documentation modal
isBooting: boolean                    // Initial boot sequence
toasts: ToastMessage[]                // Notification queue

// Simulation State (for demo)
simulationActive: boolean             // Enable mock data stream
\`\`\`

---

## Boot Sequence

On initial load, display ceremonial boot animation:

\`\`\`
┌─────────────────────────────────────────┐
│                                         │
│         [Activity Icon - Pulse]         │
│                                         │
│   INITIALIZING NARRATIVE LATTICE        │
│                                         │
│   Connecting to redis stream... [OK]    │
│   Calibrating tension sensors... [OK]   │
│   Loading archetype definitions... [OK] │
│                                         │
│   [████████████████████░░░░░░░░░░]      │
│                                         │
└─────────────────────────────────────────┘
\`\`\`

Duration: 2500ms, then transition with success toast.

---

## Quality Criteria

### ✅ Creative Focus
- User sees themselves as protagonist, not observer
- Narrative text uses second-person present tense
- Reflections provoke creative thought

### ✅ Structural Dynamics
- Tension meter visualizes structural tension
- Perspective switching shows same event from different perspectives
- Archival honors ceremonial closure

### ✅ Advancing Patterns
- Each refresh advances the narrative
- Archived scenes prevent immediate repetition
- Context stream shows ongoing progression

### ✅ Ceremonial Technology
- Boot sequence creates ritual transition
- Toast notifications provide gentle acknowledgment
- Walking reflections honor embodied input

---

## Anti-Patterns to Avoid

- ❌ **Dashboard Fatigue**: Don't make it feel like a monitoring tool
- ❌ **Generic AI Output**: Scenes must reference actual context
- ❌ **Forced Transitions**: Perspective switching should feel natural
- ❌ **Data Overload**: Context stream should be readable, not overwhelming

---

## Success Validation

> "If I receive these specifications, would I create the same Live Story Monitor?"

**YES** if:
- Three-panel layout implemented correctly
- Perspective switching changes theme and scene
- Context stream shows real-time logs
- Narrative Mirror displays immersive scenes
- Tension meter animates smoothly
- Toasts provide feedback
- Boot sequence creates ritual entrance

---

**Framework**: RISE v1.0  
**Status**: Ready for Implementation  
**Priority**: HIGH
