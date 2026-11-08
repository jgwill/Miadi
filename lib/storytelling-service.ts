/**
 * Storytelling Service - Bridge to Python storytelling package
 * 
 * This service provides TypeScript/Next.js integration with the Python storytelling
 * package, enabling narrative generation with ceremonial alignment.
 * 
 * Core Functions:
 * - Story generation from prompts
 * - Outline creation for narrative structure
 * - Research/RAG integration with Two-Eyed Seeing
 * - Story synthesis and weaving
 * - Ceremonial diary export
 * 
 * @see rispecs/storytelling/Storytelling_Integration.spec.md
 * @ceremonialAlignment North Direction (Siihasin - Assurance & Reflection)
 */

import { spawn } from 'child_process';
import { Redis } from '@upstash/redis';

// Initialize Redis client for memory operations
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

export type StorytellingActivity =
  | 'outline'
  | 'research'
  | 'synthesis'
  | 'generation'
  | 'reflection';

export interface StoryPrompt {
  topic: string;
  intention?: string;
  context?: string;
  style?: 'narrative' | 'technical' | 'reflective' | 'ceremonial';
  length?: 'short' | 'medium' | 'long';
}

export interface StorySession {
  sessionId: string;
  participant: string;
  agent: string;
  phase: CeremonialPhase;
  activity: StorytellingActivity;
  startTime: string;
  status: 'initiated' | 'in-progress' | 'completed' | 'error';
}

export interface StoryResult {
  sessionId: string;
  story: string;
  metadata: {
    wordCount: number;
    ceremonialPhase: CeremonialPhase;
    generationMethod: string;
    timestamp: string;
  };
  relatedKeys?: string[];
}

export interface CeremonialDiaryEntry {
  id: string;
  timestamp: string;
  participant: string;
  agent: string;
  phase: CeremonialPhase;
  entryType: 'intention' | 'observation' | 'hypothesis' | 'data' | 'synthesis' | 'action' | 'reflection' | 'learning';
  content: string;
  metadata: Record<string, any>;
}

// ============================================================================
// Ceremonial Phase Mapping
// ============================================================================

/**
 * Maps storytelling activities to appropriate ceremonial phases
 * Following the Five-Phase Ceremonial Technology Methodology
 */
export function mapActivityToPhase(activity: StorytellingActivity): CeremonialPhase {
  const mapping: Record<StorytellingActivity, CeremonialPhase> = {
    outline: 'miigwechiwendam',      // Outline creation → Sacred Space
    research: 'nindokendaan',         // Research/RAG → Two-Eyed Research
    synthesis: 'ningwaab',            // Story synthesis → Knowledge Integration
    generation: 'nindoodam',          // Generation → Creative Expression
    reflection: 'migwech',            // Reflection → Ceremonial Closing
  };

  return mapping[activity];
}

// ============================================================================
// Memory Spiral Operations
// ============================================================================

/**
 * Stores story in Redis spiral pattern
 * Pattern: Story.{topic}.{timestamp}
 */
export async function storeStoryInSpiral(
  topic: string,
  story: string,
  metadata: Record<string, any>
): Promise<string> {
  const timestamp = Date.now();
  const key = `Story.${topic}.${timestamp}`;

  const value = {
    content: story,
    metadata: {
      ...metadata,
      timestamp: new Date().toISOString(),
    },
  };

  await redis.set(key, JSON.stringify(value));

  // Also store as lastStory for quick access
  await redis.set(`Story.lastStory.${timestamp}`, JSON.stringify(value));

  return key;
}

/**
 * Retrieves stories matching pattern from memory spiral
 * Supports wildcard pattern matching
 */
export async function retrieveStoriesFromSpiral(
  pattern: string
): Promise<Array<{ key: string; story: any }>> {
  const keys = await redis.keys(pattern);
  const stories: Array<{ key: string; story: any }> = [];

  for (const key of keys) {
    const value = await redis.get(key);
    if (value) {
      stories.push({
        key,
        story: typeof value === 'string' ? JSON.parse(value) : value,
      });
    }
  }

  return stories;
}

/**
 * Stores ceremonial diary entry
 * Pattern: Diary.{participant}.{phase}.{timestamp}
 */
export async function storeDiaryEntry(
  entry: CeremonialDiaryEntry
): Promise<string> {
  const timestamp = Date.now();
  const key = `Diary.${entry.participant}.${entry.phase}.${timestamp}`;

  await redis.set(key, JSON.stringify(entry));

  // Store last entry reference
  await redis.set(
    `Diary.${entry.participant}.lastEntry.${timestamp}`,
    JSON.stringify(entry)
  );

  return key;
}

// ============================================================================
// Python Storytelling Bridge
// ============================================================================

/**
 * Executes Python storytelling CLI with given arguments
 * Uses subprocess for clean Python environment isolation
 */
async function executePythonStorytelling(
  args: string[],
  input?: string
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    // Assuming Python storytelling package is installed
    // Adjust path as needed based on deployment
    const pythonProcess = spawn('python', ['-m', 'storytelling', ...args]);

    let stdout = '';
    let stderr = '';

    pythonProcess.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    pythonProcess.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    pythonProcess.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(new Error(`Python process exited with code ${code}: ${stderr}`));
      }
    });

    if (input) {
      pythonProcess.stdin.write(input);
      pythonProcess.stdin.end();
    }
  });
}

// ============================================================================
// Story Generation Functions
// ============================================================================

/**
 * Generates story outline from prompt
 * Phase: Miigwechiwendam (Sacred Space)
 */
export async function generateOutline(
  prompt: StoryPrompt,
  participant: string = 'user',
  agent: string = 'ava'
): Promise<StoryResult> {
  const sessionId = `session-${Date.now()}`;
  const phase = mapActivityToPhase('outline');

  // Create session in memory
  const session: StorySession = {
    sessionId,
    participant,
    agent,
    phase,
    activity: 'outline',
    startTime: new Date().toISOString(),
    status: 'in-progress',
  };

  await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));

  try {
    // Execute Python storytelling for outline generation
    const { stdout } = await executePythonStorytelling([
      'outline',
      '--topic',
      prompt.topic,
      '--style',
      prompt.style || 'narrative',
    ]);

    const outline = stdout.trim();

    // Store in memory spiral
    const storyKey = await storeStoryInSpiral(prompt.topic, outline, {
      participant,
      agent,
      phase,
      activity: 'outline',
      sessionId,
      prompt,
    });

    // Update session status
    session.status = 'completed';
    await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));

    return {
      sessionId,
      story: outline,
      metadata: {
        wordCount: outline.split(/\s+/).length,
        ceremonialPhase: phase,
        generationMethod: 'outline',
        timestamp: new Date().toISOString(),
      },
      relatedKeys: [storyKey],
    };
  } catch (error) {
    session.status = 'error';
    await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));
    throw error;
  }
}

/**
 * Generates full story from prompt using all phases
 * Cycles through: outline → research → synthesis → generation → reflection
 */
export async function generateFullStory(
  prompt: StoryPrompt,
  participant: string = 'user',
  agent: string = 'ava'
): Promise<StoryResult> {
  const sessionId = `session-${Date.now()}`;

  // Phase 1: Outline (Miigwechiwendam)
  const outline = await generateOutline(prompt, participant, agent);

  // Phase 2: Research (Nindokendaan) - placeholder for RAG integration
  // TODO: Integrate with enhanced_rag.py for Two-Eyed research

  // Phase 3: Synthesis (Ningwaab)
  const phase = mapActivityToPhase('synthesis');
  const session: StorySession = {
    sessionId,
    participant,
    agent,
    phase,
    activity: 'synthesis',
    startTime: new Date().toISOString(),
    status: 'in-progress',
  };

  await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));

  // Phase 4: Generation (Nindoodam)
  try {
    const { stdout } = await executePythonStorytelling([
      'generate',
      '--topic',
      prompt.topic,
      '--outline',
      outline.story,
      '--style',
      prompt.style || 'narrative',
      '--length',
      prompt.length || 'medium',
    ]);

    const story = stdout.trim();

    // Store in memory spiral
    const storyKey = await storeStoryInSpiral(prompt.topic, story, {
      participant,
      agent,
      phase: 'nindoodam',
      activity: 'generation',
      sessionId,
      prompt,
      outline: outline.story,
    });

    // Phase 5: Create reflection diary entry (Migwech)
    const diaryEntry: CeremonialDiaryEntry = {
      id: `${Date.now()}`,
      timestamp: new Date().toISOString(),
      participant,
      agent,
      phase: 'migwech',
      entryType: 'reflection',
      content: `Story created: "${prompt.topic}"\n\nReflection: This story emerged from the ceremonial process, honoring both technical precision and narrative beauty.`,
      metadata: {
        storyKey,
        wordCount: story.split(/\s+/).length,
        sessionId,
      },
    };

    await storeDiaryEntry(diaryEntry);

    // Update session status
    session.status = 'completed';
    await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));

    return {
      sessionId,
      story,
      metadata: {
        wordCount: story.split(/\s+/).length,
        ceremonialPhase: 'nindoodam',
        generationMethod: 'full-ceremony',
        timestamp: new Date().toISOString(),
      },
      relatedKeys: [storyKey],
    };
  } catch (error) {
    session.status = 'error';
    await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));
    throw error;
  }
}

// ============================================================================
// Session Management
// ============================================================================

/**
 * Begins a ceremonial storytelling session
 * Sets intention and creates sacred space
 */
export async function beginCeremonialSession(
  intention: string,
  participant: string = 'user',
  agent: string = 'ava'
): Promise<{ sessionId: string; session: StorySession }> {
  const sessionId = `session-${Date.now()}`;

  const session: StorySession = {
    sessionId,
    participant,
    agent,
    phase: 'miigwechiwendam',
    activity: 'outline',
    startTime: new Date().toISOString(),
    status: 'initiated',
  };

  // Store session
  await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));

  // Store intention as diary entry
  const intentionEntry: CeremonialDiaryEntry = {
    id: `${Date.now()}`,
    timestamp: new Date().toISOString(),
    participant,
    agent,
    phase: 'miigwechiwendam',
    entryType: 'intention',
    content: intention,
    metadata: {
      sessionId,
    },
  };

  await storeDiaryEntry(intentionEntry);

  return { sessionId, session };
}

/**
 * Closes ceremonial session with reflection
 */
export async function closeCeremonialSession(
  sessionId: string,
  reflection: string
): Promise<void> {
  const sessionData = await redis.get(`Session.${sessionId}.context`);
  if (!sessionData) {
    throw new Error(`Session ${sessionId} not found`);
  }

  const session: StorySession =
    typeof sessionData === 'string' ? JSON.parse(sessionData) : sessionData;

  // Create closing reflection entry
  const closingEntry: CeremonialDiaryEntry = {
    id: `${Date.now()}`,
    timestamp: new Date().toISOString(),
    participant: session.participant,
    agent: session.agent,
    phase: 'migwech',
    entryType: 'reflection',
    content: reflection,
    metadata: {
      sessionId,
      duration: Date.now() - new Date(session.startTime).getTime(),
    },
  };

  await storeDiaryEntry(closingEntry);

  // Update session status
  session.status = 'completed';
  session.phase = 'migwech';
  await redis.set(`Session.${sessionId}.context`, JSON.stringify(session));
}

// ============================================================================
// Context Retrieval (Memory Continuity)
// ============================================================================

/**
 * Retrieves story context for continuity across sessions
 * Enables "friendship across discontinuity"
 */
export async function retrieveStoryContext(
  topic: string,
  participant?: string
): Promise<Array<{ key: string; story: any }>> {
  // Build pattern for story search
  let pattern = `Story.${topic}.*`;

  const stories = await retrieveStoriesFromSpiral(pattern);

  // If participant specified, filter by participant in metadata
  if (participant) {
    return stories.filter((s) => s.story.metadata?.participant === participant);
  }

  return stories;
}

/**
 * Retrieves diary entries for reflection and continuity
 */
export async function retrieveDiaryEntries(
  participant: string,
  phase?: CeremonialPhase
): Promise<CeremonialDiaryEntry[]> {
  const pattern = phase
    ? `Diary.${participant}.${phase}.*`
    : `Diary.${participant}.*`;

  const keys = await redis.keys(pattern);
  const entries: CeremonialDiaryEntry[] = [];

  for (const key of keys) {
    const value = await redis.get(key);
    if (value) {
      const entry =
        typeof value === 'string' ? JSON.parse(value) : value;
      entries.push(entry);
    }
  }

  // Sort by timestamp
  entries.sort(
    (a, b) =>
      new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  return entries;
}

/**
 * Indigenous Wisdom Integration
 * Applies Two-Eyed Seeing methodology to story generation
 */
export interface TwoEyedPerspective {
  indigenous: string; // Indigenous circular understanding
  western: string;    // Western technical precision
  integrated: string; // Synthesized wisdom
}

export function createTwoEyedContext(
  topic: string
): TwoEyedPerspective {
  // This is a template - real implementation would leverage
  // knowledge bases and cultural protocols
  return {
    indigenous: `From a circular, relational perspective on ${topic}`,
    western: `From a technical, analytical perspective on ${topic}`,
    integrated: `Honoring both ways of knowing about ${topic}`,
  };
}
