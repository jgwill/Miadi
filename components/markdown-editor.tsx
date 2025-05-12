"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, X, CheckCircle, Edit2 } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

interface MarkdownEditorProps {
  content: string
  onSave: (content: string, keepEditing: boolean) => Promise<void>
  onCancel: () => void
  isLoading?: boolean
  showKeyboardHints?: boolean
}

export function MarkdownEditor({
  content,
  onSave,
  onCancel,
  isLoading = false,
  showKeyboardHints = false,
}: MarkdownEditorProps) {
  const [value, setValue] = useState(content)
  const [isSaving, setIsSaving] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Update local state when content prop changes
  useEffect(() => {
    setValue(content)
  }, [content])

  // Focus the textarea when the component mounts
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus()
      // Place cursor at the end
      textareaRef.current.selectionStart = textareaRef.current.value.length
      textareaRef.current.selectionEnd = textareaRef.current.value.length
    }
  }, [])

  const handleSave = async (keepEditing: boolean) => {
    setIsSaving(true)
    try {
      console.log(`[MarkdownEditor] Saving content, keepEditing: ${keepEditing}`)
      await onSave(value, keepEditing)
      console.log(`[MarkdownEditor] Save completed`)
    } catch (error) {
      console.error("[MarkdownEditor] Error saving content:", error)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-lg font-medium">Edit Content</h3>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isSaving}
            className="flex items-center gap-1"
          >
            <X size={16} />
            <span>Cancel</span>
          </Button>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSave(true)}
                  disabled={isSaving || isLoading}
                  className="flex items-center gap-1"
                >
                  {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Edit2 size={16} />}
                  <span>Save</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Save and continue editing</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleSave(false)}
                  disabled={isSaving || isLoading}
                  className="flex items-center gap-1"
                >
                  {isSaving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle size={16} />}
                  <span>Done</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Save and close editor</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className="flex-1 p-3 font-mono text-sm border rounded-md resize-none dark:bg-gray-800 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[60vh] h-full w-full"
        disabled={isSaving || isLoading}
        spellCheck={false}
        autoComplete="off"
      />

      {showKeyboardHints && (
        <div className="mt-2 text-xs text-gray-500">
          Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Ctrl+S</kbd> to save,{" "}
          <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Esc</kbd> to cancel
        </div>
      )}
    </div>
  )
}
