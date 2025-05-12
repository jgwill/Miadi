"use client"

import type React from "react"

import { useState, useEffect, useRef } from "react"
import { Save, X } from "lucide-react"

interface MarkdownEditorProps {
  content: string
  onSave: (content: string) => void
  onCancel: () => void
  onChange?: (content: string) => void
  isLoading?: boolean
}

export function MarkdownEditor({ content, onSave, onCancel, onChange, isLoading = false }: MarkdownEditorProps) {
  const [value, setValue] = useState(content)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    // Focus the textarea when the component mounts
    if (textareaRef.current) {
      textareaRef.current.focus()
      // Place cursor at the end
      textareaRef.current.selectionStart = textareaRef.current.value.length
      textareaRef.current.selectionEnd = textareaRef.current.value.length
    }
  }, [])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newValue = e.target.value
    setValue(newValue)
    if (onChange) {
      onChange(newValue)
    }
  }

  const handleSave = () => {
    onSave(value)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex justify-between items-center mb-2">
        <h2 className="text-xl font-semibold">Edit Content</h2>
        <div className="flex gap-2">
          <button
            onClick={onCancel}
            className="flex items-center gap-1 px-3 py-1.5 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 rounded-md transition-colors"
            disabled={isLoading}
          >
            <X size={16} />
            <span>Cancel</span>
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white hover:bg-blue-700 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            disabled={isLoading}
          >
            <Save size={16} />
            <span>{isLoading ? "Saving..." : "Save"}</span>
          </button>
        </div>
      </div>
      <textarea
        ref={textareaRef}
        value={value}
        onChange={handleChange}
        className="flex-1 w-full p-3 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 font-mono text-sm resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[50vh]"
        disabled={isLoading}
        spellCheck={false}
      />
      <div className="mt-2 text-xs text-gray-500 dark:text-gray-400">
        Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded text-xs">Ctrl+S</kbd> to save,{" "}
        <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-800 rounded text-xs">Esc</kbd> to cancel
      </div>
    </div>
  )
}
