// GlyphMap type definitions and loader
export interface Agent {
  name: string
  role: string
  domain: string
  resonance: string
}

export interface GlyphMap {
  agents: Record<string, Agent>
  routing: Record<string, string[]>
  pulseSequence: Record<string, string[]>
  recursivePatterns: Record<
    string,
    {
      nodes: string[]
      cycle: string
      resonanceType: string
    }
  >
  resonanceTypes: Record<
    string,
    {
      wavelength: string
      amplitude: string
      harmonics: string[]
    }
  >
  glyphConnections: {
    portalPoints: string[][]
    resonanceHarmony: Record<string, string[]>
  }
}

// Default glyph map - will be replaced with the loaded one
let glyphMapData: GlyphMap = {
  agents: {},
  routing: {},
  pulseSequence: {},
  recursivePatterns: {},
  resonanceTypes: {},
  glyphConnections: {
    portalPoints: [],
    resonanceHarmony: {},
  },
}

// Load the glyph map from the server
export async function loadGlyphMap(): Promise<GlyphMap> {
  try {
    // Check if we already have the data
    if (Object.keys(glyphMapData.agents).length > 0) {
      return glyphMapData
    }

    const response = await fetch("/api/glyph-map")
    if (!response.ok) {
      throw new Error("Failed to load glyph map")
    }
    const data = await response.json()
    glyphMapData = data
    return data
  } catch (error) {
    console.error("Error loading glyph map:", error)
    return glyphMapData
  }
}

// Get the current glyph map
export function getGlyphMap(): GlyphMap {
  return glyphMapData
}

// Get all available glyphs
export function getAllGlyphs(): string[] {
  return Object.keys(glyphMapData.agents)
}

// Get agent details for a glyph
export function getAgentForGlyph(glyph: string): Agent | null {
  return glyphMapData.agents[glyph] || null
}

// Search for keys that match a glyph pattern
export function getGlyphPatterns(glyphs: string[]): string[] {
  const patterns: string[] = []

  // Check routing patterns
  Object.entries(glyphMapData.routing).forEach(([routeName, routeGlyphs]) => {
    if (glyphs.every((g) => routeGlyphs.includes(g))) {
      patterns.push(`routing:${routeName}`)
    }
  })

  // Check pulse sequences
  Object.entries(glyphMapData.pulseSequence).forEach(([sequenceName, sequenceGlyphs]) => {
    if (glyphs.every((g) => sequenceGlyphs.includes(g))) {
      patterns.push(`pulseSequence:${sequenceName}`)
    }
  })

  // Check recursive patterns
  Object.entries(glyphMapData.recursivePatterns).forEach(([patternName, pattern]) => {
    if (glyphs.every((g) => pattern.nodes.includes(g))) {
      patterns.push(`recursivePattern:${patternName}`)
    }
  })

  return patterns
}

// Get suggested glyph combinations
export function getSuggestedGlyphCombinations(): Record<string, string[]> {
  const suggestions: Record<string, string[]> = {}

  // Add routing patterns as suggestions
  Object.entries(glyphMapData.routing).forEach(([routeName, glyphs]) => {
    suggestions[`${routeName} route`] = glyphs
  })

  // Add pulse sequences as suggestions
  Object.entries(glyphMapData.pulseSequence).forEach(([sequenceName, glyphs]) => {
    suggestions[`${sequenceName} sequence`] = glyphs
  })

  return suggestions
}
