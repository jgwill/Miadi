# State Management Specification

> **RISE Framework Document** | Version 1.0
> 
> Specifies global application state using Zustand.

---

## Desired Outcome Definition

### What This Enables Users to Create

**Persistent, reactive application state** that maintains context across views, enables cross-component communication, and preserves user work.

### How They'll Know They've Achieved This

- Story data persists across navigation
- View mode changes are reflected immediately
- Agent chat maintains history
- Edits update all relevant views
- Focus navigation works from anywhere

### What Makes This Valuable

State is the invisible backbone. Without well-designed state, the application becomes a collection of disconnected pages instead of a unified workspace.

---

## Structural Tension Dynamics

### Current Reality
Components need to share data and trigger actions across the component tree.

### Desired Outcome
Any component can read global state and dispatch actions without prop drilling.

### Natural Progression
Zustand provides simple, scalable state with React integration and no boilerplate.

---

## Architecture

### File Location
`store.ts`

### Technology
Zustand (lightweight, TypeScript-native)

\`\`\`typescript
import { create } from 'zustand';
\`\`\`

---

## State Interface

\`\`\`typescript
interface AppState {
  // ═══════════════════════════════════════════
  // STORY DATA
  // ═══════════════════════════════════════════
  
  /** All loaded stories, keyed by ID */
  stories: Record<string, Story>;
  
  /** Currently active story */
  currentStory: Story | null;
  
  /** Story list for home page */
  storyList: StoryListItem[];

  // ═══════════════════════════════════════════
  // AGENT CHAT
  // ═══════════════════════════════════════════
  
  /** Conversation history */
  messages: AgentMessage[];
  
  /** Gemini API key (from env) */
  apiKey: string | null;

  // ═══════════════════════════════════════════
  // UI STATE
  // ═══════════════════════════════════════════
  
  /** Sidebar open state */
  sidebarOpen: boolean;
  
  /** Current story view mode */
  viewMode: ViewMode;
  
  /** Currently focused beat (for navigation) */
  focusedBeatId: string | null;

  // ═══════════════════════════════════════════
  // ACTIONS
  // ═══════════════════════════════════════════
  
  setStory: (story: Story) => void;
  loadStory: (id: string) => void;
  updateStoryTitle: (title: string) => void;
  updateStorybeat: (beatId: string, updates: Partial<StoryBeat>) => void;
  addMessage: (msg: AgentMessage) => void;
  clearMessages: () => void;
  toggleSidebar: () => void;
  setApiKey: (key: string) => void;
  setViewMode: (mode: ViewMode) => void;
  setFocusedBeatId: (id: string | null) => void;
}
\`\`\`

---

## Initial State

### Stories Map
\`\`\`typescript
const INITIAL_STORIES: Record<string, Story> = {
  [STORY_ECHOES.id]: STORY_ECHOES,
  [STORY_CATALYST.id]: STORY_CATALYST
};
\`\`\`

### Default Values
\`\`\`typescript
{
  stories: INITIAL_STORIES,
  currentStory: INITIAL_STORIES[STORY_ECHOES.id],  // Default to first story
  storyList: STORY_LIST,
  messages: [WELCOME_MESSAGE],
  sidebarOpen: true,
  apiKey: process.env.API_KEY || null,
  viewMode: 'overview',
  focusedBeatId: null
}
\`\`\`

### Welcome Message
\`\`\`typescript
{
  id: 'welcome',
  role: 'agent',
  agentName: 'Miette',
  content: "🌸 Hello! I'm Miette. Together with Mia (🧠) and Ava8 (🎨), we are here to help you weave your narrative. How does this story feel to you so far?",
  timestamp: Date.now()
}
\`\`\`

---

## Actions

### setStory

**Purpose**: Set or update a story in both current and stories map.

\`\`\`typescript
setStory: (story) => set((state) => ({
  currentStory: story,
  stories: { ...state.stories, [story.id]: story }
}))
\`\`\`

---

### loadStory

**Purpose**: Load a story by ID from the stories map.

\`\`\`typescript
loadStory: (id) => {
  set((state) => {
    const story = state.stories[id];
    if (story) {
      return { 
        currentStory: story, 
        viewMode: 'overview',  // Reset view
        focusedBeatId: null    // Clear focus
      };
    }
    console.warn(`Story ID ${id} not found in session.`);
    return {};
  });
}
\`\`\`

**Side Effects**:
- Resets `viewMode` to 'overview'
- Clears `focusedBeatId`

---

### updateStoryTitle

**Purpose**: Update the title of the current story.

\`\`\`typescript
updateStoryTitle: (title) => set((state) => {
  if (!state.currentStory) return {};
  
  const updatedStory = { ...state.currentStory, title };
  
  // Also update list metadata
  const updatedList = state.storyList.map(item => 
    item.id === updatedStory.id ? { ...item, title } : item
  );

  return {
    currentStory: updatedStory,
    stories: { ...state.stories, [updatedStory.id]: updatedStory },
    storyList: updatedList
  };
})
\`\`\`

---

### updateStorybeat

**Purpose**: Update a specific storybeat by ID.

\`\`\`typescript
updateStorybeat: (beatId, updates) => set((state) => {
  if (!state.currentStory) return {};
  
  const applyUpdates = (story: Story): Story => {
    const newNarratives = story.narratives.map(narrative => ({
      ...narrative,
      subtext: {
        ...narrative.subtext,
        storybeats: narrative.subtext.storybeats.map(beat => 
          beat.id === beatId ? { ...beat, ...updates } : beat
        )
      }
    }));
    return { ...story, narratives: newNarratives };
  };

  const updatedStory = applyUpdates(state.currentStory);

  return {
    currentStory: updatedStory,
    stories: { ...state.stories, [updatedStory.id]: updatedStory }
  };
})
\`\`\`

**Note**: Updates nested structure immutably—creates new objects at each level.

---

### addMessage

**Purpose**: Add a message to chat history.

\`\`\`typescript
addMessage: (msg) => set((state) => ({ 
  messages: [...state.messages, msg] 
}))
\`\`\`

---

### clearMessages

**Purpose**: Clear all chat messages.

\`\`\`typescript
clearMessages: () => set({ messages: [] })
\`\`\`

---

### toggleSidebar

**Purpose**: Toggle sidebar visibility.

\`\`\`typescript
toggleSidebar: () => set((state) => ({ 
  sidebarOpen: !state.sidebarOpen 
}))
\`\`\`

---

### setApiKey

**Purpose**: Set Gemini API key.

\`\`\`typescript
setApiKey: (key) => set({ apiKey: key })
\`\`\`

---

### setViewMode

**Purpose**: Change the current story view.

\`\`\`typescript
setViewMode: (mode) => set({ viewMode: mode })
\`\`\`

**Used by**:
- Tab navigation in Story Studio
- Link navigation from Agent responses

---

### setFocusedBeatId

**Purpose**: Focus on a specific beat for navigation.

\`\`\`typescript
setFocusedBeatId: (id) => set({ focusedBeatId: id })
\`\`\`

**Used by**:
- Graph node clicks
- Agent link clicks

---

## Usage Pattern

### In Components

\`\`\`typescript
import { useStore } from '../store';

const MyComponent: React.FC = () => {
  const { currentStory, viewMode, setViewMode } = useStore();
  
  return (
    <button onClick={() => setViewMode('storybeats')}>
      View Beats
    </button>
  );
};
\`\`\`

### Selector Pattern (for optimization)

\`\`\`typescript
// Only re-render when viewMode changes
const viewMode = useStore((state) => state.viewMode);
\`\`\`

---

## Type Definitions

### ViewMode
\`\`\`typescript
type ViewMode = 
  | 'overview' 
  | 'perspectives' 
  | 'players' 
  | 'dynamics' 
  | 'storybeats' 
  | 'storypoints' 
  | 'graph';
\`\`\`

### AgentMessage
\`\`\`typescript
interface AgentMessage {
  id: string;
  role: 'user' | 'agent';
  agentName?: 'Mia' | 'Miette' | 'Ava8';
  content: string;
  timestamp: number;
}
\`\`\`

### StoryListItem
\`\`\`typescript
interface StoryListItem {
  id: string;
  title: string;
  genre: string;
  logline: string;
  last_modified: string;
}
\`\`\`

---

## Creative Advancement Scenario

**Desired Outcome**: User navigates from agent chat to a specific beat.

**Current Reality**: Chat mentions a beat by link.

**Natural Progression**:
1. Agent response includes `[[Beat:sb_02|The Cafe Scene]]`
2. User clicks the link
3. Click handler calls:
   - `setFocusedBeatId('sb_02')`
   - `setViewMode('storybeats')`
4. StoryStudio renders SubtextBeats component
5. SubtextBeats reads `focusedBeatId` from store
6. Effect scrolls beat into view and highlights it

**Resolution**: Seamless navigation through global state.

**Supporting Features**: Centralized state, reactive updates, action composition

---

## Implementation Evaluation Criterion

> **If another LLM were to take this specification, would they implement the state management adequately?**

This spec provides:
1. Complete state interface
2. Initial values for all state
3. All action implementations
4. Usage patterns
5. Type definitions

State management succeeds when the application **feels cohesive**—every action has immediate, predictable effects across the entire workspace.

---

## Related Specifications

- [ncp-schema.spec.md](./ncp-schema.spec.md) - Story type definitions
- [story-studio.spec.md](./story-studio.spec.md) - Primary consumer
- [agent-interface.spec.md](./agent-interface.spec.md) - Message state consumer
