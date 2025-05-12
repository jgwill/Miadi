"use client"

import type React from "react"

import { useState, useEffect } from "react"
import { MarkdownContent } from "@/app/components/markdown-content"
import { MermaidRenderer } from "@/components/mermaid-renderer"

interface ContentRendererProps {
  content: any
}

export function ContentRenderer({ content }: ContentRendererProps) {
  const [renderedContent, setRenderedContent] = useState<React.ReactNode | null>(null)

  useEffect(() => {
    // Function to determine if content is a mermaid diagram
    const isMermaidDiagram = (text: string) => {
      return (
        typeof text === "string" &&
        (text.trim().startsWith("graph ") ||
          text.trim().startsWith("flowchart ") ||
          text.trim().startsWith("sequenceDiagram") ||
          text.trim().startsWith("classDiagram") ||
          text.trim().startsWith("stateDiagram") ||
          text.trim().startsWith("erDiagram") ||
          text.trim().startsWith("gantt") ||
          text.trim().startsWith("pie"))
      )
    }

    // Render content based on type
    if (content === null || content === undefined) {
      setRenderedContent(<div className="text-gray-500 dark:text-gray-400 italic">No content available</div>)
    } else if (typeof content === "string") {
      if (isMermaidDiagram(content)) {
        setRenderedContent(<MermaidRenderer content={content} />)
      } else {
        // Assume it's markdown
        setRenderedContent(
          <div className="prose dark:prose-invert max-w-none min-h-[60vh]">
            <MarkdownContent content={content} />
          </div>,
        )
      }
    } else if (typeof content === "object") {
      // For objects, format as JSON
      setRenderedContent(
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto text-sm font-mono min-h-[60vh]">
          {JSON.stringify(content, null, 2)}
        </pre>,
      )
    } else {
      // For other types, convert to string
      setRenderedContent(
        <pre className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto text-sm min-h-[60vh]">
          {String(content)}
        </pre>,
      )
    }
  }, [content])

  return <div className="w-full min-h-[60vh]">{renderedContent}</div>
}
