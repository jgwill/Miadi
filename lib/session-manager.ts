import { Redis } from "@upstash/redis"
import { v4 as uuidv4 } from "uuid"
import type { 
  AgentSession, 
  SessionOptions, 
  Persona, 
  Mode, 
  ContextVariable,
  Capability 
} from "@/types/agent-system"
import { CapabilityResolver } from "@/lib/capability-resolver"

const SESSION_TTL = 24 * 60 * 60 // 24 hours in seconds
const SESSION_KEY_PREFIX = "agent:session:"

export class SessionManager {
  private static redis: Redis

  private static async getRedis() {
    if (!this.redis) {
      this.redis = new Redis({
        url: process.env.KV_REST_API_URL!,
        token: process.env.KV_REST_API_TOKEN!,
      })
    }
    return this.redis
  }

  /**
   * Create a new agent session
   */
  static async createSession(
    personaId: string, 
    modeId: string, 
    options?: SessionOptions
  ): Promise<AgentSession> {
    const redis = await this.getRedis()
    
    // Validate persona and mode exist
    const persona = await this.getPersona(personaId)
    if (!persona) {
      throw new Error(`Persona not found: ${personaId}`)
    }

    const mode = await this.getMode(modeId)
    if (!mode) {
      throw new Error(`Mode not found: ${modeId}`)
    }

    // Create session
    const sessionId = uuidv4()
    const now = Date.now()
    
    // Resolve capabilities for this persona/mode combination
    const resolvedCapabilities = await CapabilityResolver.resolve(persona, mode, options?.contextOverrides)

    const session: AgentSession = {
      id: sessionId,
      userId: options?.metadata?.userId,
      activePersona: personaId,
      currentMode: modeId,
      resolvedCapabilities,
      contextOverrides: options?.contextOverrides,
      startTime: now,
      lastActivity: now,
      metadata: options?.metadata
    }

    // Store session in Redis
    const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`
    await redis.setex(sessionKey, SESSION_TTL, JSON.stringify(session))

    // Store session ID in user index if userId provided
    if (session.userId) {
      const userSessionsKey = `agent:sessions:user:${session.userId}`
      await redis.sadd(userSessionsKey, sessionId)
      await redis.expire(userSessionsKey, SESSION_TTL)
    }

    return session
  }

  /**
   * Get current session by ID
   */
  static async getCurrentSession(sessionId: string): Promise<AgentSession | null> {
    const redis = await this.getRedis()
    
    const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`
    const sessionData = await redis.get(sessionKey)
    
    if (!sessionData) {
      return null
    }

    try {
      // Handle both string and object responses from Redis
      let session: AgentSession
      if (typeof sessionData === 'string') {
        session = JSON.parse(sessionData) as AgentSession
      } else if (typeof sessionData === 'object' && sessionData !== null) {
        session = sessionData as AgentSession
      } else {
        console.error("Invalid session data type:", typeof sessionData)
        return null
      }
      
      // Update last activity
      session.lastActivity = Date.now()
      await redis.setex(sessionKey, SESSION_TTL, JSON.stringify(session))
      
      return session
    } catch (error) {
      console.error("Error parsing session data:", error)
      return null
    }
  }

  /**
   * Switch mode in an existing session
   */
  static async switchMode(
    sessionId: string, 
    newModeId: string, 
    contextOverrides?: ContextVariable[]
  ): Promise<AgentSession> {
    const session = await this.getCurrentSession(sessionId)
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`)
    }

    // Validate new mode exists
    const mode = await this.getMode(newModeId)
    if (!mode) {
      throw new Error(`Mode not found: ${newModeId}`)
    }

    const persona = await this.getPersona(session.activePersona)
    if (!persona) {
      throw new Error(`Persona not found: ${session.activePersona}`)
    }

    // Update session
    session.currentMode = newModeId
    session.contextOverrides = contextOverrides || session.contextOverrides
    session.lastActivity = Date.now()
    
    // Re-resolve capabilities for new mode
    session.resolvedCapabilities = await CapabilityResolver.resolve(persona, mode, session.contextOverrides)

    // Save updated session
    const redis = await this.getRedis()
    const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`
    await redis.setex(sessionKey, SESSION_TTL, JSON.stringify(session))

    return session
  }

  /**
   * Switch persona in an existing session
   */
  static async switchPersona(
    sessionId: string, 
    newPersonaId: string, 
    preserveMode: boolean = true
  ): Promise<AgentSession> {
    const session = await this.getCurrentSession(sessionId)
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`)
    }

    // Validate new persona exists
    const persona = await this.getPersona(newPersonaId)
    if (!persona) {
      throw new Error(`Persona not found: ${newPersonaId}`)
    }

    // Determine mode to use
    const modeId = preserveMode ? session.currentMode : persona.defaultMode
    const mode = await this.getMode(modeId)
    if (!mode) {
      throw new Error(`Mode not found: ${modeId}`)
    }

    // Update session
    session.activePersona = newPersonaId
    session.currentMode = modeId
    session.lastActivity = Date.now()
    
    // Re-resolve capabilities for new persona/mode
    session.resolvedCapabilities = await CapabilityResolver.resolve(persona, mode, session.contextOverrides)

    // Save updated session
    const redis = await this.getRedis()
    const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`
    await redis.setex(sessionKey, SESSION_TTL, JSON.stringify(session))

    return session
  }

  /**
   * End a session
   */
  static async endSession(sessionId: string): Promise<void> {
    const redis = await this.getRedis()
    
    // Get session to find userId for cleanup
    const session = await this.getCurrentSession(sessionId)
    
    // Remove session
    const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`
    await redis.del(sessionKey)

    // Clean up user session index
    if (session?.userId) {
      const userSessionsKey = `agent:sessions:user:${session.userId}`
      await redis.srem(userSessionsKey, sessionId)
    }
  }

  /**
   * Update session context
   */
  static async updateContext(
    sessionId: string, 
    contextOverrides: ContextVariable[]
  ): Promise<AgentSession> {
    const session = await this.getCurrentSession(sessionId)
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`)
    }

    const persona = await this.getPersona(session.activePersona)
    const mode = await this.getMode(session.currentMode)
    
    if (!persona || !mode) {
      throw new Error("Invalid session state: persona or mode not found")
    }

    // Update context and re-resolve capabilities
    session.contextOverrides = contextOverrides
    session.lastActivity = Date.now()
    session.resolvedCapabilities = await CapabilityResolver.resolve(persona, mode, contextOverrides)

    // Save updated session
    const redis = await this.getRedis()
    const sessionKey = `${SESSION_KEY_PREFIX}${sessionId}`
    await redis.setex(sessionKey, SESSION_TTL, JSON.stringify(session))

    return session
  }

  /**
   * Get all sessions for a user
   */
  static async getUserSessions(userId: string): Promise<AgentSession[]> {
    const redis = await this.getRedis()
    
    const userSessionsKey = `agent:sessions:user:${userId}`
    const sessionIds = await redis.smembers(userSessionsKey)
    
    const sessions: AgentSession[] = []
    for (const sessionId of sessionIds) {
      const session = await this.getCurrentSession(sessionId as string)
      if (session) {
        sessions.push(session)
      }
    }

    return sessions.sort((a, b) => b.lastActivity - a.lastActivity)
  }

  /**
   * List active sessions with optional filtering
   */
  static async listSessions(userId?: string | null, limit: number = 10, offset: number = 0): Promise<AgentSession[]> {
    if (userId) {
      // Use the optimized user sessions method
      const userSessions = await this.getUserSessions(userId)
      return userSessions.slice(offset, offset + limit)
    }

    // List all sessions
    const redis = await this.getRedis()
    const pattern = `${SESSION_KEY_PREFIX}*`
    const keys = await redis.keys(pattern)
    
    if (keys.length === 0) {
      return []
    }

    // Get sessions with pagination
    const paginatedKeys = keys.slice(offset, offset + limit)
    const sessions: AgentSession[] = []

    for (const key of paginatedKeys) {
      try {
        const sessionData = await redis.get(key)
        if (sessionData) {
          let session: AgentSession
          if (typeof sessionData === 'string') {
            session = JSON.parse(sessionData) as AgentSession
          } else if (typeof sessionData === 'object' && sessionData !== null) {
            session = sessionData as AgentSession
          } else {
            continue
          }
          sessions.push(session)
        }
      } catch (error) {
        console.error(`Error parsing session ${key}:`, error)
        continue
      }
    }

    // Sort by last activity (most recent first)
    return sessions.sort((a, b) => b.lastActivity - a.lastActivity)
  }

  /**
   * Clean up expired sessions
   */
  static async cleanupExpiredSessions(): Promise<number> {
    const redis = await this.getRedis()
    
    // This would typically be called by a cron job
    // Redis TTL handles most cleanup, but we can clean up orphaned references
    const pattern = `${SESSION_KEY_PREFIX}*`
    const keys = await redis.keys(pattern)
    
    let cleanedCount = 0
    for (const key of keys) {
      const ttl = await redis.ttl(key)
      if (ttl === -1) { // Key exists but has no expiry
        await redis.del(key)
        cleanedCount++
      }
    }

    return cleanedCount
  }

  // Helper methods
  private static async getPersona(personaId: string): Promise<Persona | null> {
    try {
      const fs = await import('fs/promises')
      const path = await import('path')
      const personasPath = path.join(process.cwd(), 'data', 'personas.json')
      const personasData = JSON.parse(await fs.readFile(personasPath, 'utf-8'))
      
      // First try exact match
      let persona = personasData.personas.find((p: Persona) => p.id === personaId)
      if (persona) return persona
      
      // Try flexible matching for common names
      const lowerPersonaId = personaId.toLowerCase()
      persona = personasData.personas.find((p: Persona) => {
        // Match by agentId (e.g., "mia" matches "Mia")
        if (p.agentId?.toLowerCase() === lowerPersonaId) return true
        
        // Match by name (e.g., "miette" matches "Miette")
        if (p.name?.toLowerCase() === lowerPersonaId) return true
        
        // Match by partial ID (e.g., "mia" matches "mia-recursive-architect")
        if (p.id.toLowerCase().includes(lowerPersonaId)) return true
        
        return false
      })
      
      return persona || null
    } catch (error) {
      console.error("Error loading personas:", error)
      return null
    }
  }

  private static async getMode(modeId: string): Promise<Mode | null> {
    try {
      const fs = await import('fs/promises')
      const path = await import('path')
      const modesPath = path.join(process.cwd(), 'data', 'modes.json')
      const modesData = JSON.parse(await fs.readFile(modesPath, 'utf-8'))
      return modesData.modes.find((m: Mode) => m.id === modeId) || null
    } catch (error) {
      console.error("Error loading modes:", error)
      return null
    }
  }
} 