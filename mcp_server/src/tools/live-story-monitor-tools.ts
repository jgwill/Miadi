import { miadiApi } from '../api-client';

/**
 * Live Story Monitor Tools
 * 
 * MCP tools for the three-universe narrative dashboard.
 * Enables real-time context streaming, AI scene generation,
 * and Walkmemory™ archival.
 */

export type UniverseType = 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE';

export interface ContextLog {
  id: string;
  timestamp: string;
  source: 'GITHUB' | 'LANGFUSE' | 'REFLECTION' | 'SYSTEM';
  content: string;
  activeUniverse: UniverseType;
}

export interface StoryScene {
  id: string;
  universe: UniverseType;
  title: string;
  narrativeText: string;
  emotionalResonance: string;
  tensionLevel: number;
  archetype: string;
  reflections: string[];
  nextSeeds: string[];
  generatedAt?: string;
}

export interface SceneGenerationRequest {
  universe: UniverseType;
  context?: ContextLog[];
  previousSceneId?: string;
}

export interface ArchiveRequest {
  scene: StoryScene;
  reflection?: string;
}

export const liveStoryMonitorTools = {
  /**
   * Generate a narrative scene for a specific universe.
   * Uses AI to transform context into immersive second-person narrative.
   */
  generateScene: async (
    universe: UniverseType,
    context: ContextLog[] = [],
    previousSceneId?: string
  ): Promise<{ success: boolean; scene?: StoryScene; error?: string }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/live-story-monitor/scene`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          universe,
          context,
          previousSceneId
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as { success: boolean; scene?: StoryScene; error?: string };
      return result;
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Archive a scene to Walkmemory™ (Memory Spiral).
   * Preserves narrative with ceremonial metadata.
   */
  archiveScene: async (
    scene: StoryScene,
    reflection?: string
  ): Promise<{ success: boolean; spiralKey?: string; archivedAt?: string; error?: string }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/live-story-monitor/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene, reflection })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as { success: boolean; spiralKey?: string; archivedAt?: string; error?: string };
      return result;
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Get recently archived scenes from Walkmemory™.
   * Optionally filter by universe.
   */
  getArchivedScenes: async (
    limit: number = 10,
    universe?: UniverseType
  ): Promise<{ success: boolean; scenes?: any[]; count?: number; error?: string }> => {
    try {
      const params = new URLSearchParams({ limit: limit.toString() });
      if (universe) params.append('universe', universe);

      const response = await fetch(
        `${miadiApi.baseUrl}/api/live-story-monitor/archive?${params.toString()}`,
        { method: 'GET' }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as { success: boolean; scenes?: any[]; count?: number; error?: string };
      return result;
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Polls Redis for GitHub/SMS/Langfuse events.
   */
  getRecentEvents: async (
    pattern: string = 'Workspace.jgwill.*',
    limit: number = 20
  ): Promise<{ success: boolean; events?: string[]; count?: number; error?: string }> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/scan?pattern=${encodeURIComponent(pattern)}&limit=${limit}`,
        {
          method: 'GET',
          headers: { 
            'Authorization': `Bearer ${process.env.EH_TOKEN}`,
            'Content-Type': 'application/json'
          }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as { keys?: string[]; count?: number };
      return {
        success: true,
        events: result.keys || [],
        count: result.count || 0
      };
    } catch (error: any) {
      return { success: false, error: error.message };
    }
  },

  /**
   * Transform a workspace event key into a ContextLog.
   */
  parseEventKey: (key: string): Partial<ContextLog> => {
    // Parse key format: Workspace.{owner}.{repo}:{eventType}.{number}.{timestamp}
    const parts = key.split(':');
    const workspace = parts[0]; // Workspace.jgwill.Miadi
    const eventPart = parts[1] || ''; // issue.110.251203220516
    
    const eventParts = eventPart.split('.');
    const eventType = eventParts[0] || 'event';
    const eventNumber = eventParts[1] || '';
    
    const repoMatch = workspace.match(/Workspace\.([^.]+)\.(.+)/);
    const owner = repoMatch ? repoMatch[1] : 'unknown';
    const repo = repoMatch ? repoMatch[2] : 'unknown';

    // Determine universe based on event type
    let universe: UniverseType = 'ENGINEER';
    if (eventType === 'issue') {
      universe = Math.random() > 0.5 ? 'CEREMONY' : 'ENGINEER';
    } else if (eventType === 'pr') {
      universe = Math.random() > 0.5 ? 'STORY_ENGINE' : 'ENGINEER';
    }

    // Format content
    let content = '';
    if (eventType === 'issue') {
      content = `Issue #${eventNumber} activity on ${repo}`;
    } else if (eventType === 'pr') {
      content = `Pull Request #${eventNumber} update on ${repo}`;
    } else if (eventType === 'push') {
      content = `Push event on ${repo}`;
    } else {
      content = `${eventType} event on ${repo}`;
    }

    return {
      source: 'GITHUB',
      content,
      activeUniverse: universe
    };
  },

  /**
   * Get scene reflections based on universe perspective.
   */
  getReflections: (universe: UniverseType): string[] => {
    const reflections: Record<UniverseType, string[]> = {
      ENGINEER: [
        "Is the code serving the function, or is the function shaping the code?",
        "Where else can friction be transformed into velocity?",
        "What structural pattern wants to emerge here?",
        "How might this architecture evolve in the next cycle?",
        "What dependency graph tells this story best?"
      ],
      CEREMONY: [
        "What is the system trying to tell you through this resistance?",
        "Who are you building this path for?",
        "What intention would honor this moment?",
        "How does this work serve the seven generations?",
        "What needs to be released before moving forward?"
      ],
      STORY_ENGINE: [
        "What story is this bug trying to tell?",
        "What dragon are you avoiding?",
        "How does this moment connect to your larger arc?",
        "What would make this chapter legendary?",
        "Who is the mentor that needs to appear?"
      ]
    };
    return reflections[universe] || reflections.ENGINEER;
  },

  /**
   * Get archetype for a universe.
   */
  getArchetype: (universe: UniverseType): string => {
    const archetypes: Record<UniverseType, string> = {
      ENGINEER: 'The Builder',
      CEREMONY: 'The Keeper',
      STORY_ENGINE: 'The Weaver'
    };
    return archetypes[universe] || 'The Builder';
  }
};
