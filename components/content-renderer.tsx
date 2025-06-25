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
      setRenderedContent(
        <div className="text-gray-500 dark:text-gray-400 italic min-h-[60vh] flex items-center justify-center">
          No content available
        </div>,
      )
    } else if (typeof content === "string") {
      if (isMermaidDiagram(content)) {
        setRenderedContent(
          <div className="min-h-[60vh]">
            <MermaidRenderer content={content} />
          </div>,
        )
      } else {
        // Assume it's markdown
        setRenderedContent(
          <div className="min-h-[60vh]">
            <MarkdownContent content={content} />
          </div>,
        )
      }
    } else if (typeof content === "object") {
      // For objects, format as JSON with simple styling
      setRenderedContent(
        <div className="min-h-[60vh]">
          <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
            <pre className="text-sm font-mono whitespace-pre-wrap">
              <code className="text-gray-800 dark:text-gray-200">{JSON.stringify(content, null, 2)}</code>
            </pre>
          </div>
        </div>,
      )
    } else {
      // For other types, convert to string
      setRenderedContent(
        <div className="min-h-[60vh]">
          <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-md overflow-auto">
            <pre className="text-sm font-mono whitespace-pre-wrap">
              <code className="text-gray-800 dark:text-gray-200">{String(content)}</code>
            </pre>
          </div>
        </div>,
      )
    }
  }, [content])

  return <div className="w-full">{renderedContent}</div>
}
