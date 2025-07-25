// Import the AVENSection enum from the route file
import { AVENSection } from "@/app/api/narrative-performance/route"

export interface NarrativeSegment {
  id: string
  content: string
  section: AVENSection
  type: "regular" | "glyphic" | "agent_cue" | "transition" | "technical_focus" | "emotional_focus"
  agentHints?: {
    sectionEmphasis: string
    wordCount: number
    estimatedReadTime: number
    containsQuestions: boolean
    containsCommands: boolean
    emotionalMarkers: string[]
    technicalMarkers: string[]
    personaRelevance?: number
  }
}

export interface NarrativeStructure {
  sections: {
    [key in AVENSection]: NarrativeSegment[]
  }
  glyphicMoments: NarrativeSegment[]
  agentCues: NarrativeSegment[]
  totalSegments: number
  analysisMetadata?: {
    personaContext?: string
    processingTimestamp: string
    agentClarityEnhancements: boolean
  }
}

/**
 * Processes text for narrative performance
 */
export class TextProcessor {
  /**
   * Analyzes the structure of a narrative text with enhanced agent clarity
   */
  public analyzeNarrativeStructure(text: string, personaContext?: string): NarrativeStructure {
    try {
      // Initialize enhanced structure
      const structure: NarrativeStructure = {
        sections: {
          [AVENSection.BREATH]: [],
          [AVENSection.VOICE]: [],
          [AVENSection.VISUAL_PRESENCE]: [],
        },
        glyphicMoments: [],
        agentCues: [],
        totalSegments: 0,
        analysisMetadata: {
          personaContext,
          processingTimestamp: new Date().toISOString(),
          agentClarityEnhancements: true,
        },
      }

      // Check if text is a string
      if (typeof text !== "string") {
        console.error("Text is not a string:", text)
        // Return empty structure with enhanced placeholders
        structure.sections[AVENSection.BREATH].push({
          id: "placeholder-breath",
          content: "Placeholder for Breath section",
          section: AVENSection.BREATH,
          type: "regular",
          agentHints: {
            sectionEmphasis: AVENSection.BREATH,
            wordCount: 4,
            estimatedReadTime: 0.02,
            containsQuestions: false,
            containsCommands: false,
            emotionalMarkers: [],
            technicalMarkers: [],
          },
        })
        structure.totalSegments = 1
        return structure
      }

      // Split text into sections based on markers
      const sections = this.splitIntoSections(text)

      // Process each section
      Object.entries(sections).forEach(([sectionName, content]) => {
        const section = sectionName as AVENSection

        // Split section content into enhanced segments
        const segments = this.splitIntoSegments(content, section, personaContext)

        // Add segments to structure
        structure.sections[section] = segments

        // Enhanced categorization
        const glyphicMoments = segments.filter((segment) => segment.type === "glyphic")
        const agentCues = segments.filter((segment) => segment.type === "agent_cue")
        
        structure.glyphicMoments.push(...glyphicMoments)
        structure.agentCues.push(...agentCues)

        // Update total segments count
        structure.totalSegments += segments.length
      })

      return structure
    } catch (error) {
      console.error("Error analyzing narrative structure:", error)

      // Return an enhanced error structure
      const errorStructure: NarrativeStructure = {
        sections: {
          [AVENSection.BREATH]: [
            {
              id: "error-breath",
              content: "Error processing narrative structure",
              section: AVENSection.BREATH,
              type: "regular",
              agentHints: {
                sectionEmphasis: AVENSection.BREATH,
                wordCount: 5,
                estimatedReadTime: 0.03,
                containsQuestions: false,
                containsCommands: false,
                emotionalMarkers: [],
                technicalMarkers: ["error"],
              },
            },
          ],
          [AVENSection.VOICE]: [],
          [AVENSection.VISUAL_PRESENCE]: [],
        },
        glyphicMoments: [],
        agentCues: [],
        totalSegments: 1,
        analysisMetadata: {
          processingTimestamp: new Date().toISOString(),
          agentClarityEnhancements: true,
        },
      }

      return errorStructure
    }
  }

  /**
   * Splits text into AVEN sections
   */
  private splitIntoSections(text: string): Record<AVENSection, string> {
    try {
      // Initialize with empty sections
      const sections: Record<AVENSection, string> = {
        [AVENSection.BREATH]: "",
        [AVENSection.VOICE]: "",
        [AVENSection.VISUAL_PRESENCE]: "",
      }

      // Look for explicit section markers (enhanced patterns)
      const breathMatch = text.match(/##?\s*(Breath|BREATH|breath)\s*\n([\s\S]*?)(?=##?\s*(Voice|VOICE|voice|Visual|VISUAL|visual)|$)/i)
      const voiceMatch = text.match(/##?\s*(Voice|VOICE|voice)\s*\n([\s\S]*?)(?=##?\s*(Breath|BREATH|breath|Visual|VISUAL|visual)|$)/i)
      const visualMatch = text.match(/##?\s*(Visual\s*Presence|VISUAL\s*PRESENCE|visual\s*presence)\s*\n([\s\S]*?)(?=##?\s*(Breath|BREATH|breath|Voice|VOICE|voice)|$)/i)

      // Extract content for each section if explicit headers found
      if (breathMatch && breathMatch[2]) {
        sections[AVENSection.BREATH] = breathMatch[2].trim()
      }

      if (voiceMatch && voiceMatch[2]) {
        sections[AVENSection.VOICE] = voiceMatch[2].trim()
      }

      if (visualMatch && visualMatch[2]) {
        sections[AVENSection.VISUAL_PRESENCE] = visualMatch[2].trim()
      }

      // If no explicit sections found, intelligently distribute content
      if (!breathMatch && !voiceMatch && !visualMatch) {
        console.log("No explicit AVEN sections found, distributing content intelligently")
        
        // Split text into paragraphs
        const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0)
        
        if (paragraphs.length === 0) {
          // Fallback: put all text in voice section for audio generation
          sections[AVENSection.VOICE] = text.trim()
        } else if (paragraphs.length === 1) {
          // Single paragraph: put in voice section
          sections[AVENSection.VOICE] = paragraphs[0].trim()
        } else if (paragraphs.length === 2) {
          // Two paragraphs: first in breath, second in voice
          sections[AVENSection.BREATH] = paragraphs[0].trim()
          sections[AVENSection.VOICE] = paragraphs[1].trim()
        } else {
          // Multiple paragraphs: distribute across all three sections
          const thirdSize = Math.ceil(paragraphs.length / 3)
          
          sections[AVENSection.BREATH] = paragraphs.slice(0, thirdSize).join('\n\n').trim()
          sections[AVENSection.VOICE] = paragraphs.slice(thirdSize, thirdSize * 2).join('\n\n').trim()
          sections[AVENSection.VISUAL_PRESENCE] = paragraphs.slice(thirdSize * 2).join('\n\n').trim()
        }
      }

      // Ensure at least one section has content for voice generation
      if (!sections[AVENSection.VOICE] && !sections[AVENSection.BREATH] && !sections[AVENSection.VISUAL_PRESENCE]) {
        console.warn("All sections empty, adding fallback content to voice section")
        sections[AVENSection.VOICE] = text.trim() || "Generated narrative content"
      }

      console.log("Section distribution:", {
        breath: sections[AVENSection.BREATH].length,
        voice: sections[AVENSection.VOICE].length,
        visual: sections[AVENSection.VISUAL_PRESENCE].length
      })

      return sections
    } catch (error) {
      console.error("Error splitting into sections:", error)

      // Return fallback with content in voice section for audio generation
      return {
        [AVENSection.BREATH]: "",
        [AVENSection.VOICE]: text.trim() || "Error processing text - fallback content",
        [AVENSection.VISUAL_PRESENCE]: "",
      }
    }
  }

  /**
   * Splits section content into enhanced segments with agent clarity
   */
  private splitIntoSegments(content: string, section: AVENSection, personaContext?: string): NarrativeSegment[] {
    try {
      if (!content) {
        return []
      }

      // Split by paragraphs or other meaningful units
      const paragraphs = content.split(/\n\s*\n/).filter((p) => p.trim().length > 0)

      return paragraphs.map((paragraph, index) => {
        // Enhanced classification
        const segmentType = this.classifySegment(paragraph, personaContext)
        const agentHints = this.extractAgentHints(paragraph, section, personaContext)

        return {
          id: `${section.toLowerCase()}-${index}`,
          content: paragraph.trim(),
          section,
          type: segmentType,
          agentHints,
        }
      })
    } catch (error) {
      console.error(`Error splitting section ${section} into segments:`, error)

      // Return a single enhanced error segment
      return [
        {
          id: `${section.toLowerCase()}-error`,
          content: "Error processing section",
          section,
          type: "regular",
          agentHints: {
            sectionEmphasis: section,
            wordCount: 3,
            estimatedReadTime: 0.02,
            containsQuestions: false,
            containsCommands: false,
            emotionalMarkers: [],
            technicalMarkers: ["error"],
          },
        },
      ]
    }
  }

  /**
   * Enhanced segment classification for agent clarity
   */
  private classifySegment(paragraph: string, personaContext?: string): "regular" | "glyphic" | "agent_cue" | "transition" | "technical_focus" | "emotional_focus" {
    const paragraphLower = paragraph.toLowerCase()

    // Agent cue patterns (enhanced)
    const agentPatterns = [
      /\[agent[:\s]/i,  // [agent: instruction]
      /\{persona[:\s]/i,  // {persona: hint}
      /<voice[:\s]/i,   // <voice: guidance>
      /@\w+/,          // @persona
      /#agent/i,        // #agent directive
    ]

    // Glyphic moment patterns (enhanced)
    const glyphicPatterns = [
      /\*\*.*?\*\*/,   // **bold**
      /_.*?_/,         // _italic_
      /`.*?`/,         // `code`
      /!\[.*?\]/,      // ![image]
      />\s/,           // > blockquote
      /#{1,6}\s/,      // # headers
    ]

    // Transition patterns
    const transitionPatterns = [
      /\.\.\.+/,       // ellipsis
      /---+/,          // horizontal rule
      /~~~+/,          // section break
      /\*\*\*+/,       // asterisk break
    ]

    // Check for agent cues first
    for (const pattern of agentPatterns) {
      if (pattern.test(paragraph)) {
        return "agent_cue"
      }
    }

    // Check for transitions
    for (const pattern of transitionPatterns) {
      if (pattern.test(paragraph)) {
        return "transition"
      }
    }

    // Check for glyphic moments
    for (const pattern of glyphicPatterns) {
      if (pattern.test(paragraph)) {
        return "glyphic"
      }
    }

    // Enhanced persona-specific classification
    if (personaContext) {
      const personaLower = personaContext.toLowerCase()
      if (["technical", "code", "system"].some(word => paragraphLower.includes(word)) && personaLower.includes("tech")) {
        return "technical_focus"
      } else if (["feel", "emotion", "heart"].some(word => paragraphLower.includes(word)) && personaLower.includes("emotion")) {
        return "emotional_focus"
      }
    }

    return "regular"
  }

  /**
   * Extract enhanced agent hints for better understanding
   */
  private extractAgentHints(paragraph: string, section: AVENSection, personaContext?: string) {
    const words = paragraph.split(/\s+/)
    const paragraphLower = paragraph.toLowerCase()
    
    const emotionalWords = ["feel", "emotion", "heart", "soul", "love", "joy", "sad", "angry", "peaceful"]
    const technicalWords = ["system", "code", "algorithm", "process", "data", "function", "method", "api"]
    const commandWords = ["must", "should", "need", "require"]

    const hints = {
      sectionEmphasis: section,
      wordCount: words.length,
      estimatedReadTime: words.length / 180, // ~180 WPM average
      containsQuestions: paragraph.includes("?"),
      containsCommands: commandWords.some(word => paragraphLower.includes(word)),
      emotionalMarkers: emotionalWords.filter(word => paragraphLower.includes(word)),
      technicalMarkers: technicalWords.filter(word => paragraphLower.includes(word)),
    }

    // Add persona relevance if context provided
    if (personaContext) {
      const paragraphWords = new Set(paragraphLower.split(/\s+/))
      const personaWords = new Set(personaContext.toLowerCase().split(/\s+/))
      const overlap = [...paragraphWords].filter(word => personaWords.has(word)).length
      hints.personaRelevance = personaWords.size > 0 ? Math.min(overlap / personaWords.size, 1.0) : 0.5
    }

    return hints
  }
}
