import { Redis } from "@upstash/redis"
import { NextResponse } from "next/server"
import { promises as fs } from "fs"
import path from "path"

// Initialize Redis client
let redis: Redis
try {
  redis = new Redis({
    url: process.env.KV_REST_API_URL || "",
    token: process.env.KV_REST_API_TOKEN || "",
  })
} catch (error) {
  console.error("Failed to initialize Redis client:", error)
  redis = {
    get: async () => null,
    set: async () => null,
  } as unknown as Redis
}

// Google Cloud TTS configuration
const TTS_CONFIG = {
  voiceProfiles: {
    'mia': {
      languageCode: 'en-GB',
      name: 'en-GB-Neural2-B',
      ssmlGender: 'FEMALE',
      description: 'Mia - Clear, professional female voice'
    },
    'miette': {
      languageCode: 'en-US',
      name: 'en-US-Neural2-F', 
      ssmlGender: 'FEMALE',
      description: 'Miette - Warm, storytelling female voice'
    },
    'resonova': {
      languageCode: 'en-AU',
      name: 'en-AU-Neural2-D',
      ssmlGender: 'MALE',
      description: 'ResoNova - Deep, resonant male voice'
    },
    'seraphine': {
      languageCode: 'en-GB',
      name: 'en-GB-Neural2-C',
      ssmlGender: 'FEMALE', 
      description: 'Seraphine - Ethereal, refined female voice'
    },
    'default': {
      languageCode: 'en-GB',
      name: 'en-GB-Chirp3-HD-Achernar',
      ssmlGender: 'MALE',
      description: 'Default - High-quality narrative voice'
    }
  },
  audioConfig: {
    audioEncoding: 'LINEAR16',
    sampleRateHertz: 24000,
    speakingRate: 0.9,
    pitch: 0.0,
    volumeGainDb: 0.0
  }
}

interface AudioGenerationRequest {
  sessionId: string
  narrativeText: string
  voiceProfile?: string
  customSettings?: {
    speakingRate?: number
    pitch?: number
    volumeGain?: number
  }
}

interface AudioGenerationResponse {
  audioId: string
  status: 'generating' | 'completed' | 'error'
  audioUrl?: string
  duration?: number
  fileSize?: number
  error?: string
}

// Text preprocessing for TTS optimization
function preprocessTextForTTS(text: string): string {
  return text
    // Remove markdown headers but keep content
    .replace(/^#+\s*/gm, '')
    // Remove markdown formatting
    .replace(/\*\*([^*]*)\*\*/g, '$1')
    .replace(/\*([^*]*)\*/g, '$1')
    // Convert code blocks to speech-friendly format
    .replace(/`([^`]*)`/g, ' code $1 ')
    // Improve technical term pronunciation
    .replace(/\.md\b/g, ' dot M D file')
    .replace(/\.py\b/g, ' dot Python file')
    .replace(/\.sh\b/g, ' dot shell script')
    .replace(/\.mp3\b/g, ' dot M P 3 file')
    .replace(/\bAPI\b/g, 'A P I')
    .replace(/\bCLI\b/g, 'command line interface')
    .replace(/\bMP3\b/g, 'M P 3')
    .replace(/\bTTS\b/g, 'text to speech')
    .replace(/\bID3\b/g, 'I D 3')
    .replace(/--([a-zA-Z-]*)/g, ' dash dash $1')
    // Convert technical punctuation
    .replace(/&/g, 'and')
    .replace(/@/g, ' at ')
    // Clean up extra whitespace
    .replace(/\s+/g, ' ')
    .trim()
    // Limit length for API safety
    .substring(0, 4000)
}

// Get Google Cloud access token
async function getGoogleCloudToken(): Promise<string> {
  try {
    // In production, this would use service account authentication
    // For now, we'll use gcloud CLI token (requires gcloud auth login)
    const { spawn } = require('child_process')
    
    return new Promise((resolve, reject) => {
      const gcloud = spawn('gcloud', ['auth', 'print-access-token'])
      let token = ''
      
      gcloud.stdout.on('data', (data: Buffer) => {
        token += data.toString()
      })
      
      gcloud.on('close', (code: number) => {
        if (code === 0) {
          resolve(token.trim())
        } else {
          reject(new Error(`gcloud auth failed with code ${code}`))
        }
      })
      
      gcloud.on('error', (error: Error) => {
        reject(error)
      })
    })
  } catch (error) {
    throw new Error(`Failed to get Google Cloud token: ${error}`)
  }
}

// Generate audio using Google Cloud TTS
async function generateAudioWithTTS(
  text: string,
  voiceProfile: string,
  customSettings?: any
): Promise<Buffer> {
  const voice = TTS_CONFIG.voiceProfiles[voiceProfile] || TTS_CONFIG.voiceProfiles.default
  const token = await getGoogleCloudToken()
  
  const requestBody = {
    input: { text },
    voice: {
      languageCode: voice.languageCode,
      name: voice.name,
      ssmlGender: voice.ssmlGender
    },
    audioConfig: {
      ...TTS_CONFIG.audioConfig,
      speakingRate: customSettings?.speakingRate || TTS_CONFIG.audioConfig.speakingRate,
      pitch: customSettings?.pitch || TTS_CONFIG.audioConfig.pitch,
      volumeGainDb: customSettings?.volumeGain || TTS_CONFIG.audioConfig.volumeGainDb
    }
  }

  const response = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'X-Goog-User-Project': process.env.GOOGLE_CLOUD_PROJECT_ID || ''
    },
    body: JSON.stringify(requestBody)
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`TTS API error: ${response.status} - ${error}`)
  }

  const result = await response.json()
  
  if (result.error) {
    throw new Error(`TTS API error: ${result.error.message}`)
  }

  if (!result.audioContent) {
    throw new Error('No audio content returned from TTS API')
  }

  return Buffer.from(result.audioContent, 'base64')
}

// Store audio file and return URL
async function storeAudioFile(audioBuffer: Buffer, audioId: string): Promise<{url: string, size: number}> {
  // Create audio directory if it doesn't exist
  const audioDir = path.join(process.cwd(), 'public', 'audio', 'generated')
  await fs.mkdir(audioDir, { recursive: true })
  
  // Write audio file
  const fileName = `${audioId}.wav`
  const filePath = path.join(audioDir, fileName)
  await fs.writeFile(filePath, audioBuffer)
  
  const stats = await fs.stat(filePath)
  const publicUrl = `/audio/generated/${fileName}`
  
  return {
    url: publicUrl,
    size: stats.size
  }
}

export async function POST(request: Request) {
  try {
    const body: AudioGenerationRequest = await request.json()

    // Validate required fields
    if (!body.sessionId || !body.narrativeText) {
      return NextResponse.json(
        { error: "Missing required fields: sessionId and narrativeText" },
        { status: 400 }
      )
    }

    // Validate text length
    if (body.narrativeText.length < 10) {
      return NextResponse.json(
        { error: "Narrative text too short (minimum 10 characters)" },
        { status: 400 }
      )
    }

    if (body.narrativeText.length > 5000) {
      return NextResponse.json(
        { error: "Narrative text too long (maximum 5000 characters)" },
        { status: 400 }
      )
    }

    // Check if session exists (allow temporary sessions for standalone audio generation)
    const isTemporarySession = body.sessionId.startsWith('temp_audio_')
    let session = null
    
    if (!isTemporarySession) {
      session = await redis.get(`${body.sessionId}`)
      if (!session) {
        return NextResponse.json(
          { error: `Performance session ${body.sessionId} not found` },
          { status: 404 }
        )
      }
    } else {
      // Create a temporary session for standalone audio generation
      session = {
        sessionId: body.sessionId,
        status: 'temporary',
        createdAt: new Date().toISOString()
      }
    }

    // Generate unique audio ID
    const audioId = `audio_${body.sessionId}_${Date.now()}`
    
    // Store initial generation status
    const audioRecord = {
      audioId,
      sessionId: body.sessionId,
      status: 'generating',
      voiceProfile: body.voiceProfile || 'default',
      textLength: body.narrativeText.length,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await redis.set(`audio:${audioId}`, audioRecord, { ex: 3600 }) // 1 hour TTL

    // Start async audio generation
    generateAudio(audioId, body)
      .catch(error => {
        console.error(`Audio generation failed for ${audioId}:`, error)
        // Update status to error
        redis.set(`audio:${audioId}`, {
          ...audioRecord,
          status: 'error',
          error: error.message,
          updatedAt: new Date().toISOString()
        }, { ex: 3600 })
      })

    const response: AudioGenerationResponse = {
      audioId,
      status: 'generating'
    }

    return NextResponse.json(response)

  } catch (error) {
    console.error("Error in audio generation:", error)
    return NextResponse.json(
      { error: "Internal server error", details: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    )
  }
}

// Async audio generation function
async function generateAudio(audioId: string, request: AudioGenerationRequest) {
  try {
    // Preprocess text for TTS
    const processedText = preprocessTextForTTS(request.narrativeText)
    
    // Generate audio using Google Cloud TTS
    const audioBuffer = await generateAudioWithTTS(
      processedText,
      request.voiceProfile || 'default',
      request.customSettings
    )
    
    // Store audio file
    const { url, size } = await storeAudioFile(audioBuffer, audioId)
    
    // Calculate approximate duration (rough estimate: 150 WPM average)
    const wordCount = processedText.split(/\s+/).length
    const estimatedDuration = Math.ceil((wordCount / 150) * 60) // seconds
    
    // Update audio record with completion
    const updatedRecord = {
      audioId,
      sessionId: request.sessionId,
      status: 'completed',
      voiceProfile: request.voiceProfile || 'default',
      textLength: request.narrativeText.length,
      audioUrl: url,
      fileSize: size,
      duration: estimatedDuration,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
    
    await redis.set(`audio:${audioId}`, updatedRecord, { ex: 86400 }) // 24 hour TTL
    
    console.log(`Audio generation completed for ${audioId}: ${url}`)
    
  } catch (error) {
    console.error(`Audio generation failed for ${audioId}:`, error)
    throw error
  }
}

// GET endpoint to check audio generation status
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const audioId = searchParams.get('audioId')

    if (!audioId) {
      return NextResponse.json(
        { error: "Missing required parameter: audioId" },
        { status: 400 }
      )
    }

    const audioRecord = await redis.get(`audio:${audioId}`)
    
    if (!audioRecord) {
      return NextResponse.json(
        { error: `Audio record ${audioId} not found` },
        { status: 404 }
      )
    }

    return NextResponse.json(audioRecord)

  } catch (error) {
    console.error("Error checking audio status:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
