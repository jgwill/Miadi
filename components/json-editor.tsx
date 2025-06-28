"use client"

import { useState, useEffect, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, X, CheckCircle, Edit2, AlertTriangle, Wrench, Eye, EyeOff } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { validateAndFixJson, cleanupLegacyJson, analyzeJsonContent } from "@/lib/json-utils"
import { JsonViewer } from "./json-viewer"

interface JsonEditorProps {
  content: string
  onSave: (content: string, keepEditing: boolean) => Promise<void>
  onCancel: () => void
  isLoading?: boolean
  showKeyboardHints?: boolean
}

export function JsonEditor({
  content,
  onSave,
  onCancel,
  isLoading = false,
  showKeyboardHints = false,
}: JsonEditorProps) {
  const [value, setValue] = useState(content)
  const [isSaving, setIsSaving] = useState(false)
  const [showPreview, setShowPreview] = useState(false)
  const [validationResult, setValidationResult] = useState<ReturnType<typeof validateAndFixJson> | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  
  // Update local state when content prop changes
  useEffect(() => {
    const analysis = analyzeJsonContent(content)
    if (analysis.isWrappedInMarkdown) {
      // Auto-cleanup legacy format
      const cleaned = cleanupLegacyJson(content)
      setValue(cleaned)
    } else {
      setValue(content)
    }
  }, [content])
  
  // Validate JSON on value change
  useEffect(() => {
    if (value.trim()) {
      const result = validateAndFixJson(value)
      setValidationResult(result)
    } else {
      setValidationResult(null)
    }
  }, [value])
  
  // Focus the textarea when the component mounts
  useEffect(() => {
    if (textareaRef.current && !showPreview) {
      textareaRef.current.focus()
      // Place cursor at the end
      textareaRef.current.selectionStart = textareaRef.current.value.length
      textareaRef.current.selectionEnd = textareaRef.current.value.length
    }
  }, [showPreview])
  
  const handleSave = async (keepEditing: boolean) => {
    setIsSaving(true)
    try {
      let contentToSave = value
      
      // Auto-fix if available and valid
      if (validationResult?.canAutoFix && validationResult.autoFixed) {
        contentToSave = validationResult.autoFixed
        setValue(contentToSave) // Update the editor with fixed content
      }
      
      console.log(`[JsonEditor] Saving content, keepEditing: ${keepEditing}`)
      await onSave(contentToSave, keepEditing)
      console.log(`[JsonEditor] Save completed`)
    } catch (error) {
      console.error("[JsonEditor] Error saving content:", error)
    } finally {
      setIsSaving(false)
    }
  }
  
  const handleAutoFix = () => {
    if (validationResult?.autoFixed) {
      setValue(validationResult.autoFixed)
    }
  }
  
  const handleFormat = () => {
    try {
      const parsed = JSON.parse(value)
      const formatted = JSON.stringify(parsed, null, 2)
      setValue(formatted)
    } catch (error) {
      // If parsing fails, try auto-fix first
      if (validationResult?.autoFixed) {
        try {
          const parsed = JSON.parse(validationResult.autoFixed)
          const formatted = JSON.stringify(parsed, null, 2)
          setValue(formatted)
        } catch {
          console.error('Cannot format invalid JSON')
        }
      }
    }
  }
  
  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Handle Ctrl+S to save
    if (e.ctrlKey && e.key === 's') {
      e.preventDefault()
      handleSave(true)
    }
    
    // Handle Escape to cancel
    if (e.key === 'Escape') {
      e.preventDefault()
      onCancel()
    }
    
    // Auto-indent on Enter
    if (e.key === 'Enter') {
      const textarea = e.currentTarget as HTMLTextAreaElement
      const { selectionStart, value: textValue } = textarea
      const lineStart = textValue.lastIndexOf('\n', selectionStart - 1) + 1
      const currentLine = textValue.slice(lineStart, selectionStart)
      const indent = currentLine.match(/^\s*/)?.[0] || ''
      
      // Add extra indent if line ends with { or [
      const extraIndent = /[{\[]$/.test(currentLine.trim()) ? '  ' : ''
      
      e.preventDefault()
      const newValue = 
        textValue.slice(0, selectionStart) + 
        '\n' + indent + extraIndent + 
        textValue.slice(selectionStart)
      
      setValue(newValue)
      
      // Set cursor position after the indent
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = selectionStart + 1 + indent.length + extraIndent.length
      }, 0)
    }
  }
  
  const canSave = !validationResult || validationResult.isValid || validationResult.canAutoFix
  
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <h3 className="text-lg font-medium">Edit JSON Content</h3>
          {validationResult && (
            <div className="flex items-center gap-2">
              {validationResult.isValid ? (
                <span className="text-green-600 dark:text-green-400 text-sm flex items-center gap-1">
                  <CheckCircle size={14} />
                  Valid JSON
                </span>
              ) : validationResult.canAutoFix ? (
                <span className="text-amber-600 dark:text-amber-400 text-sm flex items-center gap-1">
                  <AlertTriangle size={14} />
                  Can auto-fix
                </span>
              ) : (
                <span className="text-red-600 dark:text-red-400 text-sm flex items-center gap-1">
                  <AlertTriangle size={14} />
                  Invalid JSON
                </span>
              )}
            </div>
          )}
        </div>
        
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowPreview(!showPreview)}
            className="flex items-center gap-1"
          >
            {showPreview ? <EyeOff size={16} /> : <Eye size={16} />}
            <span>{showPreview ? 'Edit' : 'Preview'}</span>
          </Button>
          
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

          {validationResult?.canAutoFix && (
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleAutoFix}
                    disabled={isSaving || isLoading}
                    className="flex items-center gap-1"
                  >
                    <Wrench size={16} />
                    <span>Fix</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent>
                  <p>Auto-fix JSON syntax issues</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          )}

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleFormat}
                  disabled={isSaving || isLoading || (!validationResult?.isValid && !validationResult?.canAutoFix)}
                  className="flex items-center gap-1"
                >
                  <Edit2 size={16} />
                  <span>Format</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Format and indent JSON</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleSave(true)}
                  disabled={isSaving || isLoading || !canSave}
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
                  disabled={isSaving || isLoading || !canSave}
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
      
      {/* Validation error display */}
      {validationResult && !validationResult.isValid && (
        <div className="mb-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-sm">
          <span className="text-red-700 dark:text-red-300">{validationResult.error}</span>
          {validationResult.canAutoFix && (
            <span className="text-amber-700 dark:text-amber-300 ml-2">
              - Click "Fix" to auto-correct
            </span>
          )}
        </div>
      )}
      
      {showPreview ? (
        <div className="flex-1 overflow-auto border rounded-md bg-white dark:bg-gray-800">
          <JsonViewer content={value} />
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          className="flex-1 p-3 font-mono text-sm border rounded-md resize-none dark:bg-gray-800 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[60vh] h-full w-full"
          disabled={isSaving || isLoading}
          spellCheck={false}
          autoComplete="off"
          placeholder="Enter JSON content..."
        />
      )}

      {showKeyboardHints && (
        <div className="mt-2 text-xs text-gray-500">
          Press <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Ctrl+S</kbd> to save,{" "}
          <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Esc</kbd> to cancel,{" "}
          <kbd className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-xs">Enter</kbd> for auto-indent
        </div>
      )}
    </div>
  )
}
