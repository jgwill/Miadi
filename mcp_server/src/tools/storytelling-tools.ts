import { miadiApi } from '../api-client';

/**
 * Storytelling Tools
 * 
 * MCP tools for AI-assisted story generation with ceremonial flow
 * and Python subprocess integration.
 */

export type StoryStyle = 'narrative' | 'technical' | 'reflective' | 'ceremonial';
export type StoryLength = 'short' | 'medium' | 'long';

export interface StoryOutline {
  topic: string;
  theme: string;
  plotPoints: string[];
  characters?: string[];
  setting?: string;
  ceremonialContext?: string;
}

export interface StoryGenerationRequest {
  topic: string;
  style: StoryStyle;
  length: StoryLength;
  context?: string;
  outline?: StoryOutline;
  sessionId?: string;
}

export interface GeneratedStory {
  title: string;
  content: string;
  style: StoryStyle;
  length: StoryLength;
  wordCount: number;
  timestamp: number;
  sessionId?: string;
  ceremonialPhase?: string;
}

export interface StorytellingSession {
  sessionId: string;
  participant: string;
  agent: string;
  intention: string;
  startTime: number;
  endTime?: number;
  status: 'active' | 'completed' | 'paused';
  stories: GeneratedStory[];
  reflections: string[];
}

export const storytellingTools = {
  /**
   * Begin a ceremonial storytelling session
   */
  beginSession: async (
    participant: string,
    agent: string,
    intention: string,
    tags?: string[]
  ): Promise<{ success: boolean; session: StorytellingSession }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/storytelling?action=begin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participant,
          agent,
          intention,
          tags
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        session: result.session
      };
    } catch (error: any) {
      throw new Error(`Failed to begin storytelling session: ${error.message}`);
    }
  },

  /**
   * Generate story outline
   * Nindokendaan phase (Research/Investigation)
   */
  generateOutline: async (
    topic: string,
    context?: string,
    sessionId?: string
  ): Promise<{ success: boolean; outline: StoryOutline }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/storytelling?action=outline`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          context,
          sessionId
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        outline: result.outline
      };
    } catch (error: any) {
      throw new Error(`Failed to generate outline: ${error.message}`);
    }
  },

  /**
   * Generate complete story
   * Nindoodam phase (Creative Expression)
   */
  generateStory: async (
    request: StoryGenerationRequest
  ): Promise<{ success: boolean; story: GeneratedStory }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/storytelling`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        story: result.story
      };
    } catch (error: any) {
      throw new Error(`Failed to generate story: ${error.message}`);
    }
  },

  /**
   * Close storytelling session with reflection
   * Migwech phase (Ceremonial Closing)
   */
  closeSession: async (
    sessionId: string,
    reflection: string,
    learnings?: string[],
    futureIntentions?: string[]
  ): Promise<{ success: boolean; session: StorytellingSession }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/storytelling?action=close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          reflection,
          learnings,
          futureIntentions
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        session: result.session
      };
    } catch (error: any) {
      throw new Error(`Failed to close storytelling session: ${error.message}`);
    }
  },

  /**
   * Retrieve story context across sessions
   * Enables narrative continuity
   */
  getStoryContext: async (topic: string): Promise<{
    relatedStories: GeneratedStory[];
    contextSummary: string;
    themes: string[];
    narrativeThreads: string[];
  }> => {
    try {
      const response = await fetch(
        `${miadiApi.baseUrl}/api/storytelling?context=${encodeURIComponent(topic)}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        relatedStories: result.stories || [],
        contextSummary: result.summary || '',
        themes: result.themes || [],
        narrativeThreads: result.threads || []
      };
    } catch (error: any) {
      throw new Error(`Failed to get story context: ${error.message}`);
    }
  },

  /**
   * Remix stories with new perspectives
   * Combines multiple story elements into new narrative
   */
  remixStories: async (
    storyIds: string[],
    newPerspective: string,
    style: StoryStyle = 'narrative'
  ): Promise<{ success: boolean; story: GeneratedStory }> => {
    try {
      // First, gather the stories
      const stories: GeneratedStory[] = [];
      
      // Generate remix by combining contexts
      const combinedContext = stories.map(s => s.content).join('\n\n---\n\n');
      
      const response = await fetch(`${miadiApi.baseUrl}/api/storytelling`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: `Remix: ${newPerspective}`,
          style,
          length: 'medium',
          context: combinedContext
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        story: result.story
      };
    } catch (error: any) {
      throw new Error(`Failed to remix stories: ${error.message}`);
    }
  },

  /**
   * Get active storytelling sessions
   */
  getActiveSessions: async (participant?: string): Promise<StorytellingSession[]> => {
    try {
      const queryParams = new URLSearchParams({ status: 'active' });
      if (participant) queryParams.append('participant', participant);

      const response = await fetch(
        `${miadiApi.baseUrl}/api/storytelling/sessions?${queryParams.toString()}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        // If endpoint doesn't exist yet, return empty array
        if (response.status === 404) return [];
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return result.sessions || [];
    } catch (error: any) {
      if (error.message.includes('404')) return [];
      throw new Error(`Failed to get active sessions: ${error.message}`);
    }
  },

  /**
   * Store story in spiral memory with ceremonial context
   */
  storeStoryInSpiral: async (
    story: GeneratedStory,
    topic: string,
    ceremonialPhase: string = 'nindoodam'
  ): Promise<{ success: boolean; key: string }> => {
    try {
      const timestamp = Date.now();
      const key = `Story.${topic}.${timestamp}`;

      const response = await fetch(`${miadiApi.baseUrl}/api/memory/spiral`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          key,
          value: JSON.stringify({
            ...story,
            ceremonialPhase,
            spiralPattern: `Story.${topic}.*`
          }),
          namespace: 'Story'
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        key: result.key || key
      };
    } catch (error: any) {
      throw new Error(`Failed to store story in spiral: ${error.message}`);
    }
  }
};
