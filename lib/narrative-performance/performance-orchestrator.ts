import { Redis } from "@upstash/redis"
import { AVENSection, type PerformanceMode } from "@/app/api/narrative-performance/route"
import { TextProcessor, type NarrativeStructure } from "./text-processor"
import { triggerWorkflow } from "@/lib/workflow-client"

// Initialize Redis client with error handling
let redis: Redis
try {
  redis = new Redis({
    url: process.env.KV_REST_API_URL || "",
    token: process.env.KV_REST_API_TOKEN || "",
  })
} catch (error) {
  console.error("Failed to initialize Redis client:", error)
  // Create a dummy Redis client for fallback
  redis = {
    get: async () => null,
    set: async () => null,
  } as unknown as Redis
}

// Interface for performance session
interface PerformanceSession {
  sessionId: string
  narrativeKey: string
  mode: PerformanceMode
  currentSection: AVENSection
  currentSegmentId: string | null
  progress: number
  customSettings: {
    voiceIntensity: number
    musicalPresence: number
    breathingCadence: number
    agentClarity?: number
    personaAdaptation?: number
    cueEmphasis?: number
    contextualGuidance?: number
  }
  personaContext?: string
  agentEnhancements?: {
    clarityMode: boolean
    personaAdaptive: boolean
    version: string
  }
  narrativeStructure?: NarrativeStructure
  audioUrl?: string
  status: "initializing" | "ready" | "playing" | "paused" | "completed" | "error"
  error?: string
  createdAt: string
  updatedAt: string
}

/**
 * Orchestrates the narrative performance process
 */
export class PerformanceOrchestrator {
  private textProcessor: TextProcessor

  constructor() {
    this.textProcessor = new TextProcessor()
  }

  /**
   * Initializes a new performance session
   */
  public async initializePerformance(sessionId: string): Promise<PerformanceSession | null> {
    try {
      // Validate environment variables
      if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
        throw new Error(
          "Redis configuration is missing. Please check KV_REST_API_URL and KV_REST_API_TOKEN environment variables.",
        )
      }

      // Retrieve session from Redis
      let session: PerformanceSession | null = null
      try {
        session = (await redis.get(`performance:session:${sessionId}`)) as PerformanceSession | null
      } catch (redisError) {
        console.error(`Redis error retrieving session ${sessionId}:`, redisError)
        throw new Error(`Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`)
      }

      if (!session) {
        console.error(`Session ${sessionId} not found`)
        return null
      }

      // Retrieve narrative content
      let narrativeContent: string | null = null
      try {
        narrativeContent = (await redis.get(session.narrativeKey)) as string | null
      } catch (redisError) {
        console.error(`Redis error retrieving narrative content for key ${session.narrativeKey}:`, redisError)
        throw new Error(`Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`)
      }

      if (!narrativeContent) {
        console.error(`Narrative content for key ${session.narrativeKey} not found`)

        // Update session with error
        const updatedSession: PerformanceSession = {
          ...session,
          status: "error",
          error: `Narrative content not found: ${session.narrativeKey}`,
          updatedAt: new Date().toISOString(),
        }

        try {
          await redis.set(`performance:session:${sessionId}`, updatedSession)
        } catch (redisError) {
          console.error(`Redis error updating session ${sessionId}:`, redisError)
        }

        return updatedSession
      }

      // Analyze narrative structure with enhanced agent clarity
      const personaContext = session.personaContext
      const narrativeStructure = this.textProcessor.analyzeNarrativeStructure(narrativeContent, personaContext)

      // Update session with structure and status
      const updatedSession: PerformanceSession = {
        ...session,
        narrativeStructure,
        status: "ready",
        currentSegmentId: this.getFirstSegmentId(narrativeStructure),
        updatedAt: new Date().toISOString(),
      }

      try {
        await redis.set(`performance:session:${sessionId}`, updatedSession)
      } catch (redisError) {
        console.error(`Redis error updating session ${sessionId}:`, redisError)
        throw new Error(`Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`)
      }

      // Trigger audio generation workflow
      await this.triggerAudioGeneration(updatedSession)

      return updatedSession
    } catch (error) {
      console.error(`Error initializing performance for session ${sessionId}:`, error)

      // Update session with error
      try {
        const session = (await redis.get(`performance:session:${sessionId}`)) as PerformanceSession | null

        if (session) {
          const updatedSession: PerformanceSession = {
            ...session,
            status: "error",
            error: `Initialization error: ${error instanceof Error ? error.message : "Unknown error"}`,
            updatedAt: new Date().toISOString(),
          }

          await redis.set(`performance:session:${sessionId}`, updatedSession)
          return updatedSession
        }
      } catch (redisError) {
        console.error(`Redis error updating error state for session ${sessionId}:`, redisError)
      }

      return null
    }
  }

  /**
   * Applies a performance mode to a session
   */
  public async applyPerformanceMode(sessionId: string, mode: PerformanceMode): Promise<PerformanceSession | null> {
    try {
      // Retrieve session from Redis
      const session = (await redis.get(`performance:session:${sessionId}`)) as PerformanceSession | null

      if (!session) {
        console.error(`Session ${sessionId} not found`)
        return null
      }

      // Update session with new mode
      const updatedSession: PerformanceSession = {
        ...session,
        mode,
        updatedAt: new Date().toISOString(),
      }

      await redis.set(`performance:session:${sessionId}`, updatedSession)

      // Trigger audio regeneration if needed
      if (session.status === "ready" || session.status === "playing" || session.status === "paused") {
        await this.triggerAudioGeneration(updatedSession)
      }

      return updatedSession
    } catch (error) {
      console.error(`Error applying performance mode for session ${sessionId}:`, error)
      return null
    }
  }

  /**
   * Transitions to a specific section in the narrative
   */
  public async transitionToSection(sessionId: string, section: AVENSection): Promise<PerformanceSession | null> {
    try {
      // Retrieve session from Redis
      const session = (await redis.get(`performance:session:${sessionId}`)) as PerformanceSession | null

      if (!session || !session.narrativeStructure) {
        console.error(`Session ${sessionId} not found or not initialized`)
        return null
      }

      // Find first segment in the requested section
      const firstSegmentId = this.getFirstSegmentIdInSection(session.narrativeStructure, section)

      if (!firstSegmentId) {
        console.error(`No segments found in section ${section} for session ${sessionId}`)

        // Instead of returning null, let's update the session with an error
        const updatedSession: PerformanceSession = {
          ...session,
          status: "error",
          error: `No segments found in section ${section}`,
          updatedAt: new Date().toISOString(),
        }

        await redis.set(`performance:session:${sessionId}`, updatedSession)
        return updatedSession
      }

      // Update session
      const updatedSession: PerformanceSession = {
        ...session,
        currentSection: section,
        currentSegmentId: firstSegmentId,
        // Calculate progress based on section
        progress: this.calculateProgressForSection(session.narrativeStructure, section),
        updatedAt: new Date().toISOString(),
      }

      await redis.set(`performance:session:${sessionId}`, updatedSession)

      return updatedSession
    } catch (error) {
      console.error(`Error transitioning to section for session ${sessionId}:`, error)
      return null
    }
  }

  /**
   * Highlights a specific glyphic moment in the narrative
   */
  public async highlightGlyphicMoment(sessionId: string, segmentId: string): Promise<PerformanceSession | null> {
    try {
      // Retrieve session from Redis
      const session = (await redis.get(`performance:session:${sessionId}`)) as PerformanceSession | null

      if (!session || !session.narrativeStructure) {
        console.error(`Session ${sessionId} not found or not initialized`)
        return null
      }

      // Find the glyphic moment
      const glyphicMoment = session.narrativeStructure.glyphicMoments.find((segment) => segment.id === segmentId)

      if (!glyphicMoment) {
        console.error(`Glyphic moment ${segmentId} not found`)
        return null
      }

      // Update session
      const updatedSession: PerformanceSession = {
        ...session,
        currentSection: glyphicMoment.section,
        currentSegmentId: segmentId,
        updatedAt: new Date().toISOString(),
      }

      await redis.set(`performance:session:${sessionId}`, updatedSession)

      return updatedSession
    } catch (error) {
      console.error(`Error highlighting glyphic moment for session ${sessionId}:`, error)
      return null
    }
  }

  /**
   * Updates custom settings for a performance session
   */
  public async updateCustomSettings(
    sessionId: string,
    settings: Partial<PerformanceSession["customSettings"]>,
  ): Promise<PerformanceSession | null> {
    try {
      // Retrieve session from Redis
      const session = (await redis.get(`performance:session:${sessionId}`)) as PerformanceSession | null

      if (!session) {
        console.error(`Session ${sessionId} not found`)
        return null
      }

      // Update session with new settings
      const updatedSession: PerformanceSession = {
        ...session,
        customSettings: {
          ...session.customSettings,
          ...settings,
        },
        updatedAt: new Date().toISOString(),
      }

      await redis.set(`performance:session:${sessionId}`, updatedSession)

      // Trigger audio regeneration if needed
      if (session.status === "ready" || session.status === "playing" || session.status === "paused") {
        await this.triggerAudioGeneration(updatedSession)
      }

      return updatedSession
    } catch (error) {
      console.error(`Error updating custom settings for session ${sessionId}:`, error)
      return null
    }
  }

  /**
   * Gets the first segment ID in the narrative
   */
  private getFirstSegmentId(structure: NarrativeStructure): string | null {
    // Try to get first segment from Breath section
    if (structure.sections[AVENSection.BREATH].length > 0) {
      return structure.sections[AVENSection.BREATH][0].id
    }

    // If no Breath section, try Voice
    if (structure.sections[AVENSection.VOICE].length > 0) {
      return structure.sections[AVENSection.VOICE][0].id
    }

    // If no Voice section, try Visual Presence
    if (structure.sections[AVENSection.VISUAL_PRESENCE].length > 0) {
      return structure.sections[AVENSection.VISUAL_PRESENCE][0].id
    }

    return null
  }

  /**
   * Gets the first segment ID in a specific section
   */
  private getFirstSegmentIdInSection(structure: NarrativeStructure, section: AVENSection): string | null {
    console.log(`Getting first segment ID in section ${section}`, structure.sections)

    // Check if the section exists in the structure
    if (!structure.sections[section]) {
      console.error(`Section ${section} not found in narrative structure`)
      return null
    }

    if (structure.sections[section].length > 0) {
      return structure.sections[section][0].id
    }

    return null
  }

  /**
   * Calculates progress percentage based on section
   */
  private calculateProgressForSection(structure: NarrativeStructure, section: AVENSection): number {
    // Count segments before this section
    let segmentsBefore = 0

    if (section === AVENSection.VOICE || section === AVENSection.VISUAL_PRESENCE) {
      segmentsBefore += structure.sections[AVENSection.BREATH].length
    }

    if (section === AVENSection.VISUAL_PRESENCE) {
      segmentsBefore += structure.sections[AVENSection.VOICE].length
    }

    // Calculate progress
    return Math.round((segmentsBefore / structure.totalSegments) * 100)
  }

  /**
   * Triggers audio generation workflow
   */
  private async triggerAudioGeneration(session: PerformanceSession): Promise<void> {
    try {
      // This would connect to your existing workflow system
      // For now, we'll just simulate it

      // In a real implementation, you would trigger a workflow to generate audio
      // based on the narrative structure and performance settings

      await triggerWorkflow(
        "/api/workflow/webhook", // Your workflow webhook endpoint
        {
          action: "generateNarrativeAudio",
          sessionId: session.sessionId,
          narrativeKey: session.narrativeKey,
          mode: session.mode,
          customSettings: session.customSettings,
        },
        {
          "Content-Type": "application/json",
          "X-Workflow-Type": "narrative-performance",
        },
      )

      console.log(`Triggered audio generation workflow for session ${session.sessionId}`)
    } catch (error) {
      console.error(`Error triggering audio generation for session ${session.sessionId}:`, error)
    }
  }
}
