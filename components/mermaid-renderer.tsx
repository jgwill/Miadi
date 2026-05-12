"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import { Maximize2, Minimize2, ZoomIn, ZoomOut, RotateCcw, Download } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"

interface MermaidRendererProps {
  chart?: string
  content?: string
  /** Optional title shown in fullscreen mode */
  title?: string
  /** Allow fullscreen expansion (default: true) */
  allowFullscreen?: boolean
  /** Custom className for the container */
  className?: string
  /** Theme override: "default" | "dark" | "forest" | "neutral" */
  theme?: "default" | "dark" | "forest" | "neutral"
}

export function MermaidRenderer({
  chart,
  content,
  title,
  allowFullscreen = true,
  className,
  theme = "default",
}: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const fullscreenContainerRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [svgContent, setSvgContent] = useState<string>("")
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [zoom, setZoom] = useState(1)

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

        mermaid.default.initialize({
          startOnLoad: false,
          theme: theme,
          securityLevel: "loose",
          fontFamily: "ui-monospace, SFMono-Regular, 'SF Mono', Menlo, monospace",
          flowchart: {
            useMaxWidth: true,
            htmlLabels: true,
            curve: "basis",
          },
          sequence: {
            useMaxWidth: true,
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
  }, [diagramContent, theme])

  // Update container when SVG changes
  useEffect(() => {
    if (svgContent && containerRef.current) {
      containerRef.current.innerHTML = svgContent
      // Make SVG responsive
      const svgEl = containerRef.current.querySelector("svg")
      if (svgEl) {
        svgEl.style.maxWidth = "100%"
        svgEl.style.height = "auto"
      }
    }
  }, [svgContent])

  // Update fullscreen container
  useEffect(() => {
    if (svgContent && fullscreenContainerRef.current && isFullscreen) {
      fullscreenContainerRef.current.innerHTML = svgContent
      const svgEl = fullscreenContainerRef.current.querySelector("svg")
      if (svgEl) {
        svgEl.style.maxWidth = "100%"
        svgEl.style.height = "auto"
        svgEl.style.transform = `scale(${zoom})`
        svgEl.style.transformOrigin = "center center"
        svgEl.style.transition = "transform 0.2s ease-out"
      }
    }
  }, [svgContent, isFullscreen, zoom])

  const handleZoomIn = useCallback(() => {
    setZoom((z) => Math.min(z + 0.25, 3))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom((z) => Math.max(z - 0.25, 0.5))
  }, [])

  const handleResetZoom = useCallback(() => {
    setZoom(1)
  }, [])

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
      {/* Main inline view */}
      <div className={`relative group ${className || ""}`}>
        {/* Toolbar - visible on hover or always on touch devices */}
        {allowFullscreen && (
          <div className="absolute top-2 right-2 z-10 flex gap-1 opacity-0 group-hover:opacity-100 sm:transition-opacity touch-auto">
            <button
              onClick={() => setIsFullscreen(true)}
              className="p-2 bg-white/90 dark:bg-neutral-800/90 backdrop-blur rounded-md shadow-sm border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-100 dark:hover:bg-neutral-700 transition-colors touch-manipulation"
              aria-label="View fullscreen"
            >
              <Maximize2 className="w-4 h-4 text-neutral-600 dark:text-neutral-300" />
            </button>
          </div>
        )}

        {/* Mobile hint to tap for fullscreen */}
        {allowFullscreen && (
          <button
            onClick={() => setIsFullscreen(true)}
            className="sm:hidden absolute inset-0 z-[5]"
            aria-label="Tap to view fullscreen"
          />
        )}

        {/* Diagram container - horizontal scroll on mobile */}
        <div className="overflow-x-auto overflow-y-hidden -mx-4 px-4 sm:mx-0 sm:px-0">
          <div
            ref={containerRef}
            className="mermaid-container min-w-[300px] flex justify-center py-4"
          />
        </div>

        {/* Mobile fullscreen hint */}
        {allowFullscreen && (
          <div className="sm:hidden text-center text-xs text-neutral-400 dark:text-neutral-500 pb-2">
            Tap diagram to expand
          </div>
        )}
      </div>

      {/* Fullscreen Dialog */}
      <Dialog open={isFullscreen} onOpenChange={setIsFullscreen}>
        <DialogContent className="max-w-[100vw] w-[100vw] h-[100dvh] max-h-[100dvh] p-0 sm:rounded-none border-0 bg-white dark:bg-neutral-900">
          <DialogHeader className="sr-only">
            <DialogTitle>{title || "Diagram"}</DialogTitle>
            <DialogDescription>Fullscreen view of the diagram</DialogDescription>
          </DialogHeader>
          
          {/* Fullscreen toolbar */}
          <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between p-3 sm:p-4 bg-gradient-to-b from-white/95 dark:from-neutral-900/95 to-transparent">
            {/* Title */}
            <div className="text-sm font-medium text-neutral-700 dark:text-neutral-200 truncate pr-4">
              {title || "Diagram"}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-1 sm:gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                className="h-8 w-8 sm:h-9 sm:w-9"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </Button>
              
              <span className="text-xs text-neutral-500 dark:text-neutral-400 w-12 text-center tabular-nums">
                {Math.round(zoom * 100)}%
              </span>
              
              <Button
                variant="ghost"
                size="icon"
                onClick={handleZoomIn}
                disabled={zoom >= 3}
                className="h-8 w-8 sm:h-9 sm:w-9"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </Button>
              
              <Button
                variant="ghost"
                size="icon"
                onClick={handleResetZoom}
                className="h-8 w-8 sm:h-9 sm:w-9"
                aria-label="Reset zoom"
              >
                <RotateCcw className="w-4 h-4" />
              </Button>

              <div className="w-px h-5 bg-neutral-200 dark:bg-neutral-700 mx-1 hidden sm:block" />

              <Button
                variant="ghost"
                size="icon"
                onClick={handleDownload}
                className="h-8 w-8 sm:h-9 sm:w-9 hidden sm:flex"
                aria-label="Download SVG"
              >
                <Download className="w-4 h-4" />
              </Button>

              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsFullscreen(false)}
                className="h-8 w-8 sm:h-9 sm:w-9"
                aria-label="Exit fullscreen"
              >
                <Minimize2 className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Diagram area with pan/scroll */}
          <div className="absolute inset-0 pt-14 overflow-auto overscroll-contain touch-pan-x touch-pan-y">
            <div className="min-h-full min-w-full flex items-center justify-center p-4 sm:p-8">
              <div
                ref={fullscreenContainerRef}
                className="mermaid-fullscreen transition-transform"
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
