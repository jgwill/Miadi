import { miadiApi } from '../api-client';

/**
 * Ceremonial Diary Tools
 * 
 * MCP tools for managing ceremonial diary entries with five-phase
 * ceremonial technology and Indigenous protocols.
 * 
 * Phases: Miigwechiwendam (Sacred Space) → Nindokendaan (Research) → 
 *         Ningwaab (Integration) → Nindoodam (Expression) → Migwech (Closing)
 */

export type CeremonialPhase =
  | 'miigwechiwendam'  // Sacred Space / Opening
  | 'nindokendaan'      // Two-Eyed Research / Investigation
  | 'ningwaab'          // Knowledge Integration / Synthesis
  | 'nindoodam'         // Creative Expression / Action
  | 'migwech';          // Ceremonial Closing / Gratitude

export type DiaryEntryType =
  | 'intention'
  | 'observation'
  | 'hypothesis'
  | 'data'
  | 'synthesis'
  | 'action'
  | 'reflection'
  | 'learning';

export interface DiaryEntry {
  id: string;
  timestamp: number;
  participant: string;
  agent?: string;
  phase: CeremonialPhase;
  entryType: DiaryEntryType;
  content: string;
  location?: {
    latitude: number;
    longitude: number;
    accuracy?: number;
  };
  activity?: string;
  weather?: string;
  tags?: string[];
  metadata?: Record<string, any>;
}

export interface DiaryStatistics {
  totalEntries: number;
  dateRange: { oldest: number; newest: number };
  byPhase: Record<CeremonialPhase, number>;
  byType: Record<DiaryEntryType, number>;
  byParticipant: Record<string, number>;
}

export const ceremonialDiaryTools = {
  /**
   * Create a new diary entry
   */
  createDiaryEntry: async (
    entry: Omit<DiaryEntry, 'id' | 'timestamp'>
  ): Promise<{ success: boolean; entry: DiaryEntry }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/ceremonial-diary`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry)
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        entry: result.entry
      };
    } catch (error: any) {
      throw new Error(`Failed to create diary entry: ${error.message}`);
    }
  },

  /**
   * Set intention for a ceremony (Miigwechiwendam phase)
   */
  setIntention: async (
    participant: string,
    intention: string,
    agent?: string,
    tags?: string[]
  ): Promise<{ success: boolean; entry: DiaryEntry }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/ceremonial-diary?action=intention`, {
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
        entry: result.entry
      };
    } catch (error: any) {
      throw new Error(`Failed to set intention: ${error.message}`);
    }
  },

  /**
   * Add reflection (Migwech phase)
   */
  addReflection: async (
    participant: string,
    reflection: string,
    sessionId?: string,
    learnings?: string[],
    gratitude?: string[]
  ): Promise<{ success: boolean; entry: DiaryEntry }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/ceremonial-diary?action=reflection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participant,
          reflection,
          sessionId,
          learnings,
          gratitude
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        entry: result.entry
      };
    } catch (error: any) {
      throw new Error(`Failed to add reflection: ${error.message}`);
    }
  },

  /**
   * Create walking mode entry with location
   */
  createWalkingEntry: async (
    participant: string,
    content: string,
    location?: { latitude: number; longitude: number },
    activity?: string,
    weather?: string
  ): Promise<{ success: boolean; entry: DiaryEntry }> => {
    try {
      const response = await fetch(`${miadiApi.baseUrl}/api/ceremonial-diary?action=walking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          participant,
          content,
          location,
          activity,
          weather
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return {
        success: true,
        entry: result.entry
      };
    } catch (error: any) {
      throw new Error(`Failed to create walking entry: ${error.message}`);
    }
  },

  /**
   * Query diary entries with filters
   */
  queryEntries: async (filters: {
    participant?: string;
    agent?: string;
    phase?: CeremonialPhase;
    entryType?: DiaryEntryType;
    tags?: string[];
    startDate?: number;
    endDate?: number;
    limit?: number;
  }): Promise<DiaryEntry[]> => {
    try {
      const queryParams = new URLSearchParams();
      
      Object.entries(filters).forEach(([key, value]) => {
        if (value !== undefined) {
          if (Array.isArray(value)) {
            queryParams.append(key, value.join(','));
          } else {
            queryParams.append(key, value.toString());
          }
        }
      });

      const response = await fetch(
        `${miadiApi.baseUrl}/api/ceremonial-diary?${queryParams.toString()}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return result.entries || [];
    } catch (error: any) {
      throw new Error(`Failed to query entries: ${error.message}`);
    }
  },

  /**
   * Get diary statistics
   */
  getStatistics: async (participant?: string): Promise<DiaryStatistics> => {
    try {
      const queryParams = new URLSearchParams({ stats: 'true' });
      if (participant) queryParams.append('participant', participant);

      const response = await fetch(
        `${miadiApi.baseUrl}/api/ceremonial-diary?${queryParams.toString()}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return result.statistics || {
        totalEntries: 0,
        dateRange: { oldest: 0, newest: 0 },
        byPhase: {} as Record<CeremonialPhase, number>,
        byType: {} as Record<DiaryEntryType, number>,
        byParticipant: {}
      };
    } catch (error: any) {
      throw new Error(`Failed to get statistics: ${error.message}`);
    }
  },

  /**
   * Find patterns in diary entries
   */
  findPatterns: async (participant?: string): Promise<{
    commonPhases: Array<{ phase: CeremonialPhase; count: number }>;
    commonTypes: Array<{ type: DiaryEntryType; count: number }>;
    commonTags: Array<{ tag: string; count: number }>;
    journeyProgression: Array<{ phase: CeremonialPhase; entries: number }>;
  }> => {
    try {
      const queryParams = new URLSearchParams({ patterns: 'true' });
      if (participant) queryParams.append('participant', participant);

      const response = await fetch(
        `${miadiApi.baseUrl}/api/ceremonial-diary?${queryParams.toString()}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return result.patterns || {
        commonPhases: [],
        commonTypes: [],
        commonTags: [],
        journeyProgression: []
      };
    } catch (error: any) {
      throw new Error(`Failed to find patterns: ${error.message}`);
    }
  },

  /**
   * Export diary as Markdown with YAML frontmatter
   */
  exportMarkdown: async (
    participant?: string,
    startDate?: number,
    endDate?: number
  ): Promise<string> => {
    try {
      const queryParams = new URLSearchParams({ export: 'markdown' });
      if (participant) queryParams.append('participant', participant);
      if (startDate) queryParams.append('startDate', startDate.toString());
      if (endDate) queryParams.append('endDate', endDate.toString());

      const response = await fetch(
        `${miadiApi.baseUrl}/api/ceremonial-diary?${queryParams.toString()}`,
        {
          method: 'GET',
          headers: { 'Content-Type': 'application/json' }
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`);
      }

      const result = await response.json() as any;
      return result.markdown || '';
    } catch (error: any) {
      throw new Error(`Failed to export markdown: ${error.message}`);
    }
  },

  /**
   * Process full ceremony transcript
   * Extract reflections, insights, and create appropriate diary entries
   */
  processCeremonyTranscript: async (
    participant: string,
    transcript: string,
    sessionId?: string
  ): Promise<{
    success: boolean;
    entriesCreated: number;
    entries: DiaryEntry[];
    insights: string[];
  }> => {
    try {
      // This is a simplified version - full implementation would use AI to extract
      // reflections and insights from the transcript
      
      const lines = transcript.split('\n').filter(line => line.trim());
      const entries: DiaryEntry[] = [];
      const insights: string[] = [];

      // Create observation entries for significant content
      for (const line of lines) {
        if (line.length > 50) { // Significant content
          const entry = await ceremonialDiaryTools.createDiaryEntry({
            participant,
            phase: 'nindokendaan',
            entryType: 'observation',
            content: line,
            metadata: { sessionId, source: 'transcript' }
          });
          entries.push(entry.entry);
        }
      }

      return {
        success: true,
        entriesCreated: entries.length,
        entries,
        insights: [] // Would be populated by AI analysis
      };
    } catch (error: any) {
      throw new Error(`Failed to process ceremony transcript: ${error.message}`);
    }
  }
};
