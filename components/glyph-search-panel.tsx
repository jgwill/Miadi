"use client"

import type React from "react"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronDown, ChevronUp, Search } from "lucide-react"

interface GlyphSearchPanelProps {
  className?: string
}

export function GlyphSearchPanel({ className }: GlyphSearchPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false)
  const [searchTerm, setSearchTerm] = useState("")
  const [selectedGlyphs, setSelectedGlyphs] = useState<string[]>([])
  const router = useRouter()

  // Available glyphs from the GlyphMap
  const availableGlyphs = ["🧠", "🌸", "🎵", "🌿", "🎨", "⚔️", "🛡️", "🔮", "🌊", "🦉", "💧", "🌀", "🔥"]

  const handleGlyphClick = (glyph: string, event: React.MouseEvent) => {
    event.preventDefault()

    // If CTRL key is pressed, search immediately
    if (event.ctrlKey) {
      const newGlyphs = [...selectedGlyphs, glyph]
      setSelectedGlyphs(newGlyphs)
      handleSearch(newGlyphs.join(""))
      return
    }

    // Otherwise, add to selection
    setSelectedGlyphs((prev) => {
      const newGlyphs = prev.includes(glyph)
        ? prev.filter((g) => g !== glyph) // Remove if already selected
        : [...prev, glyph] // Add if not selected

      setSearchTerm(newGlyphs.join(""))
      return newGlyphs
    })
  }

  const handleSearch = (term: string) => {
    if (term.trim()) {
      router.push(`/c/${encodeURIComponent(term.trim())}`)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    handleSearch(searchTerm)
  }

  const clearSelection = () => {
    setSelectedGlyphs([])
    setSearchTerm("")
  }

  return (
    <div
      className={`bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 ${className}`}
    >
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between p-3 text-left text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 rounded-t-lg"
      >
        <span className="font-medium">Glyph Search</span>
        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>

      {isExpanded && (
        <div className="p-3 border-t border-gray-200 dark:border-gray-700">
          <form onSubmit={handleSubmit} className="mb-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full border border-gray-300 dark:border-gray-700 rounded-md pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
                  placeholder="Enter glyphs or type search term"
                />
                <Search
                  className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500"
                  size={18}
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600"
              >
                Search
              </button>
            </div>
          </form>

          <div className="mb-3">
            <div className="flex flex-wrap gap-2 mb-2 min-h-[40px] p-2 border border-gray-200 dark:border-gray-700 rounded-md">
              {selectedGlyphs.length > 0 ? (
                <>
                  {selectedGlyphs.map((glyph, index) => (
                    <button
                      key={`selected-${index}`}
                      onClick={() => {
                        setSelectedGlyphs((prev) => {
                          const newGlyphs = prev.filter((g) => g !== glyph)
                          setSearchTerm(newGlyphs.join(""))
                          return newGlyphs
                        })
                      }}
                      className="flex items-center gap-1 px-2 py-1 bg-blue-600 dark:bg-blue-700 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600"
                    >
                      <span>{glyph}</span>
                      <span className="text-xs">×</span>
                    </button>
                  ))}
                  <button
                    onClick={clearSelection}
                    className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600"
                  >
                    Clear
                  </button>
                </>
              ) : (
                <div className="text-sm text-gray-500 dark:text-gray-400">
                  Select glyphs below or type in search box
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-7 sm:grid-cols-9 md:grid-cols-13 gap-1">
            {availableGlyphs.map((glyph) => {
              const isSelected = selectedGlyphs.includes(glyph)
              return (
                <button
                  key={glyph}
                  onClick={(e) => handleGlyphClick(glyph, e)}
                  className={`flex items-center justify-center p-2 rounded-md text-xl transition-colors ${
                    isSelected
                      ? "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 border border-blue-500"
                      : "bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200"
                  }`}
                  title={`Click to ${isSelected ? "remove" : "add"} ${glyph}`}
                >
                  {glyph}
                </button>
              )
            })}
          </div>

          <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            <p>Tip: Hold CTRL and click a glyph to search immediately</p>
          </div>
        </div>
      )}
    </div>
  )
}
