/**
 * Live Story Monitor - Type Definitions
 * 
 * TypeScript interfaces for the three-perspective narrative dashboard.
 * Aligns with NCP (Narrative Context Protocol) concepts.
 */

// ============================================================================
// Core Types
// ============================================================================

/**
 * The three perspectives on one event (jgwill/Miadi#676). These uppercase
 * values are the API's enum values and stay as they are.
 */
export type PerspectiveType = 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE';

/** @deprecated use PerspectiveType */
export type UniverseType = PerspectiveType;

export const PERSPECTIVE_TYPES: readonly PerspectiveType[] = ['ENGINEER', 'CEREMONY', 'STORY_ENGINE'];

/**
 * Read any stored or legacy spelling of a perspective: 'ENGINEER', 'engineer',
 * 'engineer-world', 'story_engine' and 'story-engine-world' all resolve.
 */
export function toPerspectiveType(value: unknown): PerspectiveType | undefined {
  if (typeof value !== 'string') return undefined;
  const bare = value.trim().toUpperCase().replace(/[-_\s]WORLD$/, '').replace(/[-\s]/g, '_');
  return (PERSPECTIVE_TYPES as readonly string[]).includes(bare) ? (bare as PerspectiveType) : undefined;
}

/**
 * A single immersive narrative scene displayed in the Narrative Mirror.
 */
export interface StoryScene {
  /** Unique scene identifier (e.g., "eng-1", "cer-2") */
  id: string;
  
  /** Which perspective this scene reads the work from */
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
  
  /** Which perspective this entry relates to */
  activePerspective: PerspectiveType;
  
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
 * Theme configuration per perspective.
 */
export interface PerspectiveTheme {
  color: 'cyan' | 'purple' | 'pink';
  label: string;
}

/** @deprecated use PerspectiveTheme */
export type UniverseTheme = PerspectiveTheme;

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
  perspective?: PerspectiveType;
  /** @deprecated accepted alias of `perspective` */
  universe?: PerspectiveType;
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
// Readers for records written before jgwill/Miadi#676
// ============================================================================

/**
 * Archived scenes and stream entries written before the perspective rename
 * carry `universe` / `activeUniverse`. Readers accept both keys; writers emit
 * `perspectiveType` / `activePerspective` only.
 */
export function normalizeStoryScene(raw: unknown): StoryScene {
  const scene = { ...(raw as Record<string, unknown>) };
  scene.perspectiveType = toPerspectiveType(scene.perspectiveType) ?? toPerspectiveType(scene.universe) ?? 'ENGINEER';
  delete scene.universe;
  return scene as unknown as StoryScene;
}

export function normalizeContextLog(raw: unknown): ContextLog {
  const log = { ...(raw as Record<string, unknown>) };
  log.activePerspective =
    toPerspectiveType(log.activePerspective) ?? toPerspectiveType(log.activeUniverse) ?? 'ENGINEER';
  delete log.activeUniverse;
  return log as unknown as ContextLog;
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
