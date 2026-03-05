/**
 * Audio Generation Integration Library
 * Provides utilities for integrating audio generation with agent sessions
 */

import { SessionManager } from "@/lib/session-manager"

export interface AudioGenerationRequest {
  sessionId: string
  narrativeText: string
  voiceProfile?: string
  customSettings?: {
    speakingRate?: number
    pitch?: number
    volumeGain?: number
  }
}

export interface AudioGenerationResponse {
  audioId: string
  status: 'generating' | 'completed' | 'error'
  audioUrl?: string
  duration?: number
  fileSize?: number
  error?: string
}

export class AudioGenerationIntegration {
  /**
   * Generate audio for an agent session with automatic voice profile selection
   */
  static async generateForAgentSession(
    agentSessionId: string,
    narrativeText: string,
    options?: {
      voiceProfile?: string
      customSettings?: any
    }
  ): Promise<AudioGenerationResponse> {
    // Get agent session to determine voice profile
    const session = await SessionManager.getCurrentSession(agentSessionId)
    
    if (!session) {
      throw new Error(`Agent session ${agentSessionId} not found`)
    }

    // Auto-select voice profile based on active persona
    let voiceProfile = options?.voiceProfile
    if (!voiceProfile && session.activePersona) {
      const personaName = session.activePersona.toLowerCase()
      const voiceMap: Record<string, string> = {
        'mia': 'mia',
        'miette': 'miette', 
        'resonova': 'resonova',
        'seraphine': 'seraphine'
      }
      voiceProfile = voiceMap[personaName] || 'default'
    }

    // Create performance session for audio generation
    const performanceResponse = await fetch('/api/narrative-performance', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        narrativeKey: `agent-session:${agentSessionId}:narrative`,
        agentSessionId,
        voiceProfile,
        enableAudioGeneration: true,
        autoGenerateAudio: true,
        ...options?.customSettings
      })
    })

    if (!performanceResponse.ok) {
      throw new Error('Failed to create performance session')
    }

    const performanceData = await performanceResponse.json()
    const performanceSessionId = performanceData.session.sessionId

    // Generate audio
    const audioResponse = await fetch('/api/narrative-performance/generate-audio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessionId: performanceSessionId,
        narrativeText,
        voiceProfile,
        customSettings: options?.customSettings
      })
    })

    if (!audioResponse.ok) {
      const errorData = await audioResponse.json()
      throw new Error(errorData.error || 'Audio generation failed')
    }

    const audioData = await audioResponse.json()

    // Store audio reference in agent session
    await SessionManager.storeSessionContent(
      agentSessionId,
      'generated_audio',
      {
        audioId: audioData.audioId,
        performanceSessionId,
        voiceProfile,
        textLength: narrativeText.length,
        status: 'generating'
      }
    )

    return audioData
  }

  /**
   * Get all generated audio for an agent session
   */
  static async getAudioForAgentSession(agentSessionId: string): Promise<any[]> {
    try {
      const content = await SessionManager.getSessionContent(
        agentSessionId,
        'generated_audio*'
      )
      return Object.values(content)
    } catch (error) {
      console.error('Error retrieving audio for agent session:', error)
      return []
    }
  }

  /**
   * Generate audio for walking session notes
   */
  static async generateForWalkingNotes(
    sessionId: string,
    notes: string,
    voiceProfile?: string
  ): Promise<AudioGenerationResponse> {
    return this.generateForAgentSession(sessionId, notes, { voiceProfile })
  }

  /**
   * Auto-generate audio for voice interactions
   */
  static async generateForVoiceContent(
    sessionId: string,
    voiceContent: string,
    metadata?: any
  ): Promise<AudioGenerationResponse> {
    const voiceProfile = metadata?.preferredVoice || 'default'
    return this.generateForAgentSession(sessionId, voiceContent, { voiceProfile })
  }
}

/**
 * Utility function to extract narrative content from memory keys
 */
export async function extractNarrativeFromMemoryKey(narrativeKey: string): Promise<string> {
  try {
    // This would integrate with the existing memory system
    const response = await fetch(`/api/memory/gather?pattern=${encodeURIComponent(narrativeKey)}`)
    
    if (!response.ok) {
      throw new Error('Failed to retrieve narrative content')
    }

    const data = await response.json()
    
    // Extract text content from the retrieved data
    if (data.results && data.results.length > 0) {
      const content = data.results[0].value
      if (typeof content === 'string') {
        return content
      } else if (typeof content === 'object' && content.text) {
        return content.text
      } else if (typeof content === 'object' && content.content) {
        return content.content
      }
    }
    
    throw new Error('No narrative content found')
  } catch (error) {
    console.error('Error extracting narrative from memory key:', error)
    throw error
  }
}

/**
 * Voice profile recommendations based on content type
 */
export const VoiceProfileRecommendations = {
  technical: 'default',
  storytelling: 'miette',
  professional: 'mia',
  mystical: 'seraphine',
  authoritative: 'resonova'
}

/**
 * Get recommended voice profile based on content analysis
 */
export function getRecommendedVoiceProfile(content: string): string {
  const technical = /\b(api|function|code|system|algorithm|data)\b/gi
  const storytelling = /\b(story|tale|adventure|journey|character)\b/gi
  const mystical = /\b(magic|spell|mystic|ethereal|cosmic|divine)\b/gi
  const professional = /\b(report|analysis|summary|documentation|specification)\b/gi

  const scores = {
    technical: (content.match(technical) || []).length,
    storytelling: (content.match(storytelling) || []).length,
    mystical: (content.match(mystical) || []).length,
    professional: (content.match(professional) || []).length
  }

  const maxScore = Math.max(...Object.values(scores))
  if (maxScore === 0) return 'default'

  const topCategory = Object.entries(scores).find(([_, score]) => score === maxScore)?.[0]
  return VoiceProfileRecommendations[topCategory as keyof typeof VoiceProfileRecommendations] || 'default'
}
