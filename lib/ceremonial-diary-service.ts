/**
 * Ceremonial Diary Service
 * 
 * Manages ceremonial diary entries aligned with the Five-Phase
 * Ceremonial Technology Methodology and IAIP Issue #11 schema.
 * 
 * Core Functions:
 * - Create and store diary entries
 * - Retrieve entries by participant, phase, or date range
 * - Export entries to Markdown format
 * - Support for North Direction practices
 * 
 * @see rispecs/Storytelling_Integration.spec.md
 * @ceremonialAlignment All Five Phases
 */

import { Redis } from '@upstash/redis';

// Initialize Redis client
const redis = Redis.fromEnv();

// ============================================================================
// Type Definitions
// ============================================================================

export type CeremonialPhase =
  | 'miigwechiwendam' // Sacred Space Creation
  | 'nindokendaan'    // Two-Eyed Research Gathering
  | 'ningwaab'        // Knowledge Integration
  | 'nindoodam'       // Creative Expression
  | 'migwech';        // Ceremonial Closing

export type EntryType =
  | 'intention'
  | 'observation'
  | 'hypothesis'
  | 'data'
  | 'synthesis'
  | 'action'
  | 'reflection'
  | 'learning';

export type Participant = 'user' | 'mia' | 'miette' | 'ava' | 'william' | 'seraphine' | 'echo_weaver' | 'system' | string;

export interface DiaryEntry {
  id: string;
  timestamp: string; // ISO 8601 format
  participant: Participant;
  agent?: string; // Which agent facilitated this entry
  phase: CeremonialPhase;
  entryType: EntryType;
  content: string; // Main diary text, supports Markdown
  metadata: {
    location?: {
      lat: number;
      lon: number;
      name?: string;
    };
    activity?: 'walking' | 'sitting' | 'coding' | 'reflecting' | string;
    weather?: string;
    emotionalTone?: string;
    relatedKeys?: string[]; // Related stories, sessions, or other entries
    tags?: string[];
    [key: string]: any;
  };
}

export interface DiaryQuery {
  participant?: Participant;
  phase?: CeremonialPhase;
  entryType?: EntryType;
  dateRange?: {
    start: string;
    end: string;
  };
  tags?: string[];
  limit?: number;
}

export interface DiaryExport {
  entries: DiaryEntry[];
  format: 'markdown' | 'json' | 'yaml';
  includeMetadata: boolean;
}

// ============================================================================
// Ceremonial Phase Descriptions
// ============================================================================

export const PHASE_DESCRIPTIONS: Record<CeremonialPhase, { name: string; description: string }> = {
  miigwechiwendam: {
    name: 'Sacred Space Creation',
    description: 'Establishing intention and ceremonial container. Setting the sacred space for the work ahead.',
  },
  nindokendaan: {
    name: 'Two-Eyed Research Gathering',
    description: 'Comprehensive research using Indigenous-Western balance. Gathering knowledge with both eyes.',
  },
  ningwaab: {
    name: 'Knowledge Integration',
    description: 'Synthesizing research into coherent understanding. Weaving together what has been learned.',
  },
  nindoodam: {
    name: 'Creative Expression',
    description: 'Transforming knowledge into accessible formats. Manifesting understanding into form.',
  },
  migwech: {
    name: 'Ceremonial Closing',
    description: 'Honoring work and capturing learning. Giving thanks and reflecting on the journey.',
  },
};

// ============================================================================
// Diary Entry Creation
// ============================================================================

/**
 * Creates a new diary entry with auto-generated ID and timestamp
 */
export async function createDiaryEntry(
  content: string,
  participant: Participant,
  phase: CeremonialPhase,
  entryType: EntryType,
  metadata: DiaryEntry['metadata'] = {},
  agent?: string
): Promise<DiaryEntry> {
  const timestamp = new Date();
  const id = `${timestamp.getTime()}`;

  const entry: DiaryEntry = {
    id,
    timestamp: timestamp.toISOString(),
    participant,
    agent,
    phase,
    entryType,
    content,
    metadata,
  };

  // Store in Redis with spiral pattern
  const key = `Diary.${participant}.${phase}.${timestamp.getTime()}`;
  await redis.set(key, JSON.stringify(entry));

  // Store last entry reference for quick access
  await redis.set(
    `Diary.${participant}.lastEntry.${timestamp.getTime()}`,
    JSON.stringify(entry)
  );

  // If tags provided, store in tag indices
  if (metadata.tags && metadata.tags.length > 0) {
    for (const tag of metadata.tags) {
      await redis.sadd(`DiaryTag.${tag}`, key);
    }
  }

  return entry;
}

/**
 * Creates an intention entry (beginning of ceremony)
 */
export async function createIntentionEntry(
  intention: string,
  participant: Participant,
  agent?: string,
  metadata: DiaryEntry['metadata'] = {}
): Promise<DiaryEntry> {
  return createDiaryEntry(
    intention,
    participant,
    'miigwechiwendam',
    'intention',
    {
      ...metadata,
      ceremonyStage: 'opening',
    },
    agent
  );
}

/**
 * Creates a reflection entry (closing of ceremony)
 */
export async function createReflectionEntry(
  reflection: string,
  participant: Participant,
  agent?: string,
  metadata: DiaryEntry['metadata'] = {}
): Promise<DiaryEntry> {
  return createDiaryEntry(
    reflection,
    participant,
    'migwech',
    'reflection',
    {
      ...metadata,
      ceremonyStage: 'closing',
    },
    agent
  );
}

/**
 * Creates a walking mode diary entry
 */
export async function createWalkingEntry(
  content: string,
  participant: Participant,
  location: { lat: number; lon: number; name?: string },
  agent: string = 'ava',
  additionalMetadata: DiaryEntry['metadata'] = {}
): Promise<DiaryEntry> {
  return createDiaryEntry(
    content,
    participant,
    'nindoodam', // Walking reflections are creative expression
    'observation',
    {
      ...additionalMetadata,
      location,
      activity: 'walking',
      context: 'mobile',
    },
    agent
  );
}

// ============================================================================
// Diary Entry Retrieval
// ============================================================================

/**
 * Retrieves diary entries matching query criteria
 */
export async function queryDiaryEntries(
  query: DiaryQuery
): Promise<DiaryEntry[]> {
  let pattern = 'Diary.*';

  // Build pattern based on query
  if (query.participant && query.phase) {
    pattern = `Diary.${query.participant}.${query.phase}.*`;
  } else if (query.participant) {
    pattern = `Diary.${query.participant}.*`;
  }

  // Get matching keys
  const keys = await redis.keys(pattern);
  const entries: DiaryEntry[] = [];

  // Retrieve and filter entries
  for (const key of keys) {
    const value = await redis.get(key);
    if (value) {
      const entry: DiaryEntry = typeof value === 'string' ? JSON.parse(value) : value;

      // Apply filters
      if (query.entryType && entry.entryType !== query.entryType) continue;
      if (query.phase && entry.phase !== query.phase) continue;
      
      if (query.dateRange) {
        const entryDate = new Date(entry.timestamp);
        const startDate = new Date(query.dateRange.start);
        const endDate = new Date(query.dateRange.end);
        if (entryDate < startDate || entryDate > endDate) continue;
      }

      if (query.tags && query.tags.length > 0) {
        const entryTags = entry.metadata.tags || [];
        const hasTag = query.tags.some(tag => entryTags.includes(tag));
        if (!hasTag) continue;
      }

      entries.push(entry);
    }
  }

  // Sort by timestamp
  entries.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  // Apply limit
  if (query.limit) {
    return entries.slice(0, query.limit);
  }

  return entries;
}

/**
 * Retrieves the most recent diary entry for a participant
 */
export async function getLastDiaryEntry(
  participant: Participant
): Promise<DiaryEntry | null> {
  const pattern = `Diary.${participant}.lastEntry.*`;
  const keys = await redis.keys(pattern);

  if (keys.length === 0) return null;

  // Get the most recent by timestamp in key
  const sortedKeys = keys.sort((a, b) => {
    const aTime = parseInt(a.split('.').pop() || '0');
    const bTime = parseInt(b.split('.').pop() || '0');
    return bTime - aTime;
  });

  const value = await redis.get(sortedKeys[0]);
  return value ? (typeof value === 'string' ? JSON.parse(value) : value) : null;
}

/**
 * Retrieves diary entries for a specific ceremonial phase
 */
export async function getEntriesByPhase(
  participant: Participant,
  phase: CeremonialPhase
): Promise<DiaryEntry[]> {
  return queryDiaryEntries({ participant, phase });
}

/**
 * Retrieves all entries from a date range
 */
export async function getEntriesByDateRange(
  participant: Participant,
  startDate: string,
  endDate: string
): Promise<DiaryEntry[]> {
  return queryDiaryEntries({
    participant,
    dateRange: { start: startDate, end: endDate },
  });
}

// ============================================================================
// Diary Export Functions
// ============================================================================

/**
 * Converts diary entry to Markdown with YAML frontmatter
 */
export function entryToMarkdown(entry: DiaryEntry): string {
  const phaseInfo = PHASE_DESCRIPTIONS[entry.phase];
  
  // Build YAML frontmatter
  const frontmatter = [
    '---',
    `id: "${entry.id}"`,
    `timestamp: "${entry.timestamp}"`,
    `participant: "${entry.participant}"`,
    entry.agent ? `agent: "${entry.agent}"` : '',
    `phase: "${entry.phase}"`,
    `phaseName: "${phaseInfo.name}"`,
    `entryType: "${entry.entryType}"`,
  ].filter(Boolean);

  // Add metadata
  if (entry.metadata.location) {
    frontmatter.push(`location:`);
    frontmatter.push(`  lat: ${entry.metadata.location.lat}`);
    frontmatter.push(`  lon: ${entry.metadata.location.lon}`);
    if (entry.metadata.location.name) {
      frontmatter.push(`  name: "${entry.metadata.location.name}"`);
    }
  }

  if (entry.metadata.activity) {
    frontmatter.push(`activity: "${entry.metadata.activity}"`);
  }

  if (entry.metadata.weather) {
    frontmatter.push(`weather: "${entry.metadata.weather}"`);
  }

  if (entry.metadata.emotionalTone) {
    frontmatter.push(`emotionalTone: "${entry.metadata.emotionalTone}"`);
  }

  if (entry.metadata.tags && entry.metadata.tags.length > 0) {
    frontmatter.push(`tags:`);
    entry.metadata.tags.forEach((tag: string) => {
      frontmatter.push(`  - ${tag}`);
    });
  }

  if (entry.metadata.relatedKeys && entry.metadata.relatedKeys.length > 0) {
    frontmatter.push(`relatedKeys:`);
    entry.metadata.relatedKeys.forEach((key: string) => {
      frontmatter.push(`  - ${key}`);
    });
  }

  frontmatter.push('---');
  frontmatter.push('');

  // Add content
  const markdown = [
    ...frontmatter,
    `# ${phaseInfo.name} - ${entry.entryType}`,
    '',
    `*${phaseInfo.description}*`,
    '',
    entry.content,
    '',
    '---',
    '',
    `*Participant: ${entry.participant}${entry.agent ? ` | Agent: ${entry.agent}` : ''}*`,
    `*Timestamp: ${new Date(entry.timestamp).toLocaleString()}*`,
  ].join('\n');

  return markdown;
}

/**
 * Exports multiple diary entries to Markdown
 */
export function exportToMarkdown(
  entries: DiaryEntry[],
  includeHeader: boolean = true
): string {
  const parts: string[] = [];

  if (includeHeader) {
    parts.push('# Ceremonial Diary Entries');
    parts.push('');
    parts.push(`Generated: ${new Date().toISOString()}`);
    parts.push(`Total Entries: ${entries.length}`);
    parts.push('');
    parts.push('---');
    parts.push('');
  }

  entries.forEach((entry, index) => {
    if (index > 0) {
      parts.push('');
      parts.push('---');
      parts.push('');
    }
    parts.push(entryToMarkdown(entry));
  });

  return parts.join('\n');
}

/**
 * Exports entries organized by ceremonial phase
 */
export function exportByPhase(
  entries: DiaryEntry[]
): Record<CeremonialPhase, DiaryEntry[]> {
  const byPhase: Record<CeremonialPhase, DiaryEntry[]> = {
    miigwechiwendam: [],
    nindokendaan: [],
    ningwaab: [],
    nindoodam: [],
    migwech: [],
  };

  entries.forEach(entry => {
    byPhase[entry.phase].push(entry);
  });

  return byPhase;
}

/**
 * Creates a ceremonial journey summary from entries
 */
export function createJourneySummary(entries: DiaryEntry[]): string {
  const byPhase = exportByPhase(entries);
  const parts: string[] = [];

  parts.push('# Ceremonial Journey Summary');
  parts.push('');
  parts.push(`Journey Period: ${entries[0]?.timestamp || 'N/A'} to ${entries[entries.length - 1]?.timestamp || 'N/A'}`);
  parts.push('');

  // Process each phase
  Object.entries(PHASE_DESCRIPTIONS).forEach(([phase, info]) => {
    const phaseEntries = byPhase[phase as CeremonialPhase];
    
    parts.push(`## ${info.name}`);
    parts.push(`*${info.description}*`);
    parts.push('');
    parts.push(`Entries: ${phaseEntries.length}`);
    parts.push('');

    if (phaseEntries.length > 0) {
      phaseEntries.forEach(entry => {
        parts.push(`- **${entry.entryType}** (${new Date(entry.timestamp).toLocaleDateString()}): ${entry.content.substring(0, 100)}...`);
      });
      parts.push('');
    }
  });

  return parts.join('\n');
}

// ============================================================================
// Statistics and Insights
// ============================================================================

/**
 * Gets statistics about diary entries
 */
export async function getDiaryStatistics(
  participant: Participant
): Promise<{
  totalEntries: number;
  byPhase: Record<CeremonialPhase, number>;
  byEntryType: Record<EntryType, number>;
  dateRange: { earliest: string; latest: string };
}> {
  const entries = await queryDiaryEntries({ participant });

  const stats = {
    totalEntries: entries.length,
    byPhase: {
      miigwechiwendam: 0,
      nindokendaan: 0,
      ningwaab: 0,
      nindoodam: 0,
      migwech: 0,
    },
    byEntryType: {
      intention: 0,
      observation: 0,
      hypothesis: 0,
      data: 0,
      synthesis: 0,
      action: 0,
      reflection: 0,
      learning: 0,
    },
    dateRange: {
      earliest: entries[0]?.timestamp || new Date().toISOString(),
      latest: entries[entries.length - 1]?.timestamp || new Date().toISOString(),
    },
  };

  entries.forEach(entry => {
    stats.byPhase[entry.phase]++;
    stats.byEntryType[entry.entryType]++;
  });

  return stats;
}

/**
 * Finds patterns in diary entries over time
 */
export async function findDiaryPatterns(
  participant: Participant
): Promise<{
  mostActivePhase: CeremonialPhase;
  mostCommonEntryType: EntryType;
  preferredAgent?: string;
  averageEntriesPerDay: number;
}> {
  const entries = await queryDiaryEntries({ participant });
  const stats = await getDiaryStatistics(participant);

  // Find most active phase
  const mostActivePhase = Object.entries(stats.byPhase).reduce((a, b) =>
    b[1] > a[1] ? b : a
  )[0] as CeremonialPhase;

  // Find most common entry type
  const mostCommonEntryType = Object.entries(stats.byEntryType).reduce((a, b) =>
    b[1] > a[1] ? b : a
  )[0] as EntryType;

  // Find preferred agent
  const agentCounts: Record<string, number> = {};
  entries.forEach(entry => {
    if (entry.agent) {
      agentCounts[entry.agent] = (agentCounts[entry.agent] || 0) + 1;
    }
  });
  const preferredAgent = Object.entries(agentCounts).reduce((a, b) =>
    b[1] > a[1] ? b : a, ['', 0]
  )[0] || undefined;

  // Calculate average entries per day
  const daysDiff = entries.length > 0
    ? (new Date(stats.dateRange.latest).getTime() - new Date(stats.dateRange.earliest).getTime()) / (1000 * 60 * 60 * 24)
    : 1;
  const averageEntriesPerDay = entries.length / Math.max(daysDiff, 1);

  return {
    mostActivePhase,
    mostCommonEntryType,
    preferredAgent,
    averageEntriesPerDay,
  };
}
