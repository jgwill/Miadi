"use client"

import { useEffect, useState, useCallback } from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { DiagramViewport } from "@/components/diagram-viewport"

interface MermaidRendererProps {
  chart?: string
  content?: string
  /** Optional title shown in fullscreen mode */
  title?: string
  /** Allow fullscreen expansion (default: true) */
  allowFullscreen?: boolean
  /** Custom className for the container */
  className?: string
  /**
   * Theme override: "default" | "dark" | "forest" | "neutral". The default,
   * "auto", follows the page: "dark" while <html> carries the `dark` class.
   */
  theme?: "auto" | "default" | "dark" | "forest" | "neutral"
  /** Tallest the inline view grows before it scales the diagram down, in px. */
  maxHeight?: number
}

/** Whether <html> carries the `dark` class, kept current as the theme switches. */
function usePageIsDark(): boolean {
  const [dark, setDark] = useState(
    () => typeof document !== "undefined" && document.documentElement.classList.contains("dark"),
  )
  useEffect(() => {
    const root = document.documentElement
    const read = () => setDark(root.classList.contains("dark"))
    read()
    const observer = new MutationObserver(read)
    observer.observe(root, { attributes: true, attributeFilter: ["class"] })
    return () => observer.disconnect()
  }, [])
  return dark
}

export function MermaidRenderer({
  chart,
  content,
  title,
  allowFullscreen = true,
  className,
  theme = "auto",
  maxHeight,
}: MermaidRendererProps) {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [svgContent, setSvgContent] = useState<string>("")
  const [isFullscreen, setIsFullscreen] = useState(false)
  const pageIsDark = usePageIsDark()
  const mermaidTheme = theme === "auto" ? (pageIsDark ? "dark" : "default") : theme

  const diagramContent = chart || content || ""

  // Render the diagram and store SVG
  useEffect(() => {
    const renderDiagram = async () => {
      if (!diagramContent) {
        setIsLoading(false)
        return
      }

      try {
        setIsLoading(true)
        setError(null)

        const mermaid = await import("mermaid")

        // Natural size: DiagramViewport fits, zooms and pans it.
        mermaid.default.initialize({
          startOnLoad: false,
          theme: mermaidTheme,
          securityLevel: "loose",
          fontFamily: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace",
          flowchart: {
            useMaxWidth: false,
            htmlLabels: true,
            curve: "basis",
          },
          sequence: {
            useMaxWidth: false,
            wrap: true,
          },
        })

        const id = `mermaid-${Math.random().toString(36).substr(2, 9)}`
        const { svg } = await mermaid.default.render(id, diagramContent)
        setSvgContent(svg)
      } catch (err) {
        console.error("Mermaid rendering error:", err)
        setError(err instanceof Error ? err.message : "Failed to render diagram")
      } finally {
        setIsLoading(false)
      }
    }

    renderDiagram()
  }, [diagramContent, mermaidTheme])

  const handleDownload = useCallback(() => {
    if (!svgContent) return
    const blob = new Blob([svgContent], { type: "image/svg+xml" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `${title || "diagram"}.svg`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, [svgContent, title])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-6 sm:p-8 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
        <div className="flex items-center gap-2 text-neutral-500 dark:text-neutral-400 text-sm">
          <div className="w-4 h-4 border-2 border-neutral-300 dark:border-neutral-600 border-t-neutral-600 dark:border-t-neutral-300 rounded-full animate-spin" />
          <span>Rendering diagram...</span>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
        <div className="text-red-800 dark:text-red-200 font-medium text-sm">Diagram Error</div>
        <div className="text-red-600 dark:text-red-400 text-xs mt-1">{error}</div>
        <details className="mt-2">
          <summary className="text-xs text-red-500 cursor-pointer">Show source</summary>
          <pre className="mt-2 text-xs bg-red-100 dark:bg-red-900/40 p-2 rounded overflow-auto max-h-32">
            {diagramContent}
          </pre>
        </details>
      </div>
    )
  }

  if (!svgContent) {
    return (
      <div className="flex items-center justify-center p-6 bg-neutral-100 dark:bg-neutral-800 rounded-lg text-neutral-500 dark:text-neutral-400 text-sm">
        No diagram content
      </div>
    )
  }

  return (
    <>
      <DiagramViewport
        svg={svgContent}
        mode="inline"
        maxHeight={maxHeight}
        className={className}
        onDownload={handleDownload}
        onFullscreen={allowFullscreen ? () => setIsFullscreen(true) : undefined}
      />

      {allowFullscreen && (
        <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
          <DialogContent className="max-w-[100vw] w-[100vw] h-[100dvh] max-h-[100dvh] p-0 sm:rounded-none border-0 bg-white dark:bg-neutral-900">
            <DialogHeader className="sr-only">
              <DialogTitle>{title || "Diagram"}</DialogTitle>
              <DialogDescription>Fullscreen view of the diagram</DialogDescription>
            </DialogHeader>
            <div className="pointer-events-none absolute left-4 top-4 z-10 hidden truncate pr-80 text-sm font-medium text-neutral-700 dark:text-neutral-200 sm:block">
              {title || "Diagram"}
            </div>
            <DiagramViewport
              svg={svgContent}
              mode="fullscreen"
              onDownload={handleDownload}
              onExitFullscreen={() => setIsFullscreen(false)}
            />
          </DialogContent>
        </Dialog>
      )}
    </>
  )
}
