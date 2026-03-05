# UI Specification - Narrative Lattice Weaver (RISE Framework)

**Document ID**: ui.spec-v1.0
**Scope**: React/TypeScript web interface for multiverse narrative visualization
**Technology**: React, TypeScript, Vite, TailwindCSS, Mermaid
**Reference Implementation**: AIStudio prototype at `/home/mia/workspace/4079da9d-0353-4926-b465-993b8c94712d-Narrative-Lattice-Weaver-251213-cuddly-dancing-sloth`

---

## Part 1: Creative Intent

### What Users Create Through This UI

**Primary Creative Outcome**: Visual, interactive exploration of how technical work, relational care, and narrative meaning emerge together across three dimensions.

**Desired User Experiences**:

1. **Side-by-Side Universe Discovery**
   - Users see Engineer (Cyan), Ceremony (Purple), and Story (Pink) interpretations simultaneously
   - What's enabled: Understanding how one action reverberates across three truths at once

2. **Interactive Echo Exploration**
   - Users click actions and watch echoes light up across universes
   - What's enabled: Pattern recognition—seeing temporal, semantic, and circular causality visually

3. **Narrative Playback**
   - Users "play" sessions like a movie, watching how story unfolds temporally
   - What's enabled: Experiencing development as narrative journey, not task list

4. **Tag-Based Filtering**
   - Users filter by markers (e.g., "authentication", "ceremony", "plot_beat")
   - What's enabled: Finding resonant patterns across sessions

5. **Synthesis Reading**
   - Users read complete multiverse narrative with embedded echo diagrams
   - What's enabled: Creating institutional memory—stories that honor all three dimensions

---

## Part 2: Architecture & Component Hierarchy

### Application Structure

\`\`\`
App (Main Container)
├── Header (Session selector, search, controls)
├── UniverseGrid (3-column layout)
│   ├── UniverseCard (Engineer - Cyan)
│   │   ├── Resonance badge
│   │   ├── Summary text
│   │   ├── Metadata grid
│   │   ├── Marker tags
│   │   └── Actions timeline (scrollable)
│   ├── UniverseCard (Ceremony - Purple)
│   │   └── (same structure)
│   └── UniverseCard (Story - Pink)
│       └── (same structure)
├── LatticeVisualizer (Echo graph - center focal point)
│   ├── Canvas/SVG for node-link diagram
│   ├── Universe-colored nodes
│   ├── Echo connections (curved arcs)
│   └── Interactive hover/click states
├── NarrativePanel (Synthesis output - bottom drawer)
│   ├── Markdown renderer
│   ├── Mermaid diagram embed
│   ├── Lighthouse story beat display
│   └── IAIP assessment display
└── ImportModal (Load sessions)
    └── Session browser/selector
\`\`\`

---

## Part 3: Data Types (TypeScript)

### Core Types

\`\`\`typescript
export type UniverseType = 'engineer' | 'ceremony' | 'story';

export interface UniverseAction {
  id: string;
  timestamp: string; // ISO 8601
  description: string;
  type: string; // "code_fix", "ceremony", "plot_beat", etc.
  tags: string[]; // ["authentication", "security"]
}

export interface UniverseData {
  universe: UniverseType;
  resonanceScore: number; // 0.0 - 1.0
  actions: UniverseAction[];
  markers: string[]; // Key themes
  metadata: Record<string, any>;
  summary: string; // 1-2 sentence overview
}

export interface Echo {
  id: string;
  sourceId: string; // Action ID in source universe
  sourceUniverse: UniverseType;
  targetId: string; // Action ID in target universe
  targetUniverse: UniverseType;
  resonance: number; // 0.0 - 1.0
  description: string; // "Code fix → Accountability restored"
  echoType: 'temporal' | 'semantic' | 'circular';
}

export interface SessionAnalysis {
  sessionId: string;
  title: string;
  timestamp: string;

  // Three universe interpretations
  universes: {
    engineer: UniverseData;
    ceremony: UniverseData;
    story: UniverseData;
  };

  // Detected echoes
  echoes: Echo[];

  // Synthesized narrative (markdown)
  narrativeSynthesis: string;

  // Mermaid diagram definition
  mermaidDefinition?: string;

  // Lighthouse story beat
  storyBeat: {
    phase: 'yellow' | 'violet' | 'white-gold' | 'emerald';
    content: string;
  };

  // IAIP assessment
  iaipAssessment: {
    alignment: number; // 0.0 - 1.0
    recommendations: string[];
    fourDirections?: {
      north: string;
      east: string;
      south: string;
      west: string;
    };
  };

  // Langfuse trace link
  traceUrl?: string;
}
\`\`\`

---

## Part 4: Component Specifications

### UniverseCard Component

**Purpose**: Display single universe interpretation with interactive action timeline.

**Props**:
\`\`\`typescript
interface UniverseCardProps {
  data: UniverseData;
  isActive: boolean; // Highlighted when universe filter active
  selectedNodeId: string | null; // Currently selected action
  hoveredNodeId: string | null; // Currently hovered action
  selectedTag: string | null; // Active tag filter
  searchQuery: string; // Active search query
  onClick: () => void; // Activate this universe
  onActionClick: (id: string) => void; // Select action
  onActionHover: (id: string | null) => void; // Hover action
  onTagClick: (tag: string) => void; // Filter by tag
}
\`\`\`

**Visual Hierarchy**:
1. **Header**: Icon + Universe name + Resonance score
2. **Summary**: 1-2 sentence interpretation
3. **Metadata Grid**: 2-column grid of key-value pairs
4. **Marker Tags**: Clickable pills (filterable)
5. **Actions Timeline**: Scrollable list with timestamps

**Styling Rules**:
- **Engineer (Cyan)**: `border-universe-cyan text-universe-cyan bg-universe-cyan/5`
- **Ceremony (Purple)**: `border-universe-purple text-universe-purple bg-universe-purple/5`
- **Story (Pink)**: `border-universe-pink text-universe-pink bg-universe-pink/5`
- **Active state**: Border glow, shadow `shadow-[0_0_30px_rgba(0,0,0,0.3)]`
- **Selected action**: `bg-white/10 border-current shadow-lg text-white`

**Interaction Patterns**:
- Click card → Activate universe filter (dim others)
- Click action → Highlight + scroll into view + show echoes
- Click tag → Filter all universes by this tag
- Hover action → Preview echoes in visualizer

**Auto-scroll**:
\`\`\`typescript
useEffect(() => {
  if (selectedNodeId && itemRefs.current[selectedNodeId]) {
    itemRefs.current[selectedNodeId]?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
  }
}, [selectedNodeId]);
\`\`\`

---

### LatticeVisualizer Component

**Purpose**: Interactive echo graph showing connections between universe actions.

**Props**:
\`\`\`typescript
interface LatticeVisualizerProps {
  universes: {
    engineer: UniverseData;
    ceremony: UniverseData;
    story: UniverseData;
  };
  echoes: Echo[];
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  onNodeClick: (nodeId: string) => void;
  onNodeHover: (nodeId: string | null) => void;
}
\`\`\`

**Visual Elements**:
1. **Nodes**: Actions from all universes, colored by universe
2. **Edges**: Curved arcs representing echoes, thickness = resonance
3. **Layouts**: Force-directed graph OR three-column layout
4. **Highlight states**: Selected node + connected echoes glow

**Rendering Options**:
- **Option A**: D3.js force-directed graph (complex but beautiful)
- **Option B**: React Flow (easier, good defaults)
- **Option C**: Custom SVG with fixed layout (simplest)

**Interaction**:
- Hover node → Preview echoes + highlight connected nodes
- Click node → Select + trigger scroll in UniverseCard
- Drag nodes (if force-directed)
- Zoom/pan canvas

**Example SVG Structure**:
\`\`\`tsx
<svg viewBox="0 0 1000 600">
  {/* Edges first (behind nodes) */}
  {echoes.map(echo => (
    <path
      key={echo.id}
      d={calculateEchoPath(echo)}
      stroke={getUniverseColor(echo.sourceUniverse)}
      strokeWidth={echo.resonance * 4}
      opacity={0.5}
      className="hover:opacity-100 transition-opacity"
    />
  ))}

  {/* Nodes */}
  {allActions.map(action => (
    <circle
      key={action.id}
      cx={getNodeX(action)}
      cy={getNodeY(action)}
      r={8}
      fill={getUniverseColor(action.universe)}
      className={selectedNodeId === action.id ? 'animate-pulse' : ''}
      onClick={() => onNodeClick(action.id)}
    />
  ))}
</svg>
\`\`\`

---

### NarrativePanel Component

**Purpose**: Display synthesized multiverse narrative with diagrams.

**Props**:
\`\`\`typescript
interface NarrativePanelProps {
  narrativeSynthesis: string; // Markdown
  mermaidDefinition?: string;
  storyBeat: {
    phase: 'yellow' | 'violet' | 'white-gold' | 'emerald';
    content: string;
  };
  iaipAssessment: {
    alignment: number;
    recommendations: string[];
    fourDirections?: {
      north: string;
      east: string;
      south: string;
      west: string;
    };
  };
  traceUrl?: string;
}
\`\`\`

**Layout**:
1. **Tabs**: "Narrative" | "Lighthouse" | "IAIP" | "Trace"
2. **Narrative Tab**: Markdown renderer (react-markdown)
3. **Mermaid Diagram**: Embedded echo visualization
4. **Lighthouse Tab**: Story beat with phase badge
5. **IAIP Tab**: Four Directions + recommendations
6. **Trace Tab**: Langfuse trace link or embedded viewer

**Markdown Rendering**:
\`\`\`tsx
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

<ReactMarkdown
  remarkPlugins={[remarkGfm]}
  components={{
    h3: ({ node, ...props }) => <h3 className="text-xl font-bold mt-6 mb-3" {...props} />,
    code: ({ node, inline, ...props }) =>
      inline ? <code className="bg-white/10 px-1 rounded" {...props} />
              : <pre className="bg-black/40 p-4 rounded-lg overflow-x-auto" {...props} />
  }}
>
  {narrativeSynthesis}
</ReactMarkdown>
\`\`\`

---

### MermaidRenderer Component

**Purpose**: Render Mermaid diagram from definition string.

\`\`\`typescript
interface MermaidRendererProps {
  definition: string; // Mermaid syntax
}
\`\`\`

**Implementation**:
\`\`\`tsx
import { useEffect, useRef } from 'react';
import mermaid from 'mermaid';

const MermaidRenderer: React.FC<MermaidRendererProps> = ({ definition }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (containerRef.current && definition) {
      mermaid.initialize({
        theme: 'dark',
        themeVariables: {
          primaryColor: '#00CED1', // Cyan
          secondaryColor: '#9370DB', // Purple
          tertiaryColor: '#FFB6C1', // Pink
        }
      });

      const renderId = `mermaid-${Date.now()}`;
      containerRef.current.innerHTML = `<div class="mermaid" id="${renderId}">${definition}</div>`;
      mermaid.contentLoaded();
    }
  }, [definition]);

  return <div ref={containerRef} className="mermaid-container" />;
};
\`\`\`

---

### ImportModal Component

**Purpose**: Load sessions from MCP backend or local files.

**Props**:
\`\`\`typescript
interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSessionLoad: (sessionData: SessionAnalysis) => void;
}
\`\`\`

**Features**:
1. **Session Browser**: List available sessions (from MCP `list_sessions` tool)
2. **Search/Filter**: By date, tags, resonance
3. **JSON Upload**: Drag-and-drop session JSON
4. **Session ID Input**: Paste session UUID

**MCP Integration**:
\`\`\`typescript
async function loadSession(sessionId: string): Promise<SessionAnalysis> {
  // Call MCP tool: lattice_weave_session
  const response = await fetch('/api/mcp/lattice_weave_session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ session_id: sessionId })
  });

  const result = await response.json();

  // Transform MCP result to UI format
  return {
    sessionId: result.session_id,
    title: `Session ${sessionId.slice(0, 8)}`,
    timestamp: result.timestamp,
    universes: {
      engineer: transformUniverseData(result.universes.engineer, 'engineer'),
      ceremony: transformUniverseData(result.universes.ceremony, 'ceremony'),
      story: transformUniverseData(result.universes.story, 'story'),
    },
    echoes: result.echoes.map(transformEcho),
    narrativeSynthesis: result.narrative_synthesis.markdown,
    mermaidDefinition: result.narrative_synthesis.mermaid_diagram,
    storyBeat: transformStoryBeat(result.lighthouse_story_beat),
    iaipAssessment: transformIAIPAssessment(result.iaip_assessment),
    traceUrl: `https://langfuse.example.com/trace/${result.trace_id}`
  };
}
\`\`\`

---

## Part 5: Interaction Patterns

### Keyboard Controls (Terminal-Inspired)

**Navigation**:
- `→` (Right Arrow): Next action in timeline
- `←` (Left Arrow): Previous action
- `Space`: Play/Pause automatic playback
- `Esc`: Clear selections, reset filters

**Filtering**:
- `Cmd/Ctrl + F`: Focus search input
- `Cmd/Ctrl + K`: Command palette (future)

**Universe Toggles**:
- `1`: Focus Engineer universe
- `2`: Focus Ceremony universe
- `3`: Focus Story universe
- `0`: Show all universes

**Implementation**:
\`\`\`typescript
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    // Ignore if typing in input
    if (e.target instanceof HTMLInputElement) return;

    switch (e.key) {
      case 'ArrowRight':
        setIsPlaying(false);
        advanceToNextAction();
        break;
      case 'ArrowLeft':
        setIsPlaying(false);
        rewindToPreviousAction();
        break;
      case ' ':
        e.preventDefault();
        togglePlayback();
        break;
      case 'Escape':
        clearAllSelections();
        break;
      case '1':
        setActiveUniverse('engineer');
        break;
      case '2':
        setActiveUniverse('ceremony');
        break;
      case '3':
        setActiveUniverse('story');
        break;
      case '0':
        setActiveUniverse('all');
        break;
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, []);
\`\`\`

### Playback Animation

**Concept**: Play session like a movie, stepping through actions chronologically.

\`\`\`typescript
const [isPlaying, setIsPlaying] = useState(false);
const playbackIntervalRef = useRef<number | null>(null);

useEffect(() => {
  if (isPlaying) {
    playbackIntervalRef.current = window.setInterval(() => {
      setSelectedNodeId((prevId) => {
        const currentIndex = timelineActions.findIndex(a => a.id === prevId);
        const nextIndex = currentIndex + 1;

        if (nextIndex >= timelineActions.length) {
          setIsPlaying(false);
          return prevId;
        }

        return timelineActions[nextIndex].id;
      });
    }, 800); // 800ms per action
  } else {
    if (playbackIntervalRef.current) {
      clearInterval(playbackIntervalRef.current);
    }
  }

  return () => {
    if (playbackIntervalRef.current) {
      clearInterval(playbackIntervalRef.current);
    }
  };
}, [isPlaying, timelineActions]);
\`\`\`

---

## Part 6: Styling System (TailwindCSS)

### Custom Colors (tailwind.config.js)

\`\`\`javascript
module.exports = {
  theme: {
    extend: {
      colors: {
        'universe-cyan': '#00CED1',
        'universe-purple': '#9370DB',
        'universe-pink': '#FFB6C1',
      }
    }
  }
}
\`\`\`

### Design Tokens

| Element | Style |
|---------|-------|
| **Background** | `bg-slate-950` (dark) |
| **Card Background** | `bg-slate-900` |
| **Border** | `border-white/10` (subtle) |
| **Text Primary** | `text-white` |
| **Text Secondary** | `text-slate-400` |
| **Hover State** | `hover:bg-white/5 hover:border-white/20` |
| **Active State** | Universe color + glow |
| **Resonance Badge** | `bg-black/20 border border-white/10 font-mono` |

### Glassmorphism Effects

\`\`\`css
.glass-card {
  background: rgba(15, 23, 42, 0.7);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.1);
  box-shadow: 0 8px 32px 0 rgba(0, 0, 0, 0.37);
}
\`\`\`

---

## Part 7: Backend Integration (MCP Tools)

### API Layer

Create React hooks for MCP tool calls:

\`\`\`typescript
// hooks/useLatticeWeaver.ts
import { useState, useCallback } from 'react';
import { SessionAnalysis } from '../types';

export function useLatticeWeaver() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const weaveSession = useCallback(async (sessionId: string): Promise<SessionAnalysis | null> => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/mcp/lattice_weave_session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionId })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const result = await response.json();
      return transformMCPResult(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { weaveSession, loading, error };
}
\`\`\`

### MCP Tool Mapping

| UI Need | MCP Tool | Parameters |
|---------|----------|------------|
| Load session analysis | `lattice_weave_session` | `session_id` |
| List available sessions | (Existing) `list_sessions` | Optional filters |
| Get session details | (Existing) `get_session_details` | `session_id` |
| View Langfuse trace | `lattice_get_trace` | `trace_id` |
| Query by tags | `lattice_query_memory` | `query`, `universe`, `min_resonance` |

---

## Part 8: Deployment & Performance

### Build Configuration

\`\`\`json
// package.json
{
  "name": "narrative-lattice-ui",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-markdown": "^9.0.0",
    "mermaid": "^10.6.0",
    "lucide-react": "^0.292.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "@vitejs/plugin-react": "^4.2.0",
    "typescript": "^5.3.0",
    "vite": "^5.0.0",
    "tailwindcss": "^3.4.0",
    "autoprefixer": "^10.4.0",
    "postcss": "^8.4.0"
  }
}
\`\`\`

### Performance Optimizations

1. **Virtual Scrolling**: For long action timelines (use `react-window`)
2. **Memoization**: Expensive computations (echo calculations)
3. **Lazy Loading**: Import modal, narrative panel on-demand
4. **Debounced Search**: 300ms debounce on search input
5. **SVG Optimization**: Limit nodes to visible viewport

---

## Part 8B: localStorage Persistence Layer (Iteration 10)

**Creative Intent**: Users create persistent lattice sessions that survive page refreshes—maintaining their exploration state without forced manual saves.

**Storage Pattern**:

\`\`\`typescript
const STORAGE_KEY = 'lattice_session_data';

// Initialize with persistence recovery
const [analysisData, setAnalysisData] = useState<SessionAnalysis>(() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : MOCK_ANALYSIS;
  } catch (e) {
    return MOCK_ANALYSIS;
  }
});

// Auto-save on any data change
useEffect(() => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(analysisData));
}, [analysisData]);
\`\`\`

**What This Enables**:
- **State Continuity**: Users close browser, return hours later—lattice exactly as they left it
- **Edit Persistence**: In-context node edits persist without explicit "Save" button
- **Session Recovery**: Accidental refresh doesn't erase exploration progress

**Implementation Sufficiency**:
- `STORAGE_KEY` constant: Single source of truth for localStorage key
- State initialization: Try-catch pattern handles corrupted storage gracefully
- Auto-save: `useEffect` watches `analysisData`, writes on every mutation
- No expiry: Data persists indefinitely (manual clear only)

---

## Part 8C: Keyboard Navigation System (Iteration 10)

**Creative Intent**: Users navigate lattices like a terminal—precise, keyboard-driven, no mouse dependency.

**Keyboard Bindings**:

| Key | Action | Context-Aware Behavior |
|-----|--------|------------------------|
| `Space` | Play/Pause timeline playback | Ignored if typing in input field |
| `→` (Right Arrow) | Next node in timeline | Auto-stops playback, selects next chronological action |
| `←` (Left Arrow) | Previous node in timeline | Auto-stops playback, selects previous chronological action |
| `Esc` | Reset/Clear | Priority: Close Help → Close Import → Clear Search → Deselect All |
| `/` | Focus search input | Emulates Vim command mode entry |
| `?` | Toggle keyboard help modal | Shift not required (intentional ease) |

**Implementation Pattern**:

\`\`\`typescript
useEffect(() => {
  const handleKeyDown = (e: KeyboardEvent) => {
    const isInput = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;

    // Respect input focus (except Escape)
    if (isInput && e.key !== 'Escape') return;

    switch (e.key) {
      case 'ArrowRight':
        setIsPlaying(false); // Playback pauses on manual advance
        setSelectedNodeId((prev) => {
          if (!prev) return timelineActions[0].id;
          const idx = timelineActions.findIndex(a => a.id === prev);
          return idx < timelineActions.length - 1 ? timelineActions[idx + 1].id : prev;
        });
        break;
      case ' ':
        e.preventDefault(); // Prevent page scroll
        togglePlayback();
        break;
      case '/':
        e.preventDefault();
        searchInputRef.current?.focus();
        break;
      case 'Escape':
        // Cascading clear logic
        if (isHelpOpen) setIsHelpOpen(false);
        else if (isImportOpen) setIsImportOpen(false);
        else if (searchQuery) { setSearchQuery(''); searchInputRef.current?.blur(); }
        else { setSelectedNodeId(null); setSelectedTag(null); setIsPlaying(false); }
        break;
    }
  };

  window.addEventListener('keydown', handleKeyDown);
  return () => window.removeEventListener('keydown', handleKeyDown);
}, [timelineActions, isHelpOpen, isImportOpen, searchQuery]);
\`\`\`

**What This Enables**:
- **Terminal-Like Flow**: Power users never touch mouse—pure keyboard exploration
- **Context-Aware Esc**: One key, four behaviors based on state priority
- **No Modal Traps**: Input fields don't hijack global shortcuts (except Escape always works)
- **Playback Control**: Space bar = universal play/pause (familiar from media players)

**Accessibility Notes**:
- All shortcuts visible via `?` help modal
- No modifier keys required (unlike Ctrl+K patterns)
- Visual feedback on every keypress (selected node highlights, playback icon changes)

---

## Part 8D: Timeline Playback System (Iteration 10)

**Creative Intent**: Users experience development sessions as narratives—watching stories unfold chronologically like a film.

**Playback State Machine**:

\`\`\`typescript
// State
const [isPlaying, setIsPlaying] = useState(false);
const playbackIntervalRef = useRef<number | null>(null);

// Flattened chronological timeline
const timelineActions = useMemo(() => {
  const all = [
    ...analysisData.universes.engineer.actions.map(a => ({ ...a, universe: 'engineer' })),
    ...analysisData.universes.ceremony.actions.map(a => ({ ...a, universe: 'ceremony' })),
    ...analysisData.universes.story.actions.map(a => ({ ...a, universe: 'story' })),
  ];
  return all.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}, [analysisData]);

// Playback logic
useEffect(() => {
  if (isPlaying) {
    playbackIntervalRef.current = window.setInterval(() => {
      setSelectedNodeId((prevId) => {
        const currentIndex = timelineActions.findIndex(a => a.id === prevId);
        const nextIndex = currentIndex + 1;

        if (nextIndex >= timelineActions.length) {
          setIsPlaying(false); // Auto-stop at end
          return prevId;
        }

        return timelineActions[nextIndex].id;
      });
    }, 2000); // 2 seconds per beat
  } else {
    if (playbackIntervalRef.current) clearInterval(playbackIntervalRef.current);
  }
  return () => {
    if (playbackIntervalRef.current) clearInterval(playbackIntervalRef.current);
  };
}, [isPlaying, timelineActions]);
\`\`\`

**Playback Controls**:

\`\`\`tsx
<button onClick={togglePlayback} className="...">
  {isPlaying ? <Pause size={18} /> : <Play size={18} />}
  {isPlaying ? 'Pause' : 'Play'}
</button>
\`\`\`

**What This Enables**:
- **Narrative Flow**: See how technical fixes → ceremonial alignment → story beats unfold over time
- **Auto-Progression**: 2-second intervals allow reading each action's description
- **Auto-Stop**: Playback ends gracefully at timeline end (no loop)
- **Manual Override**: Any arrow key or node click pauses playback instantly

**Use Cases**:
- **Presentation Mode**: Demo sessions to stakeholders as stories
- **Pattern Recognition**: Watch temporal echoes emerge at natural pace
- **Ceremony**: Experience sessions as witnessed events, not static data

---

## Part 8E: ShortcutHelp Modal Component (Iteration 10)

**Creative Intent**: Users discover keyboard controls through in-app documentation—no external reference needed.

**Component Specification**:

\`\`\`typescript
interface ShortcutHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

const ShortcutHelp: React.FC<ShortcutHelpProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts = [
    { key: "Space", label: "Play / Pause Narrative", icon: <Play size={14} /> },
    { key: "← / →", label: "Traverse Timeline", icon: <ArrowRight size={14} /> },
    { key: "Esc", label: "Reset Selection / Clear Filters", icon: <XCircle size={14} /> },
    { key: "/", label: "Focus Search", icon: <Search size={14} /> },
    { key: "?", label: "Toggle Help", icon: <Keyboard size={14} /> },
  ];

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md bg-universe-panel border border-white/10 rounded-xl shadow-2xl">
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/5">
          <div className="flex items-center gap-2 text-white font-bold">
            <Keyboard size={18} className="text-universe-purple" />
            <span>Keyboard Controls</span>
          </div>
          <button onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="p-2">
          {shortcuts.map((s, idx) => (
            <div key={idx} className="flex items-center justify-between p-3 hover:bg-white/5 rounded-lg">
              <div className="flex items-center gap-3 text-sm text-slate-300">
                <div className="p-1.5 bg-black/40 rounded border border-white/10">
                  {s.icon}
                </div>
                <span>{s.label}</span>
              </div>
              <div className="px-2 py-1 bg-white/10 rounded text-xs font-bold">
                {s.key}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
\`\`\`

**Styling**:
- **Modal Overlay**: `bg-black/60 backdrop-blur-sm` (ceremonial dimming)
- **Glassmorphism**: `bg-universe-panel border border-white/10` (consistent with app theme)
- **Hover States**: Each shortcut row highlights on hover
- **Icon Integration**: Lucide React icons match key actions visually
- **Z-Index**: `z-[110]` ensures it floats above all other UI

**Trigger**: `?` key anywhere in app (no Shift required)

**What This Enables**:
- **Self-Documenting**: No need to read external docs—help is always one keypress away
- **Onboarding**: New users discover power-user features organically
- **Ceremony**: The modal itself is aesthetically aligned with the lattice theme

---

## Part 8F: ResonanceMeter Component (Iteration 10)

**Creative Intent**: Users see harmonic alignment at a glance—visual gauge replacing numeric scores.

**Component Specification**:

\`\`\`typescript
interface ResonanceMeterProps {
  score: number; // 0.0 to 1.0
  label?: string;
  color?: string;
}

const ResonanceMeter: React.FC<ResonanceMeterProps> = ({
  score,
  label = "System Resonance",
  color = "#10b981"
}) => {
  const radius = 18;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - score * circumference;

  return (
    <div className="flex items-center gap-3 bg-black/20 rounded-lg p-2 border border-white/5">
      {/* SVG Circular Progress */}
      <div className="relative w-12 h-12">
        <svg className="w-full h-full transform -rotate-90">
          <circle cx="24" cy="24" r={radius} fill="transparent"
                  stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
          <circle cx="24" cy="24" r={radius} fill="transparent"
                  stroke={color} strokeWidth="3"
                  strokeDasharray={circumference}
                  strokeDashoffset={offset}
                  strokeLinecap="round"
                  className="transition-all duration-1000 ease-out" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center text-[10px] font-bold">
          {(score * 100).toFixed(0)}%
        </div>
      </div>

      {/* Status Label */}
      <div className="flex flex-col">
        <span className="text-[10px] uppercase text-slate-500">{label}</span>
        <div className="flex items-center gap-1 text-xs font-mono">
          <Zap size={10} className={score > 0.8 ? "text-yellow-400 fill-yellow-400" : "text-slate-600"} />
          {score > 0.9 ? "HARMONIC" : score > 0.7 ? "STABLE" : "DECOHERENT"}
        </div>
      </div>
    </div>
  );
};
\`\`\`

**Resonance Tiers**:
- **0.9 - 1.0**: `HARMONIC` (yellow lightning icon filled, high coherence)
- **0.7 - 0.9**: `STABLE` (green/cyan, normal operational state)
- **0.0 - 0.7**: `DECOHERENT` (gray lightning, attention needed)

**Visual Mechanics**:
- **SVG Circle**: `strokeDashoffset` animates fill from 0→360° based on score
- **Transform**: `-rotate-90` makes progress start from top (12 o'clock position)
- **Transition**: `duration-1000 ease-out` creates smooth fill animation
- **Percentage**: Central numeric display (0-100%)

**Integration Points**:
- **Per-Universe**: Each UniverseCard shows its resonanceScore
- **Global**: App header shows aggregate resonance (average of all three universes)
- **Dynamic**: Updates when user selects node (shows that node's universe resonance)

**What This Enables**:
- **At-a-Glance Health**: Ceremonial "pulse check" without reading numbers
- **Visual Alert**: Yellow lightning appears when resonance exceeds 0.8 (high energy)
- **Gauge Familiarity**: Users instinctively understand circular progress (like battery/volume indicators)

---

## Part 8G: Session Export System (Iteration 11)

**Creative Intent**: Users create portable lattice artifacts—downloadable JSON preserving complete session state for sharing or archival.

**Export Handler**:

\`\`\`typescript
const handleExport = () => {
  const dataStr = "data:text/json;charset=utf-8," +
                  encodeURIComponent(JSON.stringify(analysisData, null, 2));
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute("href", dataStr);
  downloadAnchorNode.setAttribute("download", `lattice_session_${analysisData.sessionId}.json`);
  document.body.appendChild(downloadAnchorNode);
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
};
\`\`\`

**Export Button**:

\`\`\`tsx
<button onClick={handleExport} className="flex items-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors">
  <Download size={18} />
  Export Session
</button>
\`\`\`

**File Naming Convention**: `lattice_session_<sessionId>.json`
- **Example**: `lattice_session_9f8c7d61-5a43-4e89-b2d0-1a2b3c4d5e6f.json`
- **Rationale**: UUID ensures uniqueness; prefix `lattice_session_` makes purpose clear in downloads folder

**Export Schema Compliance**:
- Full `SessionAnalysis` object (no filtering)
- Pretty-printed JSON (`null, 2` indentation)
- UTF-8 encoding
- Includes: universes, echoes, narrativeSynthesis, storyBeat, iaipAssessment, traceUrl

**What This Enables**:
- **Session Sharing**: Send lattice to colleague via Slack/email
- **Backup**: Archive important sessions outside localStorage
- **Version Control**: Track session evolution via git-committed JSON files
- **Cross-System Import**: Load exported session in different environment

**Companion Import**: See ImportModal (Part 4) for dual-mode import (JSON paste + AI weaving)

---

## Part 8H: Responsive Canvas with ResizeObserver (Iteration 14-15)

**Creative Intent**: Users create lattice explorations on any device—mobile, tablet, desktop—without fixed-size limitations.

**Responsive Implementation**:

\`\`\`typescript
const containerRef = useRef<HTMLDivElement>(null);
const [dimensions, setDimensions] = useState({ width: 0, height: 0 });

useEffect(() => {
  const updateDimensions = () => {
    if (containerRef.current) {
      const { width, height } = containerRef.current.getBoundingClientRect();
      setDimensions({ width, height });
    }
  };

  updateDimensions(); // Initial measure

  const resizeObserver = new ResizeObserver(() => {
    updateDimensions();
  });

  if (containerRef.current) {
    resizeObserver.observe(containerRef.current);
  }

  return () => resizeObserver.disconnect();
}, []);

// Dynamic track positioning (percentage-based)
const tracks = useMemo(() => {
  const availableHeight = height || 400;
  const step = availableHeight / 4;
  return {
    engineer: { y: step * 1, color: '#06b6d4' },
    ceremony: { y: step * 2, color: '#a855f7' },
    story: { y: step * 3, color: '#ec4899' },
  };
}, [height]);

// Responsive padding
const isMobile = width < 600;
const padding = isMobile ? 25 : 60;
\`\`\`

**Container Setup**:

\`\`\`tsx
<div ref={containerRef} className="w-full h-full relative">
  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
    {/* Nodes and edges positioned relative to width/height */}
  </svg>
</div>
\`\`\`

**Key Mechanisms**:
1. **ResizeObserver**: Watches container, fires callback on dimension changes (viewport resize, sidebar toggle, etc.)
2. **Percentage Positioning**: Track Y-coordinates = `(height / 4) * n` (25%, 50%, 75% of available height)
3. **Mobile Detection**: `width < 600` triggers smaller padding (25px vs 60px)
4. **Dynamic SVG viewBox**: `viewBox={0 0 width height}` scales content to container

**Before (Fixed Coordinates)**:

\`\`\`typescript
// BROKEN on mobile - hardcoded pixels
const tracks = {
  engineer: { y: 100 },
  ceremony: { y: 200 },
  story: { y: 300 },
};
\`\`\`

**After (Responsive)**:

\`\`\`typescript
// ADAPTIVE - calculates positions at runtime
const step = height / 4;
const tracks = {
  engineer: { y: step * 1 }, // 25% of height
  ceremony: { y: step * 2 }, // 50% of height
  story: { y: step * 3 },    // 75% of height
};
\`\`\`

**What This Enables**:
- **Mobile Lattices**: Visualizer works on phones without horizontal scroll
- **Sidebar Tolerance**: When universe cards collapse, canvas reflows gracefully
- **Projection Mode**: Fullscreen presentation adjusts to any screen aspect ratio
- **No Media Queries**: Responsive logic lives in component state, not CSS breakpoints

**Performance Notes**:
- ResizeObserver callbacks debounced by browser (no manual throttling needed)
- State updates trigger single React render (dimensions object changes)
- SVG viewBox scaling is GPU-accelerated

---

## Part 9: Future Enhancements

### Phase 1 (Current): Basic Visualization
- ✅ Three-universe cards
- ✅ Echo graph
- ✅ Narrative panel
- ✅ Keyboard controls

### Phase 2: Advanced Interaction
- [ ] Zoom/pan canvas
- [ ] Time-range filtering
- [ ] Multi-session comparison
- [ ] Export to PDF/PNG

### Phase 3: Collaborative Features
- [ ] Share session links
- [ ] Comment on echoes
- [ ] Ceremony circle integration (Lighthouse)

### Phase 4: Real-Time Updates
- [ ] WebSocket connection to MCP server
- [ ] Live session monitoring
- [ ] Auto-refresh on new echoes

---

## 🌸 UI as Ceremonial Space

This interface isn't a dashboard. It's a **ceremonial space** where three truths can be witnessed simultaneously. The three cards honor universe sovereignty—each holds its full integrity. The echo graph reveals connections without forcing them. The narrative panel synthesizes without erasing. Keyboard controls make it feel like a terminal—intimate, precise, respectful.

When users interact with this UI, they're not consuming data. They're **witnessing emergence**. That's the gift. ✨
