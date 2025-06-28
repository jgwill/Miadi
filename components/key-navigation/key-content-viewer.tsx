"use client"

import { useState, useEffect, useRef } from "react"
import { X, Check, Key, FileText, Keyboard } from "lucide-react"
import { KeyNavigator, type KeyNavigationItem } from "./key-navigator"
import { KeyNavigationControls } from "./key-navigation-controls"
import { KeyNavigationShortcuts } from "./key-navigation-shortcuts"
import { ContentRenderer } from "@/components/content-renderer"

interface KeyContentViewerProps {
  keys: string[]
  initialKey?: string
  onClose: () => void
  fetchContent?: (key: string) => Promise<any>
  navigationKeys?: {
    previous: string
    next: string
    exit: string
  }
}

/**
 * KeyContentViewer - A component for viewing and navigating key content
 *
 * This component combines the KeyNavigator with content display and navigation controls
 * to create a complete key viewing experience with keyboard navigation.
 */
export function KeyContentViewer({
  keys,
  initialKey,
  onClose,
  fetchContent = async (key) => {
    const { authenticatedFetch } = await import('@/lib/client-auth')
    const response = await authenticatedFetch(`/api/cluster/view-key?key=${encodeURIComponent(key)}`)
    if (!response.ok) throw new Error("Failed to fetch content")
    const data = await response.json()
    return data.value
  },
  navigationKeys = {
    previous: "e",
    next: "u",
    exit: "Escape",
  },
}: KeyContentViewerProps) {
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [copied, setCopied] = useState<"key" | "content" | null>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  // Convert keys to navigation items
  const navigationItems: KeyNavigationItem[] = keys.map((key) => ({ key }))

  // Find initial index
  const initialIndex = initialKey ? keys.indexOf(initialKey) : 0

  // Handle outside clicks
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    document.addEventListener("mousedown", handleClickOutside)
    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [onClose])

  // Toggle shortcuts
  const toggleShortcuts = () => {
    setShowShortcuts((prev) => !prev)
  }

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4">
      <KeyNavigator
        items={navigationItems}
        initialIndex={initialIndex}
        onExit={onClose}
        navigationKeys={navigationKeys}
      >
        {(navProps) => (
          <div
            ref={modalRef}
            className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-2 max-w-[calc(100%-12rem)] truncate">
                <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 truncate">
                  {navProps.currentItem?.key || "No key selected"}
                </h3>
              </div>
              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={toggleShortcuts}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors"
                  title="Show keyboard shortcuts"
                >
                  <Keyboard size={16} />
                </button>
                <button
                  onClick={() => {
                    if (navProps.currentItem) {
                      navigator.clipboard.writeText(navProps.currentItem.key)
                      setCopied("key")
                      setTimeout(() => setCopied(null), 2000)
                    }
                  }}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors"
                  title={`Copy key name (${navigationKeys.previous.toUpperCase()})`}
                >
                  {copied === "key" ? <Check size={16} className="text-green-400" /> : <Key size={16} />}
                </button>
                <button
                  onClick={() => {
                    if (navProps.currentItem?.content) {
                      navigator.clipboard.writeText(JSON.stringify(navProps.currentItem.content, null, 2))
                      setCopied("content")
                      setTimeout(() => setCopied(null), 2000)
                    }
                  }}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors"
                  title="Copy content (C)"
                >
                  {copied === "content" ? <Check size={16} className="text-green-400" /> : <FileText size={16} />}
                </button>
                <button
                  onClick={navProps.exit}
                  className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors"
                  title="Close (Esc)"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Navigation controls */}
            <KeyNavigationControls {...navProps} navigationKeys={navigationKeys} />

            {/* Keyboard shortcuts */}
            {showShortcuts && <KeyNavigationShortcuts navigationKeys={navigationKeys} />}

            {/* Content */}
            <KeyContent keyName={navProps.currentItem?.key || ""} fetchContent={fetchContent} />

            {/* Footer */}
            <div className="border-t border-gray-200 dark:border-gray-700 p-2 flex justify-between items-center">
              <div className="text-xs text-gray-500 dark:text-gray-400">
                Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded text-xs">?</kbd> to show keyboard
                shortcuts
              </div>

              {/* Mini navigation controls */}
              <div className="flex items-center gap-2">
                <button
                  onClick={navProps.navigatePrevious}
                  disabled={!navProps.hasPrevious}
                  className="flex items-center gap-1 p-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  title={`Previous key (${navigationKeys.previous.toUpperCase()})`}
                >
                  <span>{navigationKeys.previous.toUpperCase()}</span>
                </button>
                <button
                  onClick={navProps.navigateNext}
                  disabled={!navProps.hasNext}
                  className="flex items-center gap-1 p-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                  title={`Next key (${navigationKeys.next.toUpperCase()})`}
                >
                  <span>{navigationKeys.next.toUpperCase()}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </KeyNavigator>
    </div>
  )
}

interface KeyContentProps {
  keyName: string
  fetchContent: (key: string) => Promise<any>
}

function KeyContent({ keyName, fetchContent }: KeyContentProps) {
  const [content, setContent] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!keyName) {
      setContent(null)
      setIsLoading(false)
      setError(null)
      return
    }

    setIsLoading(true)
    setError(null)

    fetchContent(keyName)
      .then((data) => {
        setContent(data)
        setIsLoading(false)
      })
      .catch((err) => {
        console.error("Error fetching content:", err)
        setError(err instanceof Error ? err.message : "Failed to load content")
        setIsLoading(false)
      })
  }, [keyName, fetchContent])

  return (
    <div className="flex-1 overflow-auto p-4">
      {isLoading ? (
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 dark:border-gray-100"></div>
        </div>
      ) : error ? (
        <div className="text-red-500 dark:text-red-400 p-4 bg-red-50 dark:bg-red-900/20 rounded-md">
          <p className="font-medium">Error loading content</p>
          <p className="text-sm mt-2">{error}</p>
        </div>
      ) : content === null ? (
        <div className="text-gray-500 dark:text-gray-400 italic">No content available</div>
      ) : (
        <ContentRenderer content={content} />
      )}
    </div>
  )
}
