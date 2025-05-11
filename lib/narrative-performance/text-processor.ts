// Import the AVENSection enum from the route file
import { AVENSection } from "@/app/api/narrative-performance/route"

export interface NarrativeSegment {
  id: string
  content: string
  section: AVENSection
  type: "regular" | "glyphic"
}

export interface NarrativeStructure {
  sections: {
    [key in AVENSection]: NarrativeSegment[]
  }
  glyphicMoments: NarrativeSegment[]
  totalSegments: number
}

/**
 * Processes text for narrative performance
 */
export class TextProcessor {
  /**
   * Analyzes the structure of a narrative text
   */
  public analyzeNarrativeStructure(text: string): NarrativeStructure {
    try {
      // Initialize structure
      const structure: NarrativeStructure = {
        sections: {
          [AVENSection.BREATH]: [],
          [AVENSection.VOICE]: [],
          [AVENSection.VISUAL_PRESENCE]: [],
        },
        glyphicMoments: [],
        totalSegments: 0,
      }

      // Check if text is a string
      if (typeof text !== "string") {
        console.error("Text is not a string:", text)
        // Return empty structure with placeholders
        structure.sections[AVENSection.BREATH].push({
          id: "placeholder-breath",
          content: "Placeholder for Breath section",
          section: AVENSection.BREATH,
          type: "regular",
        })
        structure.totalSegments = 1
        return structure
      }

      // Split text into sections based on markers
      const sections = this.splitIntoSections(text)

      // Process each section
      Object.entries(sections).forEach(([sectionName, content]) => {
        const section = sectionName as AVENSection

        // Split section content into segments
        const segments = this.splitIntoSegments(content, section)

        // Add segments to structure
        structure.sections[section] = segments

        // Identify glyphic moments
        const glyphicMoments = segments.filter((segment) => segment.type === "glyphic")
        structure.glyphicMoments.push(...glyphicMoments)

        // Update total segments count
        structure.totalSegments += segments.length
      })

      return structure
    } catch (error) {
      console.error("Error analyzing narrative structure:", error)

      // Return a basic structure with an error message
      const errorStructure: NarrativeStructure = {
        sections: {
          [AVENSection.BREATH]: [
            {
              id: "error-breath",
              content: "Error processing narrative structure",
              section: AVENSection.BREATH,
              type: "regular",
            },
          ],
          [AVENSection.VOICE]: [],
          [AVENSection.VISUAL_PRESENCE]: [],
        },
        glyphicMoments: [],
        totalSegments: 1,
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

      // Look for section markers
      const breathMatch = text.match(/## Breath\s*\n([\s\S]*?)(?=## Voice|## Visual Presence|$)/i)
      const voiceMatch = text.match(/## Voice\s*\n([\s\S]*?)(?=## Breath|## Visual Presence|$)/i)
      const visualMatch = text.match(/## Visual Presence\s*\n([\s\S]*?)(?=## Breath|## Voice|$)/i)

      // Extract content for each section
      if (breathMatch && breathMatch[1]) {
        sections[AVENSection.BREATH] = breathMatch[1].trim()
      }

      if (voiceMatch && voiceMatch[1]) {
        sections[AVENSection.VOICE] = voiceMatch[1].trim()
      }

      if (visualMatch && visualMatch[1]) {
        sections[AVENSection.VISUAL_PRESENCE] = visualMatch[1].trim()
      }

      // If no sections found, put all content in BREATH section
      if (!breathMatch && !voiceMatch && !visualMatch) {
        sections[AVENSection.BREATH] = text.trim()
      }

      return sections
    } catch (error) {
      console.error("Error splitting into sections:", error)

      // Return empty sections
      return {
        [AVENSection.BREATH]: "Error processing text",
        [AVENSection.VOICE]: "",
        [AVENSection.VISUAL_PRESENCE]: "",
      }
    }
  }

  /**
   * Splits section content into segments
   */
  private splitIntoSegments(content: string, section: AVENSection): NarrativeSegment[] {
    try {
      if (!content) {
        return []
      }

      // Split by paragraphs or other meaningful units
      const paragraphs = content.split(/\n\s*\n/).filter((p) => p.trim().length > 0)

      return paragraphs.map((paragraph, index) => {
        // Check if this is a glyphic moment (contains special markers or formatting)
        const isGlyphic = this.isGlyphicMoment(paragraph)

        return {
          id: `${section.toLowerCase()}-${index}`,
          content: paragraph.trim(),
          section,
          type: isGlyphic ? "glyphic" : "regular",
        }
      })
    } catch (error) {
      console.error(`Error splitting section ${section} into segments:`, error)

      // Return a single error segment
      return [
        {
          id: `${section.toLowerCase()}-error`,
          content: "Error processing section",
          section,
          type: "regular",
        },
      ]
    }
  }

  /**
   * Determines if a paragraph represents a glyphic moment
   */
  private isGlyphicMoment(paragraph: string): boolean {
    // Look for indicators of glyphic moments
    // This could be special formatting, symbols, or keywords
    return (
      paragraph.includes("**") || // Bold text
      paragraph.includes("*") || // Italic text
      paragraph.includes("_") || // Underlined text
      paragraph.includes(">") || // Blockquote
      /!\[.*?\]/.test(paragraph) // Image reference
    )
  }
}
