import type { 
  Persona, 
  Mode, 
  Capability, 
  ResolvedCapability, 
  ContextVariable,
  AgentSession 
} from "@/types/agent-system"

export class CapabilityResolver {
  
  /**
   * Resolve capabilities for a persona/mode combination with optional context
   */
  static async resolve(
    persona: Persona, 
    mode: Mode, 
    context?: ContextVariable[]
  ): Promise<ResolvedCapability[]> {
    const allCapabilities = await this.getAllCapabilities()
    const resolvedCapabilities: ResolvedCapability[] = []

    // 1. Start with persona base capabilities
    for (const capabilityId of persona.capabilities) {
      const capability = allCapabilities.find(c => c.id === capabilityId.id || c.id === capabilityId)
      if (capability) {
        resolvedCapabilities.push({
          ...capability,
          source: 'persona',
          priority: 10 // High priority for persona capabilities
        })
      }
    }

    // 2. Add mode default capabilities
    for (const capabilityId of mode.defaultCapabilities) {
      const capability = allCapabilities.find(c => c.id === capabilityId.id || c.id === capabilityId)
      if (capability && !resolvedCapabilities.find(rc => rc.id === capability.id)) {
        resolvedCapabilities.push({
          ...capability,
          source: 'mode',
          priority: 8 // Medium-high priority for mode capabilities
        })
      }
    }

    // 3. Add global capabilities based on context
    const globalCapabilities = await this.getGlobalCapabilities(context)
    for (const capability of globalCapabilities) {
      if (!resolvedCapabilities.find(rc => rc.id === capability.id)) {
        resolvedCapabilities.push({
          ...capability,
          source: 'global',
          priority: 5 // Medium priority for global capabilities
        })
      }
    }

    // 4. Apply context-based filtering and enhancements
    const contextEnhanced = await this.applyContextFiltering(resolvedCapabilities, context)

    // 5. Remove conflicts and sort by priority
    const finalCapabilities = this.resolveConflicts(contextEnhanced)
    
    return finalCapabilities.sort((a, b) => b.priority - a.priority)
  }

  /**
   * Check if a specific capability is available in the current session
   */
  static canExecute(capabilityId: string, session: AgentSession): boolean {
    return session.resolvedCapabilities.some(cap => cap.id === capabilityId)
  }

  /**
   * Get capabilities filtered by category
   */
  static getCapabilitiesByCategory(
    capabilities: ResolvedCapability[], 
    category: string
  ): ResolvedCapability[] {
    return capabilities.filter(cap => cap.category === category)
  }

  /**
   * Get capabilities that require specific permissions
   */
  static getCapabilitiesWithPermissions(
    capabilities: ResolvedCapability[], 
    requiredPermissions: string[]
  ): ResolvedCapability[] {
    return capabilities.filter(cap => {
      if (!cap.permissions) return false
      return requiredPermissions.every(perm => cap.permissions!.includes(perm))
    })
  }

  /**
   * Evaluate capability compatibility with current context
   */
  static async evaluateCompatibility(
    capability: Capability, 
    context?: ContextVariable[]
  ): Promise<{ compatible: boolean; reason?: string; score: number }> {
    // Basic compatibility check
    let score = 1.0
    let compatible = true
    let reason: string | undefined

    if (!context || context.length === 0) {
      return { compatible, score }
    }

    // Context-specific compatibility rules
    for (const contextVar of context) {
      switch (contextVar.type) {
        case 'device':
          if (capability.id.includes('Voice') && contextVar.name === 'hands_free' && !contextVar.value) {
            score *= 0.5 // Reduced effectiveness without hands-free
          }
          if (capability.id === 'FileUpload' && contextVar.name === 'screen' && contextVar.value === 'mobile') {
            score *= 0.7 // Reduced effectiveness on mobile
          }
          break
        
        case 'location':
          if (capability.category === 'navigation' && contextVar.name === 'location') {
            score *= 1.2 // Enhanced effectiveness with location data
          }
          break
          
        case 'activity':
          if (capability.category === 'wellness' && contextVar.name === 'pace' && contextVar.value === 'stationary') {
            score *= 0.8 // Some wellness capabilities less effective when stationary
          }
          break
          
        case 'time':
          if (capability.id.includes('Meeting') && contextVar.name === 'time_of_day' && 
              (contextVar.value === 'night' || contextVar.value === 'late')) {
            score *= 0.6 // Meetings less likely at night
          }
          break
      }
    }

    // Mark as incompatible if score drops too low
    if (score < 0.3) {
      compatible = false
      reason = "Context makes capability ineffective"
    }

    return { compatible, reason, score }
  }

  // Private helper methods

  private static async getAllCapabilities(): Promise<Capability[]> {
    try {
      const fs = await import('fs/promises')
      const path = await import('path')
      const capabilitiesPath = path.join(process.cwd(), 'data', 'capabilities.json')
      const capabilitiesData = JSON.parse(await fs.readFile(capabilitiesPath, 'utf-8'))
      return capabilitiesData.capabilities
    } catch (error) {
      console.error("Error loading capabilities:", error)
      return []
    }
  }

  private static async getGlobalCapabilities(context?: ContextVariable[]): Promise<Capability[]> {
    const allCapabilities = await this.getAllCapabilities()
    const globalCapabilities: Capability[] = []

    // Add global capabilities based on context
    if (context) {
      for (const contextVar of context) {
        switch (contextVar.type) {
          case 'location':
            // Add location-based capabilities
            globalCapabilities.push(
              ...allCapabilities.filter(cap => cap.category === 'navigation')
            )
            break
            
          case 'device':
            if (contextVar.name === 'screen' && contextVar.value === 'large') {
              // Add desktop-friendly capabilities on large screens
              globalCapabilities.push(
                ...allCapabilities.filter(cap => 
                  cap.id === 'FileUpload' || cap.id === 'TextAnalysis'
                )
              )
            }
            break
            
          case 'time':
            if (contextVar.name === 'time_of_day' && 
                (contextVar.value === 'morning' || contextVar.value === 'evening')) {
              // Add wellness capabilities during calm times
              globalCapabilities.push(
                ...allCapabilities.filter(cap => cap.category === 'wellness')
              )
            }
            break
        }
      }
    }

    // Remove duplicates
    return globalCapabilities.filter((cap, index, self) => 
      index === self.findIndex(c => c.id === cap.id)
    )
  }

  private static async applyContextFiltering(
    capabilities: ResolvedCapability[], 
    context?: ContextVariable[]
  ): Promise<ResolvedCapability[]> {
    if (!context || context.length === 0) {
      return capabilities
    }

    const filteredCapabilities: ResolvedCapability[] = []

    for (const capability of capabilities) {
      const compatibility = await this.evaluateCompatibility(capability, context)
      
      if (compatibility.compatible) {
        const enhanced: ResolvedCapability = {
          ...capability,
          priority: capability.priority * compatibility.score
        }
        
        // Add context enhancement info
        if (compatibility.score > 1.0) {
          enhanced.source = 'context'
        }
        
        filteredCapabilities.push(enhanced)
      }
    }

    return filteredCapabilities
  }

  private static resolveConflicts(capabilities: ResolvedCapability[]): ResolvedCapability[] {
    const resolved: ResolvedCapability[] = []
    const conflictGroups = new Map<string, ResolvedCapability[]>()

    // Group potentially conflicting capabilities
    for (const capability of capabilities) {
      const group = this.getConflictGroup(capability)
      if (!conflictGroups.has(group)) {
        conflictGroups.set(group, [])
      }
      conflictGroups.get(group)!.push(capability)
    }

    // Resolve conflicts within each group
    for (const [group, groupCapabilities] of conflictGroups) {
      if (groupCapabilities.length === 1) {
        resolved.push(groupCapabilities[0])
      } else {
        // Keep the highest priority capability from each conflict group
        const best = groupCapabilities.reduce((prev, current) => 
          current.priority > prev.priority ? current : prev
        )
        resolved.push(best)
      }
    }

    return resolved
  }

  private static getConflictGroup(capability: ResolvedCapability): string {
    // Define conflict groups - capabilities that shouldn't coexist
    const conflictMap: Record<string, string> = {
      // Voice input conflicts
      'VoiceNotes': 'voice_input',
      'VoiceTranscription': 'voice_input',
      'HandsFreeOperation': 'voice_input',
      
      // File handling conflicts
      'FileUpload': 'file_operations',
      'TextAnalysis': 'file_operations',
      'CodeReview': 'file_operations',
      
      // Audio conflicts
      'MusicGeneration': 'audio_primary',
      'SoundscapeGeneration': 'audio_primary',
      'AudioProcessing': 'audio_processing',
      
      // Movement conflicts
      'MovementGuide': 'movement_primary',
      'RhythmCues': 'movement_guide',
      'StepCounter': 'movement_tracking'
    }

    return conflictMap[capability.id] || capability.id
  }
} 