"use client"

import { useState, useEffect } from "react"
import { loadGlyphMap, getSuggestedGlyphCombinations } from "@/lib/glyph-map"

interface GlyphSuggestionsProps {
  onSelectSuggestion: (glyphs: string[]) => void
}

export function GlyphSuggestions({ onSelectSuggestion }: GlyphSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<Record<string, string[]>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isExpanded, setIsExpanded] = useState(false)

  useEffect(() => {
    async function loadSuggestions() {
      setIsLoading(true)
      await loadGlyphMap()
      const suggestedCombinations = getSuggestedGlyphCombinations()
      setSuggestions(suggestedCombinations)
      setIsLoading(false)
    }

    loadSuggestions()
  }, [])

  if (isLoading) {
    return (
      <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
        <div className="flex justify-center py-2">
          <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
        </div>
      </div>
    )
  }

  const suggestionEntries = Object.entries(suggestions)
  const displayedSuggestions = isExpanded ? suggestionEntries : suggestionEntries.slice(0, 3)

  return (
    <div className="mt-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700">
      <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Suggested Glyph Combinations</h3>

      <div className="space-y-2">
        {displayedSuggestions.map(([name, glyphs]) => (
          <button
            key={name}
            onClick={() => onSelectSuggestion(glyphs)}
            className="w-full p-2 text-left bg-white dark:bg-gray-700 rounded border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
          >
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">{name}</span>
              <span className="text-lg">{glyphs.join(" ")}</span>
            </div>
          </button>
        ))}
      </div>

      {suggestionEntries.length > 3 && (
        <button
          onClick={() => setIsExpanded(!isExpanded)}
          className="mt-2 w-full text-center text-sm text-blue-600 dark:text-blue-400 hover:underline"
        >
          {isExpanded ? "Show Less" : `Show ${suggestionEntries.length - 3} More`}
        </button>
      )}
    </div>
  )
}
