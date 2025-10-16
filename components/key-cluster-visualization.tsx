"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Search, X, ZoomIn, ZoomOut, Eye, Check, Key } from "lucide-react"
import { KeyContentViewer } from "@/components/key-navigation/key-content-viewer"
import { AuthTokenInput } from "@/components/auth-token-input"

interface KeyPart {
  prefix: string
  suffix: string
  fullKey: string
}

interface KeyClusterVisualizationProps {
  term: string
  keys: string[]
}

export function KeyClusterVisualization({ term, keys }: KeyClusterVisualizationProps) {
  const router = useRouter()
  const [searchTerm, setSearchTerm] = useState(term)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [filteredKeys, setFilteredKeys] = useState<KeyPart[]>([])
  const containerRef = useRef<HTMLDivElement>(null)
  const [viewingKey, setViewingKey] = useState<string | null>(null)
  const [viewingKeyIndex, setViewingKeyIndex] = useState<number>(-1)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  // Process keys to split them into prefix and suffix based on the search term
  useEffect(() => {
    const processedKeys = keys
      .filter((key) => key.toLowerCase().includes(term.toLowerCase()))
      .map((key) => {
        const lowerKey = key.toLowerCase()
        const lowerTerm = term.toLowerCase()
        const termIndex = lowerKey.indexOf(lowerTerm)

        return {
          prefix: key.substring(0, termIndex),
          suffix: key.substring(termIndex + term.length),
          fullKey: key,
        }
      })
      .sort((a, b) => {
        // Sort by prefix length first, then by suffix length
        if (a.prefix.length !== b.prefix.length) {
          return a.prefix.length - b.prefix.length
        }
        return a.suffix.length - b.suffix.length
      })

    setFilteredKeys(processedKeys)
  }, [keys, term])

  // Handle search form submission
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (searchTerm.trim()) {
      router.push(`/c/${encodeURIComponent(searchTerm.trim())}`)
    }
  }

  // Handle zoom in
  const zoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.25, 2))
  }

  // Handle zoom out
  const zoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.25, 0.5))
  }

  // Handle key click
  const handleKeyClick = (key: string) => {
    // Determine the key type and navigate to the appropriate page
    if (key.startsWith("redstones:")) {
      const cleanKey = key.substring("redstones:".length)
      router.push(`/redstones/${encodeURIComponent(cleanKey)}`)
    } else if (key.startsWith("lattices:")) {
      const cleanKey = key.substring("lattices:".length)
      router.push(`/lattices/${encodeURIComponent(cleanKey)}`)
    } else if (key.startsWith("lattice:")) {
      const cleanKey = key.substring("lattice:".length)
      router.push(`/lattice/${encodeURIComponent(cleanKey)}`)
    }
  }

  // Handle view content click
  const handleViewContent = (e: React.MouseEvent, key: string) => {
    e.stopPropagation() // Prevent triggering the parent button's onClick
    const keyIndex = filteredKeys.findIndex((k) => k.fullKey === key)
    setViewingKeyIndex(keyIndex)
    setViewingKey(key)
  }

  // Handle copy key to clipboard
  const handleCopyKey = (e: React.MouseEvent, key: string) => {
    e.stopPropagation() // Prevent triggering the parent button's onClick
    navigator.clipboard.writeText(key)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 2000)
  }

  // Handle navigation between keys
  const navigateToKey = (direction: "prev" | "next") => {
    if (filteredKeys.length === 0) return

    let newIndex = viewingKeyIndex

    if (direction === "prev") {
      newIndex = newIndex > 0 ? newIndex - 1 : filteredKeys.length - 1
    } else {
      newIndex = newIndex < filteredKeys.length - 1 ? newIndex + 1 : 0
    }

    setViewingKeyIndex(newIndex)
    setViewingKey(filteredKeys[newIndex].fullKey)
  }

  // Handle closing the key content overlay
  const handleCloseOverlay = () => {
    setViewingKey(null)
    setViewingKeyIndex(-1)
  }

  // Determine key type for styling
  const getKeyTypeClass = (key: string) => {
    if (key.startsWith("redstones:")) {
      return "bg-red-100 dark:bg-red-900/30 border-red-200 dark:border-red-800/50 hover:bg-red-200 dark:hover:bg-red-800/50"
    } else if (key.startsWith("lattices:") || key.startsWith("lattice:")) {
      return "bg-blue-100 dark:bg-blue-900/30 border-blue-200 dark:border-blue-800/50 hover:bg-blue-200 dark:hover:bg-blue-800/50"
    } else if (key.startsWith("Forge:")) {
      return "bg-purple-100 dark:bg-purple-900/30 border-purple-200 dark:border-purple-800/50 hover:bg-purple-200 dark:hover:bg-purple-800/50"
    } else if (key.startsWith("Current:")) {
      return "bg-green-100 dark:bg-green-900/30 border-green-200 dark:border-green-800/50 hover:bg-green-200 dark:hover:bg-green-800/50"
    }
    return "bg-gray-100 dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700"
  }

  // Check if key is navigable (redstone or lattice)
  const isNavigableKey = (key: string) => {
    return key.startsWith("redstones:") || key.startsWith("lattices:") || key.startsWith("lattice:")
  }

  return (
    <div className="w-full">
      {/* Authentication */}
      <div className="mb-4">
        <AuthTokenInput onAuthChange={setIsAuthenticated} />
      </div>

      {/* Search form */}
      <div className="mb-6">
        <form onSubmit={handleSearch} className="flex gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full border border-gray-300 dark:border-gray-700 rounded-md pl-10 pr-4 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100"
              placeholder="Enter search term"
            />
            <Search
              className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500"
              size={18}
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <X size={18} />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-4 py-2 bg-blue-600 dark:bg-blue-700 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
          >
            Search
          </button>
        </form>
      </div>

      {/* Zoom controls */}
      <div className="flex justify-end mb-4">
        <div className="flex items-center gap-2 bg-white dark:bg-gray-800 rounded-md shadow-sm p-1">
          <button
            onClick={zoomOut}
            disabled={zoomLevel <= 0.5}
            className="p-1 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50"
            title="Zoom out"
          >
            <ZoomOut size={18} />
          </button>
          <span className="text-xs text-gray-500 dark:text-gray-400 min-w-[40px] text-center">
            {Math.round(zoomLevel * 100)}%
          </span>
          <button
            onClick={zoomIn}
            disabled={zoomLevel >= 2}
            className="p-1 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded disabled:opacity-50"
            title="Zoom in"
          >
            <ZoomIn size={18} />
          </button>
        </div>
      </div>

      {/* Cluster visualization */}
      <div
        ref={containerRef}
        className="relative overflow-auto bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-4"
        style={{ minHeight: "500px" }}
      >
        <div
          className="flex flex-col items-center"
          style={{
            transform: `scale(${zoomLevel})`,
            transformOrigin: "center center",
            transition: "transform 0.2s ease",
          }}
        >
          {/* Center term */}
          <div className="sticky top-4 z-10 mb-8 px-6 py-3 bg-white dark:bg-gray-800 rounded-full shadow-md border border-gray-300 dark:border-gray-700 text-lg font-bold text-center">
            {term}
          </div>

          {/* Keys visualization */}
          <div className="w-full max-w-5xl">
            {filteredKeys.length === 0 ? (
              <div className="text-center text-gray-500 dark:text-gray-400 py-8">No keys found containing "{term}"</div>
            ) : (
              <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,2fr)] gap-2">
                {filteredKeys.map((keyPart, index) => (
                  <div key={index} className="contents">
                    {/* Left side (prefix) - More compact */}
                    <div className="flex justify-end items-center pr-1">
                      {keyPart.prefix && (
                        <div
                          className="text-right text-xs text-gray-500 dark:text-gray-400 max-w-full overflow-hidden text-ellipsis whitespace-nowrap"
                          title={keyPart.prefix}
                        >
                          {keyPart.prefix}
                        </div>
                      )}
                    </div>

                    {/* Center connector */}
                    <div className="flex items-center justify-center">
                      <div className="w-2 h-[2px] bg-gray-300 dark:bg-gray-700"></div>
                    </div>

                    {/* Right side (suffix) */}
                    <div className="flex items-center pl-1">
                      <button
                        onClick={() => isNavigableKey(keyPart.fullKey) && handleKeyClick(keyPart.fullKey)}
                        className={`text-left text-sm px-3 py-1.5 rounded-md border ${getKeyTypeClass(keyPart.fullKey)} transition-colors flex items-center gap-2 ${isNavigableKey(keyPart.fullKey) ? "cursor-pointer" : "cursor-default"}`}
                        title={keyPart.fullKey}
                      >
                        <span className="truncate">
                          {keyPart.suffix || <span className="text-gray-400 dark:text-gray-500 italic">(end)</span>}
                        </span>

                        {/* Small key icon for copying key */}
                        <button
                          onClick={(e) => handleCopyKey(e, keyPart.fullKey)}
                          className="ml-1 p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                          title="Copy key to clipboard"
                        >
                          {copiedKey === keyPart.fullKey ? (
                            <Check size={14} className="text-green-500" />
                          ) : (
                            <Key size={14} />
                          )}
                        </button>

                        {/* Eye icon for viewing content */}
                        <button
                          onClick={(e) => handleViewContent(e, keyPart.fullKey)}
                          className="ml-1 p-1 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-full hover:bg-gray-200 dark:hover:bg-gray-700"
                          title="View content"
                        >
                          <Eye size={14} />
                        </button>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Key count */}
      <div className="mt-4 text-sm text-gray-500 dark:text-gray-400 text-right">
        {filteredKeys.length} {filteredKeys.length === 1 ? "key" : "keys"} found
      </div>

      {/* Content overlay with navigation */}
      {viewingKey && (
        <KeyContentViewer
          keys={filteredKeys.map((k) => k.fullKey)}
          initialKey={viewingKey}
          onClose={handleCloseOverlay}
          navigationKeys={{
            previous: "e",
            next: "u",
            exit: "Escape",
          }}
          fetchContent={async (key) => {
            const { authenticatedFetch } = await import('@/lib/client-auth')
            const response = await authenticatedFetch(`/api/cluster/view-key?key=${encodeURIComponent(key)}`)
            if (!response.ok) {
              const errorData = await response.json().catch(() => ({}))
              throw new Error(errorData.message || `Failed to fetch content: ${response.status}`)
            }
            const data = await response.json()
            return data.value
          }}
        />
      )}
    </div>
  )
}
