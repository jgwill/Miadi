"use client"

import { useState, useEffect, useRef } from "react"
import { X, Check, Key, FileText, Keyboard, ChevronLeft, ChevronRight, ArrowUp, ArrowDown, Edit } from "lucide-react"
import { ContentRenderer } from "@/components/content-renderer"
import { MarkdownEditor } from "@/components/markdown-editor"
import { toast } from "@/hooks/use-toast"
import { updateKeyContent } from "@/lib/actions/update-key-content"

interface KeyContentOverlayProps {
  keyName: string
  onClose: () => void
  onNavigate?: (direction: "prev" | "next") => void
  hasPrevious?: boolean
  hasNext?: boolean
  totalKeys?: number
  currentIndex?: number
}

export function KeyContentOverlay({
  keyName,
  onClose,
  onNavigate,
  hasPrevious = false,
  hasNext = false,
  totalKeys = 0,
  currentIndex = -1,
}: KeyContentOverlayProps) {
  const [content, setContent] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<"key" | "content" | null>(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [originalContent, setOriginalContent] = useState<any>(null)
  const [contentType, setContentType] = useState<"string" | "object">("string")
  const modalRef = useRef<HTMLDivElement>(null)

  const fetchContent = async () => {
    try {
      setIsLoading(true)
      setError(null)

      console.log(`[Client] Fetching content for key: ${keyName}`)
      const response = await fetch(`/api/cluster/view-key?key=${encodeURIComponent(keyName)}`)

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.message || `Failed to fetch content: ${response.status}`)
      }

      const data = await response.json()
      console.log(`[Client] Received content type: ${typeof data.value}`, data.value)

      setContent(data.value)
      setOriginalContent(data.value)
      setContentType(typeof data.value === "object" ? "object" : "string")
    } catch (err) {
      console.error("[Client] Error fetching key content:", err)
      setError(err instanceof Error ? err.message : "Failed to load content")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchContent()

    // Add event listener for keyboard shortcuts
    const handleKeyDown = (event: KeyboardEvent) => {
      // Only process if no input elements are focused
      if (document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement) {
        return
      }

      // Handle keyboard shortcuts
      if (event.key === "Escape") {
        if (isEditing) {
          setIsEditing(false)
          setContent(originalContent)
        } else {
          onClose()
        }
      } else if (event.key === "k" || event.key === "K") {
        copyKeyToClipboard()
        event.preventDefault()
      } else if (event.key === "c" || event.key === "C") {
        if (!event.ctrlKey && !event.metaKey) {
          // Avoid conflict with browser's copy shortcut
          copyContentToClipboard()
          event.preventDefault()
        }
      } else if (event.key === "?" && !isEditing) {
        setShowShortcuts((prev) => !prev)
      } else if ((event.key === "e" || event.key === "E") && !isEditing) {
        if (onNavigate && hasPrevious) {
          onNavigate("prev")
          event.preventDefault()
        }
      } else if ((event.key === "u" || event.key === "U") && !isEditing) {
        if (onNavigate && hasNext) {
          onNavigate("next")
          event.preventDefault()
        }
      } else if (event.key === "e" && event.ctrlKey && !isEditing) {
        // Ctrl+E to edit
        setIsEditing(true)
        event.preventDefault()
      } else if (event.key === "s" && event.ctrlKey && isEditing) {
        // Ctrl+S to save
        handleSaveContent()
        event.preventDefault()
      }
    }

    // Add event listener for clicks outside the modal
    const handleClickOutside = (event: MouseEvent) => {
      if (modalRef.current && !modalRef.current.contains(event.target as Node)) {
        if (isEditing) {
          // If editing, ask for confirmation before closing
          if (window.confirm("You have unsaved changes. Are you sure you want to close?")) {
            setIsEditing(false)
            setContent(originalContent)
            onClose()
          }
        } else {
          onClose()
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    document.addEventListener("mousedown", handleClickOutside)

    // Clean up
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [keyName, onClose, onNavigate, hasPrevious, hasNext, isEditing, originalContent])

  const copyKeyToClipboard = () => {
    if (isLoading || error) return
    navigator.clipboard.writeText(keyName)
    setCopied("key")
    toast({
      title: "Key copied to clipboard",
      description: keyName,
      duration: 2000,
    })
    setTimeout(() => setCopied(null), 2000)
  }

  const copyContentToClipboard = () => {
    if (isLoading || error || content === null) return
    navigator.clipboard.writeText(JSON.stringify(content, null, 2))
    setCopied("content")
    toast({
      title: "Content copied to clipboard",
      duration: 2000,
    })
    setTimeout(() => setCopied(null), 2000)
  }

  const toggleShortcuts = () => {
    setShowShortcuts((prev) => !prev)
  }

  const handlePrevious = () => {
    if (onNavigate && hasPrevious) {
      onNavigate("prev")
    }
  }

  const handleNext = () => {
    if (onNavigate && hasNext) {
      onNavigate("next")
    }
  }

  const handleEditContent = () => {
    setIsEditing(true)
  }

  const handleCancelEdit = () => {
    setIsEditing(false)
    setContent(originalContent)
  }

  const handleSaveContent = async () => {
    try {
      setIsSaving(true)
      console.log(`[Client] Saving content for key: ${keyName}`, { contentType, content })

      // Use the server action to update the key content
      const result = await updateKeyContent(keyName, content)
      console.log(`[Client] Save result:`, result)

      if (!result.success) {
        throw new Error(result.message)
      }

      setOriginalContent(content)
      setIsEditing(false)
      toast({
        title: "Content saved successfully",
        description: result.message,
        duration: 3000,
      })

      // Refresh the content to ensure we have the latest version
      await fetchContent()
    } catch (err) {
      console.error("[Client] Error saving key content:", err)
      toast({
        title: "Error saving content",
        description: err instanceof Error ? err.message : "An error occurred while saving content",
        variant: "destructive",
        duration: 5000,
      })
    } finally {
      setIsSaving(false)
    }
  }

  // Convert content to string for the editor
  const getContentString = () => {
    if (typeof content === "string") {
      return content
    }
    try {
      return JSON.stringify(content, null, 2)
    } catch (e) {
      return String(content)
    }
  }

  // Handle content update in the editor
  const handleContentChange = (newContent: string) => {
    console.log(`[Client] Content changed, original type: ${contentType}`)

    try {
      // If the original content was an object, try to parse the new content as JSON
      if (contentType === "object") {
        try {
          const parsedContent = JSON.parse(newContent)
          console.log(`[Client] Parsed content as object:`, parsedContent)
          setContent(parsedContent)
        } catch (e) {
          console.log(`[Client] Failed to parse as JSON, keeping as string:`, newContent)
          // If parsing fails, just set as string
          setContent(newContent)
        }
      } else {
        // If the original content was a string, keep it as a string
        console.log(`[Client] Setting content as string:`, newContent)
        setContent(newContent)
      }
    } catch (err) {
      console.error("[Client] Error updating content:", err)
      toast({
        title: "Error updating content",
        description: err instanceof Error ? err.message : "An error occurred while updating content",
        variant: "destructive",
        duration: 5000,
      })
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 dark:bg-black/70 z-50 flex items-center justify-center p-4">
      <div
        ref={modalRef}
        className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()} // Prevent clicks inside from closing
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex items-center gap-2 max-w-[calc(100%-12rem)] truncate">
            <h3 className="text-lg font-medium text-gray-900 dark:text-gray-100 truncate">{keyName}</h3>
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
              onClick={copyKeyToClipboard}
              className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors flex items-center gap-1"
              title="Copy key name to clipboard (K)"
            >
              {copied === "key" ? <Check size={16} className="text-green-400" /> : <Key size={16} />}
              <span className="sr-only">Copy key (K)</span>
            </button>
            <button
              onClick={copyContentToClipboard}
              className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors flex items-center gap-1"
              title="Copy content to clipboard (C)"
            >
              {copied === "content" ? <Check size={16} className="text-green-400" /> : <FileText size={16} />}
              <span className="sr-only">Copy content (C)</span>
            </button>
            {!isEditing && (
              <button
                onClick={handleEditContent}
                className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors flex items-center gap-1"
                title="Edit content (Ctrl+E)"
              >
                <Edit size={16} />
                <span className="sr-only">Edit content (Ctrl+E)</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-gray-400 hover:text-gray-100 hover:bg-gray-700 transition-colors"
              title="Close (Esc)"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Navigation bar - Always show if onNavigate is provided */}
        {onNavigate && !isEditing && (
          <div className="flex items-center justify-between bg-gray-100 dark:bg-gray-700 px-4 py-2 border-b border-gray-200 dark:border-gray-600">
            <button
              onClick={handlePrevious}
              disabled={!hasPrevious}
              className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-200 dark:bg-gray-600 rounded hover:bg-gray-300 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="Previous key (E)"
            >
              <ChevronLeft size={16} />
              <span>Previous</span>
              <kbd className="ml-1 px-1.5 py-0.5 text-xs bg-gray-300 dark:bg-gray-500 rounded">E</kbd>
            </button>

            <div className="text-sm text-gray-600 dark:text-gray-300">
              {currentIndex >= 0 && totalKeys > 0 ? `${currentIndex + 1} of ${totalKeys}` : ""}
            </div>

            <button
              onClick={handleNext}
              disabled={!hasNext}
              className="flex items-center gap-1 px-3 py-1 text-sm bg-gray-200 dark:bg-gray-600 rounded hover:bg-gray-300 dark:hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="Next key (U)"
            >
              <span>Next</span>
              <ChevronRight size={16} />
              <kbd className="ml-1 px-1.5 py-0.5 text-xs bg-gray-300 dark:bg-gray-500 rounded">U</kbd>
            </button>
          </div>
        )}

        {/* Keyboard shortcuts info */}
        {showShortcuts && !isEditing && (
          <div className="bg-gray-100 dark:bg-gray-700 p-2 text-sm border-b border-gray-200 dark:border-gray-600">
            <div className="flex flex-wrap gap-4 justify-center">
              <div className="flex items-center gap-1">
                <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">K</kbd>
                <span>Copy key name</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">C</kbd>
                <span>Copy content</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">Ctrl+E</kbd>
                <span>Edit content</span>
              </div>
              {isEditing && (
                <div className="flex items-center gap-1">
                  <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">Ctrl+S</kbd>
                  <span>Save changes</span>
                </div>
              )}
              {onNavigate && (
                <>
                  <div className="flex items-center gap-1">
                    <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">E</kbd>
                    <span>Previous key</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">U</kbd>
                    <span>Next key</span>
                  </div>
                </>
              )}
              <div className="flex items-center gap-1">
                <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">Esc</kbd>
                <span>Close</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-2 py-1 bg-gray-200 dark:bg-gray-800 rounded">?</kbd>
                <span>Toggle shortcuts</span>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-auto p-4 min-h-[50vh]">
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
          ) : isEditing ? (
            <div className="h-full">
              <MarkdownEditor
                content={getContentString()}
                onSave={handleSaveContent}
                onCancel={handleCancelEdit}
                onChange={handleContentChange}
                isLoading={isSaving}
              />
            </div>
          ) : (
            <ContentRenderer content={content} />
          )}
        </div>

        {/* Footer with keyboard shortcut hint and navigation buttons */}
        <div className="border-t border-gray-200 dark:border-gray-700 p-2 flex justify-between items-center">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            {isEditing && (
              <span>
                Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded text-xs">Ctrl+S</kbd> to save,{" "}
                <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded text-xs">Esc</kbd> to cancel
              </span>
            )}
          </div>

          {/* Navigation buttons in footer */}
          {onNavigate && !isEditing && (
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrevious}
                disabled={!hasPrevious}
                className="flex items-center gap-1 p-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Previous key (E)"
              >
                <span>E</span>
                <ArrowUp size={14} />
              </button>
              <button
                onClick={handleNext}
                disabled={!hasNext}
                className="flex items-center gap-1 p-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                title="Next key (U)"
              >
                <span>U</span>
                <ArrowDown size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
