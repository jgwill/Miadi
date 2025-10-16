"use client"

import { useState, useMemo } from "react"
import { ChevronDown, ChevronRight, Copy, Check, AlertTriangle, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { analyzeJsonContent, validateAndFixJson, cleanupLegacyJson } from "@/lib/json-utils"

interface JsonViewerProps {
  content: string
  onEdit?: () => void
  onCleanup?: (cleanedContent: string) => void
}

interface JsonNodeProps {
  data: any
  keyName?: string
  level?: number
  isLast?: boolean
}

function JsonNode({ data, keyName, level = 0, isLast = true }: JsonNodeProps) {
  const [isCollapsed, setIsCollapsed] = useState(level > 2) // Auto-collapse deep levels
  
  const indent = level * 20
  
  if (data === null) {
    return (
      <div style={{ marginLeft: indent }} className="flex items-center">
        {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
        <span className="text-gray-500 dark:text-gray-400">null</span>
        {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
      </div>
    )
  }
  
  if (typeof data === 'string') {
    return (
      <div style={{ marginLeft: indent }} className="flex items-center">
        {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
        <span className="text-green-600 dark:text-green-400">"{data}"</span>
        {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
      </div>
    )
  }
  
  if (typeof data === 'number') {
    return (
      <div style={{ marginLeft: indent }} className="flex items-center">
        {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
        <span className="text-purple-600 dark:text-purple-400">{data}</span>
        {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
      </div>
    )
  }
  
  if (typeof data === 'boolean') {
    return (
      <div style={{ marginLeft: indent }} className="flex items-center">
        {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
        <span className="text-orange-600 dark:text-orange-400">{data.toString()}</span>
        {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
      </div>
    )
  }
  
  if (Array.isArray(data)) {
    const isEmpty = data.length === 0
    
    return (
      <div>
        <div style={{ marginLeft: indent }} className="flex items-center">
          {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
          {!isEmpty && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="mr-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded p-1"
            >
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
          <span className="text-gray-600 dark:text-gray-400">[</span>
          {isEmpty && <span className="text-gray-600 dark:text-gray-400">]</span>}
          {!isEmpty && isCollapsed && (
            <span className="text-gray-500 dark:text-gray-400 ml-1">... {data.length} items ...]</span>
          )}
        </div>
        
        {!isEmpty && !isCollapsed && (
          <>
            {data.map((item, index) => (
              <JsonNode
                key={index}
                data={item}
                level={level + 1}
                isLast={index === data.length - 1}
              />
            ))}
            <div style={{ marginLeft: indent }} className="flex items-center">
              <span className="text-gray-600 dark:text-gray-400">]</span>
              {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
            </div>
          </>
        )}
      </div>
    )
  }
  
  if (typeof data === 'object') {
    const keys = Object.keys(data)
    const isEmpty = keys.length === 0
    
    return (
      <div>
        <div style={{ marginLeft: indent }} className="flex items-center">
          {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
          {!isEmpty && (
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="mr-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded p-1"
            >
              {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
          <span className="text-gray-600 dark:text-gray-400">{"{"}</span>
          {isEmpty && <span className="text-gray-600 dark:text-gray-400">{"}"}</span>}
          {!isEmpty && isCollapsed && (
            <span className="text-gray-500 dark:text-gray-400 ml-1">... {keys.length} keys ...{"}"}</span>
          )}
        </div>
        
        {!isEmpty && !isCollapsed && (
          <>
            {keys.map((key, index) => (
              <JsonNode
                key={key}
                data={data[key]}
                keyName={key}
                level={level + 1}
                isLast={index === keys.length - 1}
              />
            ))}
            <div style={{ marginLeft: indent }} className="flex items-center">
              <span className="text-gray-600 dark:text-gray-400">{"}"}</span>
              {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
            </div>
          </>
        )}
      </div>
    )
  }
  
  return (
    <div style={{ marginLeft: indent }} className="flex items-center">
      {keyName && <span className="text-blue-600 dark:text-blue-400 mr-2">"{keyName}":</span>}
      <span className="text-red-600 dark:text-red-400">{String(data)}</span>
      {!isLast && <span className="text-gray-600 dark:text-gray-400">,</span>}
    </div>
  )
}

export function JsonViewer({ content, onEdit, onCleanup }: JsonViewerProps) {
  const [copiedToClipboard, setCopiedToClipboard] = useState(false)
  
  const analysis = useMemo(() => analyzeJsonContent(content), [content])
  const validation = useMemo(() => validateAndFixJson(content), [content])
  
  const displayContent = useMemo(() => {
    if (analysis.isWrappedInMarkdown) {
      return cleanupLegacyJson(content)
    }
    return content
  }, [content, analysis.isWrappedInMarkdown])
  
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(displayContent)
      setCopiedToClipboard(true)
      setTimeout(() => setCopiedToClipboard(false), 2000)
    } catch (error) {
      console.error('Failed to copy:', error)
    }
  }
  
  const handleCleanup = () => {
    if (analysis.isWrappedInMarkdown && onCleanup) {
      const cleaned = cleanupLegacyJson(content)
      onCleanup(cleaned)
    }
  }
  
  if (!analysis.isJson) {
    return (
      <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md">
        <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 mb-2">
          <AlertTriangle size={16} />
          <span className="text-sm font-medium">Not valid JSON content</span>
        </div>
        <pre className="text-sm font-mono whitespace-pre-wrap text-gray-800 dark:text-gray-200">
          {content}
        </pre>
      </div>
    )
  }
  
  if (!validation.isValid) {
    return (
      <div className="bg-red-50 dark:bg-red-900/20 p-4 rounded-md border border-red-200 dark:border-red-800">
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400 mb-2">
          <AlertTriangle size={16} />
          <span className="text-sm font-medium">Invalid JSON</span>
        </div>
        <p className="text-sm text-red-700 dark:text-red-300 mb-3">{validation.error}</p>
        <pre className="text-sm font-mono whitespace-pre-wrap text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-900 p-2 rounded">
          {content}
        </pre>
      </div>
    )
  }
  
  return (
    <div className="bg-gray-50 dark:bg-gray-900 p-4 rounded-md border border-gray-200 dark:border-gray-700">
      {/* Header with actions */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">JSON Content</span>
          {analysis.isWrappedInMarkdown && (
            <span className="text-xs bg-amber-100 dark:bg-amber-900/30 text-amber-800 dark:text-amber-200 px-2 py-1 rounded">
              Legacy Format
            </span>
          )}
          <span className="text-xs text-gray-500 dark:text-gray-400">
            {analysis.structure} • depth: {analysis.depth}
          </span>
        </div>
        
        <div className="flex items-center gap-2">
          {analysis.isWrappedInMarkdown && onCleanup && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleCleanup}
              className="flex items-center gap-1 text-xs"
            >
              <Wrench size={12} />
              Clean up
            </Button>
          )}
          
          <Button
            variant="outline"
            size="sm"
            onClick={handleCopy}
            className="flex items-center gap-1 text-xs"
          >
            {copiedToClipboard ? <Check size={12} /> : <Copy size={12} />}
            {copiedToClipboard ? 'Copied!' : 'Copy'}
          </Button>
          
          {onEdit && (
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="text-xs"
            >
              Edit
            </Button>
          )}
        </div>
      </div>
      
      {/* JSON Tree View */}
      <div className="bg-white dark:bg-gray-800 p-3 rounded border border-gray-200 dark:border-gray-600 font-mono text-sm overflow-auto max-h-[70vh]">
        <JsonNode data={validation.parsed} />
      </div>
    </div>
  )
}
