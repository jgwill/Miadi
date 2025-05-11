"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Info, X } from "lucide-react"
import { getAllGlyphs, getAgentForGlyph, loadGlyphMap } from "@/lib/glyph-map"

interface GlyphSelectorProps {
  onGlyphSelect?: (glyphs: string[]) => void
  initialGlyphs?: string[]
}

export function GlyphSelector({ onGlyphSelect, initialGlyphs = [] }: GlyphSelectorProps) {
  const [availableGlyphs, setAvailableGlyphs] = useState<string[]>([])
  const [selectedGlyphs, setSelectedGlyphs] = useState<string[]>(initialGlyphs)
  const [isLoading, setIsLoading] = useState(true)
  const [touchStartY, setTouchStartY] = useState<number | null>(null)
  const [activeTooltip, setActiveTooltip] = useState<string | null>(null)
  const tooltipRef = useRef<HTMLDivElement>(null)
  const router = useRouter()

  // Load glyphs on component mount
  useEffect(() => {
    async function loadGlyphs() {
      setIsLoading(true)
      await loadGlyphMap()
      setAvailableGlyphs(getAllGlyphs())
      setIsLoading(false)
    }

    loadGlyphs()
  }, [])

  // Close tooltip when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (tooltipRef.current && !tooltipRef.current.contains(event.target as Node)) {
        setActiveTooltip(null)
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [])

  // Handle glyph click
  const handleGlyphClick = (glyph: string, event: React.MouseEvent) => {
    event.preventDefault()

    // If CTRL key is pressed, search immediately
    if (event.ctrlKey) {
      const newGlyphs = [...selectedGlyphs, glyph]
      setSelectedGlyphs(newGlyphs)
      handleSearch(newGlyphs)
      return
    }

    // Otherwise, add to selection
    setSelectedGlyphs((prev) => {
      const newGlyphs = prev.includes(glyph)
        ? prev.filter((g) => g !== glyph) // Remove if already selected
        : [...prev, glyph] // Add if not selected

      if (onGlyphSelect) {
        onGlyphSelect(newGlyphs)
      }

      return newGlyphs
    })
  }

  // Handle touch start for mobile drag detection
  const handleTouchStart = (glyph: string, event: React.TouchEvent) => {
    setTouchStartY(event.touches[0].clientY)
  }

  // Handle touch move for mobile drag detection
  const handleTouchMove = (glyph: string, event: React.TouchEvent) => {
    if (touchStartY === null) return

    const touchY = event.touches[0].clientY
    const deltaY = touchY - touchStartY

    // If dragged down more than 30px, trigger search
    if (deltaY > 30) {
      setTouchStartY(null)
      const newGlyphs = [...selectedGlyphs, glyph]
      setSelectedGlyphs(newGlyphs)
      handleSearch(newGlyphs)
    }
  }

  // Handle touch end
  const handleTouchEnd = () => {
    setTouchStartY(null)
  }

  // Handle search button click
  const handleSearchClick = () => {
    handleSearch(selectedGlyphs)
  }

  // Handle search
  const handleSearch = (glyphs: string[]) => {
    if (glyphs.length === 0) return

    // Create search query from glyphs
    const glyphQuery = glyphs.join("")
    router.push(`/c/${encodeURIComponent(glyphQuery)}`)
  }

  // Clear selected glyphs
  const clearSelection = () => {
    setSelectedGlyphs([])
    if (onGlyphSelect) {
      onGlyphSelect([])
    }
  }

  // Toggle tooltip
  const toggleTooltip = (glyph: string, event: React.MouseEvent) => {
    event.stopPropagation()
    setActiveTooltip(activeTooltip === glyph ? null : glyph)
  }

  return (
    <div className="w-full">
      <div className="mb-4">
        <div className="flex flex-wrap gap-2 mb-2 min-h-[40px] p-2 border border-gray-200 dark:border-gray-700 rounded-md">
          {selectedGlyphs.length > 0 ? (
            selectedGlyphs.map((glyph, index) => (
              <button
                key={`selected-${index}`}
                onClick={() => {
                  setSelectedGlyphs((prev) => prev.filter((g) => g !== glyph))
                  if (onGlyphSelect) {
                    onGlyphSelect(selectedGlyphs.filter((g) => g !== glyph))
                  }
                }}
                className="flex items-center gap-1 px-2 py-1 bg-blue-600 dark:bg-blue-700 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600"
                title={getAgentForGlyph(glyph)?.name || glyph}
              >
                <span className="text-lg">{glyph}</span>
                <X size={14} />
              </button>
            ))
          ) : (
            <div className="text-sm text-gray-500 dark:text-gray-400">Select glyphs below or type in search box</div>
          )}

          {selectedGlyphs.length > 0 && (
            <button
              onClick={clearSelection}
              className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600"
            >
              Clear
            </button>
          )}
        </div>

        {selectedGlyphs.length > 0 && (
          <button
            onClick={handleSearchClick}
            className="w-full px-3 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
          >
            Search with Selected Glyphs
          </button>
        )}
      </div>

      <div className="p-3 bg-gray-100 dark:bg-gray-800 rounded-lg">
        <h3 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Available Glyphs</h3>

        {isLoading ? (
          <div className="flex justify-center py-4">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500"></div>
          </div>
        ) : (
          <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-2">
            {availableGlyphs.map((glyph) => {
              const agent = getAgentForGlyph(glyph)
              const isSelected = selectedGlyphs.includes(glyph)

              return (
                <div key={glyph} className="relative">
                  <button
                    onClick={(e) => handleGlyphClick(glyph, e)}
                    onTouchStart={(e) => handleTouchStart(glyph, e)}
                    onTouchMove={(e) => handleTouchMove(glyph, e)}
                    onTouchEnd={handleTouchEnd}
                    className={`flex items-center justify-center p-2 rounded-md text-xl transition-colors w-full ${
                      isSelected
                        ? "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 border-2 border-blue-500"
                        : "bg-white dark:bg-gray-700 hover:bg-gray-100 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200"
                    }`}
                  >
                    {glyph}
                  </button>

                  <button
                    onClick={(e) => toggleTooltip(glyph, e)}
                    className="absolute top-0 right-0 -mt-1 -mr-1 bg-gray-200 dark:bg-gray-600 rounded-full p-0.5 text-gray-600 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-500"
                    aria-label="Info"
                  >
                    <Info size={12} />
                  </button>

                  {activeTooltip === glyph && agent && (
                    <div
                      ref={tooltipRef}
                      className="absolute z-10 w-48 p-2 mt-1 bg-white dark:bg-gray-800 rounded-md shadow-lg border border-gray-200 dark:border-gray-700 text-left"
                      style={{ top: "100%", left: "50%", transform: "translateX(-50%)" }}
                    >
                      <div className="font-medium text-gray-900 dark:text-white">{agent.name}</div>
                      <div className="text-sm text-gray-600 dark:text-gray-300">{agent.role}</div>
                      <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">{agent.domain}</div>
                      <div className="text-xs italic text-gray-500 dark:text-gray-400 mt-1">{agent.resonance}</div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        <div className="mt-3 text-xs text-gray-500 dark:text-gray-400">
          <p>Tip: Hold CTRL and click a glyph to search immediately</p>
          <p>Mobile: Drag down on a glyph to search</p>
        </div>
      </div>
    </div>
  )
}
