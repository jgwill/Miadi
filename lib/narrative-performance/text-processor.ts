import { AVENSection } from "@/app/api/narrative-performance/route"

// Interface for processed text segment
export interface TextSegment {
  id: string
  text: string
  section: AVENSection
  emotionalMarkers: string[]
  isGlyphicMoment: boolean
  timing: {
    duration: number // Estimated duration in ms
    pauseBefore: number // Pause before segment in ms
    pauseAfter: number // Pause after segment in ms
  }
  metadata: Record<string, any>
}

// Interface for narrative structure
export interface NarrativeStructure {
  title: string
  sections: {
    [AVENSection.BREATH]: TextSegment[]
    [AVENSection.VOICE]: TextSegment[]
    [AVENSection.VISUAL_PRESENCE]: TextSegment[]
  }
  glyphicMoments: TextSegment[]
  totalSegments: number
  estimatedDuration: number // In ms
}

/**
 * Processes narrative text into structured segments for performance
 */
export class TextProcessor {
  /**
   * Analyzes narrative text to identify AVEN sections and segment content
   */
  public analyzeNarrativeStructure(content: string): NarrativeStructure {
    // Initialize structure
    const structure: NarrativeStructure = {
      title: this.extractTitle(content),
      sections: {
        [AVENSection.BREATH]: [],
        [AVENSection.VOICE]: [],
        [AVENSection.VISUAL_PRESENCE]: [],
      },
      glyphicMoments: [],
      totalSegments: 0,
      estimatedDuration: 0,
    }

    // Split content into sections
    const sections = this.splitIntoSections(content)

    // Process each section
    let totalDuration = 0
    let segmentCount = 0

    for (const [sectionType, sectionContent] of Object.entries(sections)) {
      const segments = this.segmentText(sectionContent, sectionType as AVENSection)

      structure.sections[sectionType as AVENSection] = segments

      // Identify glyphic moments
      const glyphicMoments = segments.filter((segment) => segment.isGlyphicMoment)
      structure.glyphicMoments.push(...glyphicMoments)

      // Update totals
      segmentCount += segments.length
      totalDuration += segments.reduce((sum, segment) => sum + segment.timing.duration, 0)
    }

    structure.totalSegments = segmentCount
    structure.estimatedDuration = totalDuration

    return structure
  }

  /**
   * Extracts the title from the narrative content
   */
  private extractTitle(content: string): string {
    // Look for a title in the first few lines
    const lines = content.split("\n").slice(0, 5)

    for (const line of lines) {
      // Check for markdown title format
      if (line.startsWith("# ")) {
        return line.substring(2).trim()
      }
    }

    // Default title if none found
    return "Untitled Narrative"
  }

  /**
   * Splits narrative content into AVEN sections
   */
  private splitIntoSections(content: string): Record<AVENSection, string> {
    const sections: Record<AVENSection, string> = {
      [AVENSection.BREATH]: "",
      [AVENSection.VOICE]: "",
      [AVENSection.VISUAL_PRESENCE]: "",
    }

    // Look for section headers
    const breathMatch = content.match(/## Breath[\s\S]*?(?=## Voice|## Visual Presence|$)/)
    const voiceMatch = content.match(/## Voice[\s\S]*?(?=## Visual Presence|$)/)
    const visualMatch = content.match(/## Visual Presence[\s\S]*?$/)

    if (breathMatch) sections[AVENSection.BREATH] = breathMatch[0].trim()
    if (voiceMatch) sections[AVENSection.VOICE] = voiceMatch[0].trim()
    if (visualMatch) sections[AVENSection.VISUAL_PRESENCE] = visualMatch[0].trim()

    // If no sections found, treat entire content as Voice section
    if (!breathMatch && !voiceMatch && !visualMatch) {
      sections[AVENSection.VOICE] = content
    }

    return sections
  }

  /**
   * Segments text into performable units
   */
  private segmentText(text: string, section: AVENSection): TextSegment[] {
    const segments: TextSegment[] = []

    // Remove section header
    const contentWithoutHeader = text.replace(/^## [^\n]+\n/, "")

    // Split into paragraphs
    const paragraphs = contentWithoutHeader.split(/\n\s*\n/)

    for (let i = 0; i < paragraphs.length; i++) {
      const paragraph = paragraphs[i].trim()
      if (!paragraph) continue

      // Create segment
      const segment: TextSegment = {
        id: `${section}-${i}`,
        text: paragraph,
        section,
        emotionalMarkers: this.detectEmotionalMarkers(paragraph),
        isGlyphicMoment: this.isGlyphicMoment(paragraph),
        timing: this.calculateTiming(paragraph, section),
        metadata: {},
      }

      segments.push(segment)
    }

    return segments
  }

  /**
   * Detects emotional markers in text
   */
  private detectEmotionalMarkers(text: string): string[] {
    const markers: string[] = []

    // Simple emotion word detection
    const emotionWords = [
      "joy",
      "happy",
      "sad",
      "angry",
      "fear",
      "surprise",
      "disgust",
      "love",
      "hate",
      "excitement",
      "calm",
      "peace",
      "tension",
      "anxiety",
    ]

    for (const emotion of emotionWords) {
      if (text.toLowerCase().includes(emotion)) {
        markers.push(emotion)
      }
    }

    // Detect emphasis
    if (text.includes("**") || text.includes("__")) {
      markers.push("emphasis")
    }

    // Detect questions
    if (text.includes("?")) {
      markers.push("question")
    }

    return markers
  }

  /**
   * Determines if a text segment is a glyphic moment
   */
  private isGlyphicMoment(text: string): boolean {
    // Check for code blocks
    if (text.includes("```")) return true

    // Check for special formatting patterns
    if (text.match(/\[\[.*?\]\]/)) return true

    // Check for symbolic language
    if (text.match(/[^\w\s]{3,}/)) return true

    return false
  }

  /**
   * Calculates timing parameters for a text segment
   */
  private calculateTiming(text: string, section: AVENSection): TextSegment["timing"] {
    // Calculate reading time (average reading speed: 200 words per minute)
    const wordCount = text.split(/\s+/).length
    const readingTimeMs = (wordCount / 200) * 60 * 1000

    // Adjust timing based on section
    let pauseBefore = 300
    let pauseAfter = 500

    switch (section) {
      case AVENSection.BREATH:
        pauseBefore = 800
        pauseAfter = 1200
        break
      case AVENSection.VOICE:
        pauseBefore = 500
        pauseAfter = 800
        break
      case AVENSection.VISUAL_PRESENCE:
        pauseBefore = 600
        pauseAfter = 1000
        break
    }

    return {
      duration: readingTimeMs,
      pauseBefore,
      pauseAfter,
    }
  }
}
