# Live Story Monitor - Types Specification

**Document ID**: live-story-monitor-types-spec-v1.0  
**Component**: TypeScript Interfaces  
**Status**: Ready for Implementation

---

## 🎯 Desired Outcome Definition

Define TypeScript interfaces that model narrative data flowing through the Live Story Monitor, enabling type-safe scene rendering and context streaming across three perspectives while aligning with NCP (Narrative Context Protocol) concepts.

---

## Core Types

### PerspectiveType
\`\`\`typescript
/**
 * The three narrative perspectives
 */
export type PerspectiveType = 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE';
\`\`\`

### StoryScene
\`\`\`typescript
/**
 * A single immersive narrative scene displayed in the Narrative Mirror.
 * Maps to NCP's Moment with embedded Storybeats.
 */
export interface StoryScene {
  /** Unique scene identifier (e.g., "eng-1", "cer-2") */
  id: string;
  
  /** Which perspective this scene belongs to */
  perspectiveType: PerspectiveType;
  
  /** Scene title displayed in header */
  title: string;
  
  /** Immersive second-person narrative prose embedding the user */
  narrativeText: string;
  
  /** Emotional tone descriptor (e.g., "Focused, Analytical") */
  emotionalResonance: string;
  
  /** Narrative tension level (0-100 scale) */
  tensionLevel: number;
  
  /** Active archetype (e.g., "The Builder", "The Keeper") */
  archetype: string;
  
  /** Guiding questions from this perspective */
  reflections: string[];
  
  /** Potential plot developments (for future continuity) */
  nextSeeds: string[];
  
  /** Optional: Source context that generated this scene */
  sourceContext?: ContextReference[];
  
  /** Optional: Timestamp of generation */
  generatedAt?: string;
  
  /** Optional: Session ID for tracking */
  sessionId?: string;
}
\`\`\`

### ContextLog
\`\`\`typescript
/**
 * Individual entries in the context ingestion stream.
 */
export interface ContextLog {
  /** Unique log identifier */
  id: string;
  
  /** Human-readable timestamp (e.g., "10:42 AM") */
  timestamp: string;
  
  /** Data source origin */
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  
  /** The log message content */
  content: string;
  
  /** Which perspective context this relates to */
  activePerspective: PerspectiveType;
  
  /** Optional: Raw event data for processing */
  rawEvent?: unknown;
}
\`\`\`

### ToastMessage
\`\`\`typescript
/**
 * Ephemeral notification display.
 */
export interface ToastMessage {
  /** Unique toast identifier (typically timestamp-based) */
  id: string;
  
  /** Toast heading */
  title: string;
  
  /** Toast body text */
  description: string;
  
  /** Determines icon and color styling */
  type: 'success' | 'info' | 'warning' | 'error';
}
\`\`\`

---

## Theme Types

### PerspectiveTheme
\`\`\`typescript
/**
 * Theme configuration per perspective.
 */
export interface PerspectiveTheme {
  /** Color key for dynamic class generation */
  color: 'cyan' | 'purple' | 'pink';
  
  /** Lucide icon component */
  icon: React.ComponentType<{ size?: number; className?: string }>;
  
  /** Human-readable perspective name */
  label: string;
}

/**
 * Full theme style configuration.
 */
export interface ThemeStyles {
  accentBg: string;      // e.g., 'bg-cyan-500/20'
  accentText: string;    // e.g., 'text-cyan-300'
  accentBorder: string;  // e.g., 'border-cyan-500/30'
  barColor: string;      // e.g., 'bg-cyan-500'
  glowColor: string;     // e.g., 'bg-cyan-500/10'
  iconColor: string;     // e.g., 'text-cyan-400'
  buttonHover: string;   // e.g., 'hover:bg-cyan-500/20'
}
\`\`\`

---

## API Types

### Stream Message (SSE)
\`\`\`typescript
/**
 * Server-Sent Event message format.
 */
export interface StreamMessage {
  type: 'log' | 'scene' | 'status';
  payload: ContextLog | StoryScene | SystemStatus;
}
\`\`\`

### Scene Request
\`\`\`typescript
/**
 * Request to generate a new scene.
 */
export interface SceneGenerationRequest {
  perspective?: PerspectiveType;
  /** @deprecated accepted alias of `perspective` */
  universe?: PerspectiveType;
  context?: ContextLog[];
  previousSceneId?: string;
  style?: 'immersive' | 'analytical' | 'ceremonial';
}
\`\`\`

### Scene Response
\`\`\`typescript
/**
 * Response from scene generation API.
 */
export interface SceneGenerationResponse {
  success: boolean;
  scene?: StoryScene;
  error?: string;
}
\`\`\`

### Archive Request
\`\`\`typescript
/**
 * Request to archive a scene to Walkmemory™.
 */
export interface ArchiveRequest {
  scene: StoryScene;
  reflection?: string;
  spiralPattern?: string;
}
\`\`\`

### Archive Response
\`\`\`typescript
/**
 * Response from archive API.
 */
export interface ArchiveResponse {
  success: boolean;
  spiralKey?: string;
  error?: string;
}
\`\`\`

---

## Integration Types

### ContextReference
\`\`\`typescript
/**
 * Reference to source context that influenced a scene.
 */
export interface ContextReference {
  type: 'github' | 'langfuse' | 'reflection' | 'system';
  key: string;
  summary: string;
}
\`\`\`

### SystemStatus
\`\`\`typescript
/**
 * System health and connection status.
 */
export interface SystemStatus {
  online: boolean;
  redisConnected: boolean;
  githubWebhookActive: boolean;
  langfuseConnected: boolean;
  lastEventAt?: string;
}
\`\`\`

---

## Component Props Types

### ContextStreamProps
\`\`\`typescript
export interface ContextStreamProps {
  logs: ContextLog[];
  onAddReflection: (text: string) => void;
  isConnected?: boolean;
}
\`\`\`

### NarrativeMirrorProps
\`\`\`typescript
export interface NarrativeMirrorProps {
  scene: StoryScene;
  isGenerating: boolean;
  onRefresh: () => void;
  onArchive: () => void;
  colorClass: 'cyan' | 'purple' | 'pink';
}
\`\`\`

### PerspectiveTabProps
\`\`\`typescript
export interface PerspectiveTabProps {
  perspective: PerspectiveType;
  isActive: boolean;
  onClick: () => void;
  theme: PerspectiveTheme;
}
\`\`\`

---

## NCP Alignment

The type system aligns with Narrative Context Protocol concepts:

| Live Story Monitor | NCP Concept | Purpose |
|-------------------|-------------|---------|
| `StoryScene` | `Moment` | Organizational narrative unit |
| `narrativeText` | `synopsis` | Storytelling presentation |
| `emotionalResonance` | `tones` | Abstraction layer |
| `tensionLevel` | `dynamics` | Structural tension indicator |
| `archetype` | `player/perspective` | Character viewpoint |
| `reflections` | `storypoints` | Thematic appreciations |
| `ContextLog` | `storybeat` | Temporal progression marker |

---

## Mock Data Shape

### Scene Variations Structure
\`\`\`typescript
export const SCENE_VARIATIONS: Record<PerspectiveType, StoryScene[]> = {
  ENGINEER: [
    {
      id: 'eng-1',
      perspectiveType: 'ENGINEER',
      title: "The Architect's Dilemma",
      archetype: 'The Builder',
      narrativeText: "You stand before the intricate lattice of code...",
      emotionalResonance: "Focused, Analytical",
      tensionLevel: 65,
      reflections: ["Is the code serving the function...?"],
      nextSeeds: ["The fracture heals"]
    }
    // ... more scenes
  ],
  CEREMONY: [ /* ... */ ],
  STORY_ENGINE: [ /* ... */ ]
};
\`\`\`

### Stream Messages Structure
\`\`\`typescript
export const STREAM_MESSAGES = [
  { 
    source: 'GITHUB', 
    content: 'Pull Request #42: "Add emotional resonance field"', 
    perspectiveType: 'ENGINEER' 
  },
  // ... more messages
] as const;
\`\`\`

---

## Validation

> "If another LLM were given these type definitions, could they correctly type all components and data flows?"

**YES** if:
- All scene data conforms to `StoryScene` interface
- All stream entries conform to `ContextLog` interface
- Perspective switching discriminates on `PerspectiveType`
- Toast system uses `ToastMessage`
- API requests/responses match defined types

---

**Framework**: RISE v1.0  
**Status**: Ready for Implementation
