"use client"

import { useEffect, useRef, useState } from "react"
import mermaid from "mermaid"
import { Maximize, ZoomIn, ZoomOut } from "lucide-react"
import { useTheme } from "@/components/theme-provider"

interface MermaidRendererProps {
  chart: string
}

export function MermaidRenderer({ chart }: MermaidRendererProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [svgContent, setSvgContent] = useState<string>("")
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const { theme } = useTheme()

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: true,
      theme: theme === "dark" ? "dark" : "default",
      securityLevel: "loose",
      fontFamily: "sans-serif",
    })

    const renderChart = async () => {
      try {
        setError(null)
        const { svg } = await mermaid.render("mermaid-svg-" + Math.random().toString(36).substring(2, 10), chart)
        setSvgContent(svg)
      } catch (err) {
        console.error("Mermaid rendering error:", err)
        setError("Failed to render diagram. Please check your Mermaid syntax.")
      }
    }

    renderChart()
  }, [chart, theme])

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen().catch((err) => {
        console.error(`Error attempting to enable fullscreen: ${err.message}`)
      })
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement)
    }

    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange)
    }
  }, [])

  const zoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.25, 3))
  }

  const zoomOut = () => {
    setZoomLevel((prev) => Math.max(prev - 0.25, 0.5))
  }

  return (
    <div className="mermaid-container my-6 relative" ref={containerRef}>
      {error ? (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 p-4 rounded-md">
          <p className="font-medium">Error rendering diagram</p>
          <p className="text-sm mt-1">{error}</p>
          <pre className="mt-2 text-xs bg-red-100 dark:bg-red-900/40 p-2 rounded overflow-auto">{chart}</pre>
        </div>
      ) : (
        <>
          <div className="absolute top-2 right-2 flex space-x-2 z-10 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm rounded-md p-1 shadow-sm">
            <button onClick={zoomIn} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded" title="Zoom in">
              <ZoomIn size={16} className="text-gray-600 dark:text-gray-300" />
            </button>
            <button onClick={zoomOut} className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded" title="Zoom out">
              <ZoomOut size={16} className="text-gray-600 dark:text-gray-300" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="p-1 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"
              title={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              <Maximize size={16} className="text-gray-600 dark:text-gray-300" />
            </button>
          </div>
          <div
            className="mermaid-svg-container overflow-auto bg-white dark:bg-gray-800 p-4 rounded-md border border-gray-200 dark:border-gray-700"
            style={{
              transform: `scale(${zoomLevel})`,
              transformOrigin: "top left",
              height: isFullscreen ? "100vh" : "auto",
              transition: "transform 0.2s ease",
            }}
            dangerouslySetInnerHTML={{ __html: svgContent }}
          />
        </>
      )}
    </div>
  )
}
