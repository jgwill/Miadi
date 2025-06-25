"use client"

import { useEffect, useRef, useState } from "react"

interface MermaidRendererProps {
  chart?: string
  content?: string
}

export function MermaidRenderer({ chart, content }: MermaidRendererProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const diagramContent = chart || content || ""

  useEffect(() => {
    const renderDiagram = async () => {
      if (!diagramContent || !ref.current) {
        setIsLoading(false)
        return
      }

      try {
        setIsLoading(true)
        setError(null)

        // Dynamic import of mermaid
        const mermaid = await import("mermaid")

        // Initialize mermaid with configuration
        mermaid.default.initialize({
          startOnLoad: false,
          theme: "default",
          securityLevel: "loose",
          fontFamily: "monospace",
        })

        // Clear the container
        ref.current.innerHTML = ""

        // Generate unique ID for this diagram
        const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`

        // Render the diagram
        const { svg } = await mermaid.default.render(id, diagramContent)

        if (ref.current) {
          ref.current.innerHTML = svg
        }
      } catch (err) {
        console.error("Mermaid rendering error:", err)
        setError(err instanceof Error ? err.message : "Failed to render diagram")
      } finally {
        setIsLoading(false)
      }
    }

    renderDiagram()
  }, [diagramContent])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8 bg-gray-50 dark:bg-gray-800 rounded-md">
        <div className="text-gray-500 dark:text-gray-400">Loading diagram...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
        <div className="text-red-800 dark:text-red-200 font-medium">Diagram Error</div>
        <div className="text-red-600 dark:text-red-400 text-sm mt-1">{error}</div>
        <pre className="mt-2 text-xs bg-red-100 dark:bg-red-900/40 p-2 rounded overflow-auto">{diagramContent}</pre>
      </div>
    )
  }

  return (
    <div className="flex justify-center my-4">
      <div ref={ref} className="mermaid-container max-w-full overflow-auto" style={{ minHeight: "100px" }} />
    </div>
  )
}
