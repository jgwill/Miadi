"use client"

/**
 * DiagramViewport — pan, zoom and fit for any SVG diagram (jgwill/Miadi#679).
 *
 * The SVG is laid out at its natural size (its viewBox) and moved with a CSS
 * transform inside a clipped frame. It opens fitted, unless fitting would shrink
 * the text below READABLE_ZOOM: then it opens at that zoom on the diagram's start
 * (its left edge when wide, its top when tall), and Fit shows the whole. The view
 * follows frame resizes until the viewer zooms or pans.
 *
 * inline      The page keeps its scroll: Ctrl/⌘ + wheel (or a trackpad pinch)
 *             zooms, a mouse drag pans, touch scrolls the page. A diagram that
 *             reads at the frame's width is shown whole, never enlarged, and the
 *             page scrolls past it. A wider one opens readable in a frame capped
 *             at `maxHeight`.
 * fullscreen  Fills its positioned parent. The wheel zooms, any pointer pans,
 *             two fingers pinch.
 *
 * Keys when the frame has focus: + and - zoom, 0 fits, 1 shows actual size,
 * arrows pan. A drag never turns into a click, so a consumer can listen for
 * clicks on diagram elements (the lattice selects its nodes that way).
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, MouseEvent as ReactMouseEvent } from "react"
import { Download, Maximize2, Minimize2, Scan, ZoomIn, ZoomOut } from "lucide-react"

export interface DiagramViewportProps {
  /** SVG markup, such as Mermaid's render output. */
  svg: string
  mode?: "inline" | "fullscreen"
  /** Inline only: the tallest the frame grows, in px. Default 640. */
  maxHeight?: number
  onFullscreen?: () => void
  onExitFullscreen?: () => void
  onDownload?: () => void
  className?: string
}

type View = { x: number; y: number; k: number }

const MIN_ZOOM = 0.1
const MAX_ZOOM = 4
const PAD = 16
/** Room left for the toolbar above a fullscreen diagram. */
const TOOLBAR_ROOM = 56
const DRAG_THRESHOLD = 4
/** Mermaid draws labels at 16px; below this zoom they fall under 12px. */
const READABLE_ZOOM = 0.75

const clampZoom = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k))

export function DiagramViewport({
  svg,
  mode = "inline",
  maxHeight = 640,
  onFullscreen,
  onExitFullscreen,
  onDownload,
  className,
}: DiagramViewportProps) {
  const inline = mode === "inline"
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null)
  const [view, setView] = useState<View>({ x: 0, y: 0, k: 1 })
  const [frameHeight, setFrameHeight] = useState<number>()
  const viewRef = useRef(view)
  viewRef.current = view

  // Once the viewer zooms or pans, a resize no longer refits the view.
  const touched = useRef(false)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const drag = useRef<{ startX: number; startY: number; x: number; y: number; dragging: boolean } | null>(null)
  const pinchDistance = useRef<number | null>(null)
  const swallowClick = useRef(false)
  // "start" opens readable, "whole" is what Fit asks for. Resizes keep the last one.
  const fitMode = useRef<"start" | "whole">("start")

  // Place the SVG at its natural size.
  useLayoutEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    stage.innerHTML = svg
    const el = stage.querySelector("svg")
    const box = el?.viewBox?.baseVal
    if (!el || !box || !box.width || !box.height) {
      setNatural(null)
      return
    }
    el.setAttribute("width", String(box.width))
    el.setAttribute("height", String(box.height))
    el.style.maxWidth = "none"
    el.style.width = `${box.width}px`
    el.style.height = `${box.height}px`
    el.style.display = "block"
    touched.current = false
    fitMode.current = "start"
    setNatural({ w: box.width, h: box.height })
  }, [svg])

  const fit = useCallback(() => {
    const frame = frameRef.current
    if (!frame || !natural) return
    const fw = frame.clientWidth
    const start = fitMode.current === "start"
    const wide = natural.w >= natural.h
    let k: number
    let partial = false
    let h: number
    let top = 0

    if (inline) {
      // As wide as the frame, never enlarged. Readable that way: show all of it
      // and let the page scroll, as a plain image would.
      const widthFit = Math.min(1, (fw - PAD * 2) / natural.w)
      if (start && widthFit >= READABLE_ZOOM) {
        k = widthFit
      } else if (start) {
        k = READABLE_ZOOM
        partial = true
      } else {
        k = Math.min(widthFit, (maxHeight - PAD * 2) / natural.h)
      }
      h = natural.h * k + PAD * 2
      if (partial || !start) h = Math.min(maxHeight, h)
      setFrameHeight(h)
    } else {
      top = TOOLBAR_ROOM
      h = frame.clientHeight - TOOLBAR_ROOM
      k = clampZoom(Math.min(2, (fw - PAD * 2) / natural.w, (h - PAD * 2) / natural.h))
      if (start && k < READABLE_ZOOM) {
        k = READABLE_ZOOM
        partial = true
      }
    }

    k = clampZoom(k)
    setView({
      k,
      x: partial && wide ? PAD : (fw - natural.w * k) / 2,
      y: partial && !wide ? top + PAD : top + (h - natural.h * k) / 2,
    })
  }, [natural, inline, maxHeight])

  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !natural) return
    fit()
    const observer = new ResizeObserver(() => {
      if (!touched.current) fit()
    })
    observer.observe(frame)
    return () => observer.disconnect()
  }, [natural, fit])

  const zoomAt = useCallback((cx: number, cy: number, factor: number) => {
    touched.current = true
    setView((v) => {
      const k = clampZoom(v.k * factor)
      const r = k / v.k
      return { k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }
    })
  }, [])

  const zoomAtCenter = useCallback(
    (factor: number) => {
      const frame = frameRef.current
      if (frame) zoomAt(frame.clientWidth / 2, frame.clientHeight / 2, factor)
    },
    [zoomAt],
  )

  const actualSize = useCallback(() => zoomAtCenter(1 / viewRef.current.k), [zoomAtCenter])

  const refit = useCallback(() => {
    touched.current = false
    fitMode.current = "whole"
    fit()
  }, [fit])

  // React registers wheel listeners as passive, and zooming must cancel the scroll.
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const onWheel = (e: WheelEvent) => {
      if (inline && !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      const rect = frame.getBoundingClientRect()
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, Math.exp(-e.deltaY * 0.0015))
    }
    frame.addEventListener("wheel", onWheel, { passive: false })
    return () => frame.removeEventListener("wheel", onWheel)
  }, [inline, zoomAt])

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (inline && e.pointerType !== "mouse") return
    if (e.pointerType === "mouse") {
      if (e.button !== 0) return
      // A press here pans; it must not start a text selection. Clicks still arrive.
      e.preventDefault()
      e.currentTarget.focus({ preventScroll: true })
    }
    swallowClick.current = false
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 1) {
      const { x, y } = viewRef.current
      drag.current = { startX: e.clientX, startY: e.clientY, x, y, dragging: false }
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      pinchDistance.current = Math.hypot(a.x - b.x, a.y - b.y)
      drag.current = null
    }
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (pinchDistance.current !== null && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y)
      const rect = e.currentTarget.getBoundingClientRect()
      zoomAt((a.x + b.x) / 2 - rect.left, (a.y + b.y) / 2 - rect.top, distance / pinchDistance.current)
      pinchDistance.current = distance
      swallowClick.current = true
      return
    }

    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      // Capture only once it is a drag: capturing on press would retarget a plain click.
      d.dragging = true
      touched.current = true
      e.currentTarget.setPointerCapture(e.pointerId)
    }
    setView((v) => ({ ...v, x: d.x + dx, y: d.y + dy }))
  }

  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.dragging) swallowClick.current = true
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinchDistance.current = null
    if (pointers.current.size === 0) drag.current = null
  }

  const onClickCapture = (e: ReactMouseEvent) => {
    if (!swallowClick.current) return
    swallowClick.current = false
    e.stopPropagation()
    e.preventDefault()
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = 48
    const keys: Record<string, () => void> = {
      "+": () => zoomAtCenter(1.25),
      "=": () => zoomAtCenter(1.25),
      "-": () => zoomAtCenter(0.8),
      "0": refit,
      "1": actualSize,
      ArrowLeft: () => pan(step, 0),
      ArrowRight: () => pan(-step, 0),
      ArrowUp: () => pan(0, step),
      ArrowDown: () => pan(0, -step),
    }
    const action = keys[e.key]
    if (!action) return
    e.preventDefault()
    action()
  }

  const pan = (dx: number, dy: number) => {
    touched.current = true
    setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }))
  }

  return (
    <div className={`${inline ? "relative" : "absolute inset-0"} ${className ?? ""}`}>
      <div
        ref={frameRef}
        tabIndex={0}
        role="group"
        aria-label="Diagram. Drag to pan, Ctrl or Command with the wheel to zoom. Keys: plus and minus zoom, 0 fits, 1 shows actual size, arrows pan."
        className={`relative select-none overflow-hidden rounded-md outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-grab active:cursor-grabbing ${
          inline ? "" : "h-full touch-none"
        }`}
        style={inline ? { height: frameHeight } : undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onClickCapture={onClickCapture}
        onKeyDown={onKeyDown}
        onDoubleClick={refit}
      >
        <div
          ref={stageRef}
          className="absolute left-0 top-0 origin-top-left will-change-transform"
          style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}
        />
      </div>

      <div
        className={`absolute z-10 flex items-center gap-0.5 rounded-md border border-neutral-200 bg-white/90 p-0.5 shadow-sm backdrop-blur dark:border-neutral-700 dark:bg-neutral-800/90 ${
          inline ? "right-2 top-2" : "right-14 top-3"
        }`}
      >
        <ToolButton label="Zoom out" onClick={() => zoomAtCenter(0.8)} disabled={view.k <= MIN_ZOOM}>
          <ZoomOut className="h-4 w-4" />
        </ToolButton>
        <button
          type="button"
          onClick={actualSize}
          title="Actual size (1)"
          className="w-12 rounded px-1 py-1 text-center text-xs tabular-nums text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-700"
        >
          {Math.round(view.k * 100)}%
        </button>
        <ToolButton label="Zoom in" onClick={() => zoomAtCenter(1.25)} disabled={view.k >= MAX_ZOOM}>
          <ZoomIn className="h-4 w-4" />
        </ToolButton>
        <ToolButton label="Fit (0, or double-click)" onClick={refit}>
          <Scan className="h-4 w-4" />
        </ToolButton>
        {onDownload && (
          <ToolButton label="Download SVG" onClick={onDownload}>
            <Download className="h-4 w-4" />
          </ToolButton>
        )}
        {onFullscreen && (
          <ToolButton label="Full screen" onClick={onFullscreen}>
            <Maximize2 className="h-4 w-4" />
          </ToolButton>
        )}
        {onExitFullscreen && (
          <ToolButton label="Exit full screen" onClick={onExitFullscreen}>
            <Minimize2 className="h-4 w-4" />
          </ToolButton>
        )}
      </div>

      {inline && natural && (
        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
          Drag to pan · Ctrl/⌘ + scroll to zoom · double-click or Fit shows the whole diagram
        </p>
      )}
    </div>
  )
}

function ToolButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="rounded p-1.5 text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-200 dark:hover:bg-neutral-700"
    >
      {children}
    </button>
  )
}
