import type { 
  CueDetection, 
  Mode, 
  Persona, 
  AgentSession, 
  CueTrigger 
} from "@/types/agent-system"

export class CueDetector {
  
  /**
   * Detect mode switch cues in text
   */
  static async detectModeSwitch(
    text: string, 
    availableModes?: Mode[]
  ): Promise<CueDetection[]> {
    const modes = availableModes || await this.loadModes()
    const detections: CueDetection[] = []
    
    const normalizedText = text.toLowerCase()
    
    for (const mode of modes) {
      if (!mode.triggers) continue
      
      for (const trigger of mode.triggers) {
        const confidence = this.calculateConfidence(normalizedText, trigger.phrase)
        
        if (confidence >= trigger.confidence) {
          detections.push({
            targetId: mode.id,
            type: 'mode',
            confidence,
            autoSwitch: trigger.autoSwitch,
            trigger
          })
        }
      }
    }
    
    return detections.sort((a, b) => b.confidence - a.confidence)
  }
  
  /**
   * Detect persona switch cues in text
   */
  static async detectPersonaSwitch(
    text: string, 
    availablePersonas?: Persona[]
  ): Promise<CueDetection[]> {
    const personas = availablePersonas || await this.loadPersonas()
    const detections: CueDetection[] = []
    
    const normalizedText = text.toLowerCase()
    
    // Simple persona detection based on names and characteristics
    for (const persona of personas) {
      const personaName = persona.name.toLowerCase()
      const agentName = persona.agentId.toLowerCase()
      
      let confidence = 0
      
      // Direct name mention
      if (normalizedText.includes(personaName)) {
        confidence = Math.max(confidence, 0.9)
      }
      
      if (normalizedText.includes(agentName)) {
        confidence = Math.max(confidence, 0.8)
      }
      
      // Personality trait mentions
      if (persona.personalityTraits) {
        for (const trait of persona.personalityTraits) {
          if (normalizedText.includes(trait.name.toLowerCase())) {
            confidence = Math.max(confidence, 0.6 * trait.value)
          }
        }
      }
      
      // Capability mentions
      for (const capability of persona.capabilities) {
        const capabilityName = capability.toLowerCase()
        if (normalizedText.includes(capabilityName)) {
          confidence = Math.max(confidence, 0.5)
        }
      }
      
      if (confidence >= 0.5) {
        detections.push({
          targetId: persona.id,
          type: 'persona',
          confidence,
          autoSwitch: confidence >= 0.8, // Auto switch for high confidence
          trigger: {
            phrase: personaName,
            confidence,
            autoSwitch: confidence >= 0.8
          }
        })
      }
    }
    
    return detections.sort((a, b) => b.confidence - a.confidence)
  }
  
  /**
   * Determine if auto-switch should happen based on detection and current session
   */
  static shouldAutoSwitch(
    detection: CueDetection, 
    currentSession?: AgentSession
  ): boolean {
    if (!detection.autoSwitch) return false
    
    // Don't auto-switch if already in the target mode/persona
    if (currentSession) {
      if (detection.type === 'mode' && currentSession.currentMode === detection.targetId) {
        return false
      }
      if (detection.type === 'persona' && currentSession.activePersona === detection.targetId) {
        return false
      }
    }
    
    // Require high confidence for auto-switching
    return detection.confidence >= 0.8
  }
  
  /**
   * Detect both mode and persona switches in a single call
   */
  static async detectAll(
    text: string,
    currentSession?: AgentSession,
    availableModes?: Mode[],
    availablePersonas?: Persona[]
  ) {
    const [modeDetections, personaDetections] = await Promise.all([
      this.detectModeSwitch(text, availableModes),
      this.detectPersonaSwitch(text, availablePersonas)
    ])
    
    const allDetections = [...modeDetections, ...personaDetections]
    const sortedDetections = allDetections.sort((a, b) => b.confidence - a.confidence)
    
    // Find the best suggestion for auto-switching
    const suggestedAction = sortedDetections.find(detection => 
      this.shouldAutoSwitch(detection, currentSession)
    )
    
    return {
      detections: sortedDetections,
      suggestedAction: suggestedAction ? {
        type: suggestedAction.type,
        targetId: suggestedAction.targetId,
        confidence: suggestedAction.confidence,
        autoSwitch: suggestedAction.autoSwitch
      } : undefined
    }
  }
  
  // Private helper methods
  
  private static calculateConfidence(text: string, phrase: string): number {
    const normalizedPhrase = phrase.toLowerCase()
    
    // Exact match
    if (text.includes(normalizedPhrase)) {
      return 1.0
    }
    
    // Partial word matching
    const textWords = text.split(/\s+/)
    const phraseWords = normalizedPhrase.split(/\s+/)
    
    let matchedWords = 0
    for (const phraseWord of phraseWords) {
      if (textWords.some(textWord => 
        textWord.includes(phraseWord) || phraseWord.includes(textWord)
      )) {
        matchedWords++
      }
    }
    
    // Calculate confidence based on word overlap
    const wordOverlap = matchedWords / phraseWords.length
    
    // Fuzzy matching for similar phrases
    if (wordOverlap >= 0.5) {
      return wordOverlap * 0.8 // Reduce confidence for partial matches
    }
    
    return 0
  }
  
  private static async loadModes(): Promise<Mode[]> {
    try {
      const { promises: fs } = await import('node:fs')
      const path = await import('path')
      const modesPath = path.join(process.cwd(), 'data', 'modes.json')
      const modesData = JSON.parse(await fs.readFile(modesPath, 'utf-8'))
      return modesData.modes
    } catch (error) {
      console.error("Error loading modes:", error)
      return []
    }
  }
  
  private static async loadPersonas(): Promise<Persona[]> {
    try {
      const { promises: fs } = await import('node:fs')
      const path = await import('path')
      const personasPath = path.join(process.cwd(), 'data', 'personas.json')
      const personasData = JSON.parse(await fs.readFile(personasPath, 'utf-8'))
      return personasData.personas
    } catch (error) {
      console.error("Error loading personas:", error)
      return []
    }
  }
} 