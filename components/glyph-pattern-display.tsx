"use client"

import { useState, useEffect } from "react"
import { loadGlyphMap, getGlyphPatterns } from "@/lib/glyph-map"

interface GlyphPatternDisplayProps {
  glyphs: string[]
}

export function GlyphPatternDisplay({ glyphs }: GlyphPatternDisplayProps) {
  const [patterns, setPatterns] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadPatterns() {
      setIsLoading(true)
      await loadGlyphMap()
      const foundPatterns = getGlyphPatterns(glyphs)
      setPatterns(foundPatterns)
      setIsLoading(false)
    }

    if (glyphs.length > 0) {
      loadPatterns()
    } else {
      setPatterns([])
      setIsLoading(false)
    }
  }, [glyphs])

  if (glyphs.length === 0) {
    return null
  }

  return (
    <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
      <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
        Glyph Patterns {isLoading && <span className="ml-2 animate-pulse">Loading...</span>}
      </h3>

      {!isLoading && patterns.length === 0 && (
        <p className="text-sm text-gray-500 dark:text-gray-400">No patterns found for these glyphs.</p>
      )}

      {!isLoading && patterns.length > 0 && (
        <div className="space-y-2">
          {patterns.map((pattern, index) => {
            const [type, name] = pattern.split(":")
            return (
              <div
                key={index}
                className="p-2 bg-white dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600"
              >
                <div className="text-sm font-medium text-gray-800 dark:text-gray-200">{name}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">
                  {type === "routing" && "Routing Pattern"}
                  {type === "pulseSequence" && "Pulse Sequence"}
                  {type === "recursivePattern" && "Recursive Pattern"}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
