import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { v4 as uuidv4 } from "uuid"
import { SessionManager } from "@/lib/session-manager"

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

// Define performance modes
export enum PerformanceMode {
  SOFT_RITUAL = "soft_ritual",
  EMOTIONAL_STORYTELLING = "emotional_storytelling",
  TECHNICAL_EPIC = "technical_epic",
}

// Define AVEN sections
export enum AVENSection {
  BREATH = "breath",
  VOICE = "voice",
  VISUAL_PRESENCE = "visual_presence",
}

export async function GET(request: Request) {
  const timestamp = new Date().toISOString()
  console.log(`🔍 [${timestamp}] GET /api/narrative-performance - Request received`)
  
  try {
    // Get session ID from query parameters
    const { searchParams } = new URL(request.url)
    const sessionId = searchParams.get("sessionId")
    console.log(`📋 [${timestamp}] Raw sessionId from URL:`, sessionId)

    if (!sessionId) {
      console.log(`❌ [${timestamp}] Missing sessionId parameter`)
      return NextResponse.json(
        { error: "Bad Request", message: "Missing required parameter: sessionId" },
        { status: 400 },
      )
    }

    // Validate environment variables
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
      console.log(`❌ [${timestamp}] Redis configuration missing`)
      return NextResponse.json(
        {
          error: "Server Configuration Error",
          message: "Redis configuration is missing. Please check environment variables.",
        },
        { status: 500 },
      )
    }

    // Retrieve session from Redis
    try {
      // Handle both full sessionId (performance:xxx) and short ID (xxx)
      const lookupKey = sessionId.startsWith('performance:') ? sessionId : `performance:${sessionId}`
      console.log(`🔑 [${timestamp}] Looking up key: "${lookupKey}"`)
      console.log(`🔑 [${timestamp}] Original sessionId: "${sessionId}"`)
      console.log(`🔑 [${timestamp}] Key transformation: ${sessionId} → ${lookupKey}`)
      
      const session = await redis.get(lookupKey)
      console.log(`📦 [${timestamp}] Redis get result:`, session ? 'Found session data' : 'NULL/undefined')
      
      if (session) {
        console.log(`📦 [${timestamp}] Session type:`, typeof session)
        console.log(`📦 [${timestamp}] Session keys:`, session && typeof session === 'object' ? Object.keys(session) : 'Not an object')
      }

      if (!session) {
        // Try to scan for similar keys to help debug
        console.log(`🔍 [${timestamp}] Session not found, scanning for similar keys...`)
        try {
          const scanResult = await redis.scan(0, { match: 'performance:*', count: 1000 })
          const performanceKeys = Array.isArray(scanResult) && scanResult.length === 2 ? scanResult[1] : []
          console.log(`🔍 [${timestamp}] Found ${performanceKeys.length} performance keys:`, performanceKeys.slice(0, 10))
          
          // Look for partial matches
          const partialMatches = performanceKeys.filter(key => 
            key.includes(sessionId.replace('performance:', ''))
          )
          console.log(`🔍 [${timestamp}] Partial matches for "${sessionId}":`, partialMatches)
        } catch (scanError) {
          console.error(`🔍 [${timestamp}] Error scanning keys:`, scanError)
        }
        
        console.log(`❌ [${timestamp}] Performance session not found - returning 404`)
        return NextResponse.json(
          { 
            error: "Not Found", 
            message: `Performance session ${sessionId} not found`,
            debug: {
              lookupKey,
              originalSessionId: sessionId,
              timestamp,
              redisConfigured: !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN)
            }
          },
          { status: 404 },
        )
      }

      console.log(`✅ [${timestamp}] Successfully retrieved session, returning data`)
      return NextResponse.json({
        session,
        debug: {
          lookupKey,
          originalSessionId: sessionId,
          timestamp,
          sessionFound: true
        }
      })
    } catch (redisError) {
      console.error(`💥 [${timestamp}] Redis error retrieving session ${sessionId}:`, redisError)
      return NextResponse.json(
        {
          error: "Database Error",
          message: `Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`,
          debug: {
            lookupKey: sessionId.startsWith('performance:') ? sessionId : `performance:${sessionId}`,
            originalSessionId: sessionId,
            timestamp,
            redisError: redisError instanceof Error ? redisError.message : String(redisError)
          }
        },
        { status: 500 },
      )
    }
  } catch (error) {
    console.error(`💥 [${timestamp}] Error retrieving performance session:`, error)
    return NextResponse.json(
      { 
        error: "Internal Server Error", 
        message: "Failed to retrieve performance session",
        debug: {
          timestamp,
          error: error instanceof Error ? error.message : String(error)
        }
      },
      { status: 500 },
    )
  }
}

export async function POST(request: Request) {
  const timestamp = new Date().toISOString()
  console.log(`🚀 [${timestamp}] POST /api/narrative-performance - Session creation request received`)
  
  try {
    // Parse request body
    const body = await request.json()
    console.log(`📋 [${timestamp}] Request body keys:`, Object.keys(body))
    console.log(`📋 [${timestamp}] Has narrativeKey:`, !!body.narrativeKey)
    console.log(`📋 [${timestamp}] Has narrativeContent:`, !!body.narrativeContent)
    console.log(`📋 [${timestamp}] narrativeKey value:`, body.narrativeKey)

    // Validate required fields - accept either narrativeKey OR narrativeContent
    if (!body.narrativeKey && !body.narrativeContent) {
      console.log(`❌ [${timestamp}] Missing both narrativeKey and narrativeContent`)
      return NextResponse.json(
        { error: "Bad Request", message: "Missing required field: either narrativeKey or narrativeContent" },
        { status: 400 },
      )
    }

    // Validate environment variables
    if (!process.env.KV_REST_API_URL || !process.env.KV_REST_API_TOKEN) {
      console.log(`❌ [${timestamp}] Redis configuration missing`)
      return NextResponse.json(
        {
          error: "Server Configuration Error",
          message: "Redis configuration is missing. Please check environment variables.",
        },
        { status: 500 },
      )
    }

    // Generate a unique session ID
    const performanceSessionId = `performance:${uuidv4().replace(/-/g, "")}`
    console.log(`🆔 [${timestamp}] Generated session ID: "${performanceSessionId}"`)

    // Handle narrativeContent by creating a temporary key
    let narrativeKey = body.narrativeKey
    if (body.narrativeContent && !narrativeKey) {
      // Create a temporary narrative key for the content
      narrativeKey = `narrative:temp:${performanceSessionId.split(':')[1]}`
      
      // Store the narrative content in Redis with 24 hour TTL
      const narrativeData = {
        content: body.narrativeContent,
        metadata: body.metadata || {},
        createdAt: new Date().toISOString(),
        type: 'generated_content',
        source: 'narrative_studio'
      }
      
      try {
        await redis.set(narrativeKey, narrativeData, { ex: 86400 }) // 24 hours
      } catch (redisError) {
        console.error(`Redis error storing narrative content:`, redisError)
        return NextResponse.json(
          {
            error: "Database Error", 
            message: "Failed to store narrative content"
          },
          { status: 500 }
        )
      }
    }

    // If agentSessionId is provided, integrate with agent session
    let agentSession = null
    if (body.agentSessionId) {
      try {
        agentSession = await SessionManager.getCurrentSession(body.agentSessionId)
        if (!agentSession) {
          return NextResponse.json(
            { error: "Not Found", message: `Agent session ${body.agentSessionId} not found` },
            { status: 404 },
          )
        }
      } catch (error) {
        console.error("Error retrieving agent session:", error)
        return NextResponse.json(
          { error: "Bad Request", message: "Invalid agent session ID" },
          { status: 400 },
        )
      }
    }

    // Create an enhanced performance session with agent clarity and audio capabilities
    const session = {
      sessionId: performanceSessionId,
      agentSessionId: body.agentSessionId,
      narrativeKey: narrativeKey,
      mode: body.mode || PerformanceMode.EMOTIONAL_STORYTELLING,
      currentSection: AVENSection.BREATH,
      currentSegmentId: null,
      progress: 0,
      customSettings: {
        voiceIntensity: body.voiceIntensity || 50,
        musicalPresence: body.musicalPresence || 50,
        breathingCadence: body.breathingCadence || 50,
        agentClarity: body.agentClarity || 75,
        personaAdaptation: body.personaAdaptation || 50,
        cueEmphasis: body.cueEmphasis || 60,
        contextualGuidance: body.contextualGuidance || 70,
      },
      audioSettings: {
        enableGeneration: body.enableAudioGeneration !== false, // Default to true
        voiceProfile: body.voiceProfile || (agentSession?.activePersona?.toLowerCase()) || 'default',
        speakingRate: body.speakingRate || 0.9,
        pitch: body.pitch || 0.0,
        volumeGain: body.volumeGain || 0.0,
        autoGenerate: body.autoGenerateAudio || false
      },
      personaContext: body.personaContext || (agentSession ? {
        activePersona: agentSession.activePersona,
        currentMode: agentSession.currentMode,
        capabilities: agentSession.resolvedCapabilities?.map(c => c.id)
      } : null),
      agentEnhancements: {
        clarityMode: true,
        personaAdaptive: !!(body.personaContext || agentSession),
        version: "2.1", // Updated for audio integration
        agentSessionIntegration: !!agentSession,
        audioCapable: true,
      },
      audioGeneration: {
        enabled: true,
        generatedAudio: [],
        currentAudioId: null,
        totalGenerations: 0
      },
      contentSource: body.narrativeContent ? 'generated' : 'key_reference',
      status: "initializing",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      // Add narrative content to session metadata for direct access
      metadata: body.metadata || {},
      narrativeContent: body.narrativeContent || null,
    }

    // Store session in Redis
    try {
      console.log(`💾 [${timestamp}] Storing session in Redis with key: "${performanceSessionId}"`)
      console.log(`💾 [${timestamp}] Session object keys:`, Object.keys(session))
      console.log(`💾 [${timestamp}] Session status:`, session.status)
      console.log(`💾 [${timestamp}] Session mode:`, session.mode)
      
      await redis.set(performanceSessionId, session)
      console.log(`✅ [${timestamp}] Session successfully stored in Redis`)
      
      // Verify the session was stored by immediately trying to retrieve it
      const verifySession = await redis.get(performanceSessionId)
      console.log(`🔍 [${timestamp}] Verification read:`, verifySession ? 'Session found' : 'Session NOT found')
      
      if (!verifySession) {
        console.error(`💥 [${timestamp}] CRITICAL: Session was not stored properly!`)
        return NextResponse.json(
          {
            error: "Database Error",
            message: "Session creation failed - could not verify storage",
            debug: {
              performanceSessionId,
              timestamp,
              storageAttempted: true,
              verificationFailed: true
            }
          },
          { status: 500 },
        )
      }
      
      // If connected to agent session, store performance reference
      if (agentSession) {
        console.log(`🔗 [${timestamp}] Storing agent session reference for: ${body.agentSessionId}`)
        await SessionManager.storeSessionContent(
          body.agentSessionId,
          'narrative_performance',
          {
            performanceSessionId,
            narrativeKey: narrativeKey,
            mode: session.mode,
            status: 'initializing'
          }
        )
        console.log(`✅ [${timestamp}] Agent session reference stored`)
      }
    } catch (redisError) {
      console.error(`💥 [${timestamp}] Redis error storing session ${performanceSessionId}:`, redisError)
      return NextResponse.json(
        {
          error: "Database Error",
          message: `Redis error: ${redisError instanceof Error ? redisError.message : "Unknown Redis error"}`,
          debug: {
            performanceSessionId,
            timestamp,
            redisError: redisError instanceof Error ? redisError.message : String(redisError)
          }
        },
        { status: 500 },
      )
    }

    console.log(`🎉 [${timestamp}] Session creation successful - returning response`)
    console.log(`🎉 [${timestamp}] Returning sessionId: "${performanceSessionId}"`)
    
    return NextResponse.json({
      message: "Performance session created",
      session,
      agentSession: agentSession ? {
        id: agentSession.id,
        activePersona: agentSession.activePersona,
        currentMode: agentSession.currentMode
      } : null,
      audioCapabilities: {
        enabled: true,
        voiceProfiles: ['mia', 'miette', 'resonova', 'seraphine', 'default'],
        selectedProfile: session.audioSettings.voiceProfile,
        generateAudioEndpoint: `/api/narrative-performance/generate-audio`,
        audioManagementEndpoint: `/api/narrative-performance/audio`
      },
      debug: {
        performanceSessionId,
        timestamp,
        sessionCreated: true,
        redisVerified: true,
        narrativeKey
      }
    })
  } catch (error) {
    console.error(`💥 [${timestamp}] Error creating performance session:`, error)
    return NextResponse.json(
      { 
        error: "Internal Server Error", 
        message: "Failed to create performance session",
        debug: {
          timestamp,
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined
        }
      },
      { status: 500 },
    )
  }
}
