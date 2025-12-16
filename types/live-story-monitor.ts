/**
 * Live Story Monitor - Type Definitions
 * 
 * TypeScript interfaces for the three-universe narrative dashboard.
 * Aligns with NCP (Narrative Context Protocol) concepts.
 */

// ============================================================================
// Core Types
// ============================================================================

/**
 * The three narrative universes/perspectives
 */
export type UniverseType = 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE';

/**
 * A single immersive narrative scene displayed in the Narrative Mirror.
 */
export interface StoryScene {
  /** Unique scene identifier (e.g., "eng-1", "cer-2") */
  id: string;
  
  /** Which universe this scene belongs to */
  universe: UniverseType;
  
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
  
  /** Guiding questions from this universe's perspective */
  reflections: string[];
  
  /** Potential plot developments (for future continuity) */
  nextSeeds: string[];
  
  /** Optional: Timestamp of generation */
  generatedAt?: string;
  
  /** Optional: Session ID for tracking */
  sessionId?: string;
}

/**
 * GitHub webhook event types received from ETL
 */
export type WebhookEventType = 'push' | 'issue' | 'issue_comment' | 'pull_request' | 'sub_issues' | 'ping' | 'create' | 'delete';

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
  
  /** Which universe context this relates to */
  activeUniverse: UniverseType;
  
  /** Optional: Webhook event type (for GitHub events) */
  eventType?: WebhookEventType;
  
  /** Optional: Repository name (owner/repo) */
  repository?: string;
  
  /** Optional: Related Redis key */
  redisKey?: string;
  
  /** Optional: Additional metadata */
  metadata?: {
    branch?: string;
    commits?: number;
    pusher?: string;
    issueNumber?: number;
    issueTitle?: string;
    action?: string;
    author?: string;
    prNumber?: number;
    parentIssue?: number;
    subIssue?: number;
  };
}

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

// ============================================================================
// Theme Types
// ============================================================================

/**
 * Theme configuration per universe.
 */
export interface UniverseTheme {
  color: 'cyan' | 'purple' | 'pink';
  label: string;
}

/**
 * Full theme style configuration.
 */
export interface ThemeStyles {
  accentBg: string;
  accentText: string;
  accentBorder: string;
  barColor: string;
  glowColor: string;
  iconColor: string;
  buttonHover: string;
}

// ============================================================================
// API Types
// ============================================================================

export interface SceneGenerationRequest {
  universe: UniverseType;
  context?: ContextLog[];
  previousSceneId?: string;
}

export interface SceneGenerationResponse {
  success: boolean;
  scene?: StoryScene;
  error?: string;
}

export interface ArchiveRequest {
  scene: StoryScene;
  reflection?: string;
}

export interface ArchiveResponse {
  success: boolean;
  spiralKey?: string;
  archivedAt?: string;
  error?: string;
}

// ============================================================================
// Component Props Types
// ============================================================================

export interface ContextStreamProps {
  logs: ContextLog[];
  onAddReflection: (text: string) => void;
  isConnected?: boolean;
}

export interface NarrativeMirrorProps {
  scene: StoryScene;
  isGenerating: boolean;
  onRefresh: () => void;
  onArchive: () => void;
  colorClass: 'cyan' | 'purple' | 'pink';
}

// ============================================================================
// Constants
// ============================================================================

export const THEME_STYLES: Record<string, ThemeStyles> = {
  cyan: {
    accentBg: 'bg-cyan-500/20',
    accentText: 'text-cyan-300',
    accentBorder: 'border-cyan-500/30',
    barColor: 'bg-cyan-500',
    glowColor: 'bg-cyan-500/10',
    iconColor: 'text-cyan-400',
    buttonHover: 'hover:bg-cyan-500/20',
  },
  purple: {
    accentBg: 'bg-purple-500/20',
    accentText: 'text-purple-300',
    accentBorder: 'border-purple-500/30',
    barColor: 'bg-purple-500',
    glowColor: 'bg-purple-500/10',
    iconColor: 'text-purple-400',
    buttonHover: 'hover:bg-purple-500/20',
  },
  pink: {
    accentBg: 'bg-pink-500/20',
    accentText: 'text-pink-300',
    accentBorder: 'border-pink-500/30',
    barColor: 'bg-pink-500',
    glowColor: 'bg-pink-500/10',
    iconColor: 'text-pink-400',
    buttonHover: 'hover:bg-pink-500/20',
  }
};
