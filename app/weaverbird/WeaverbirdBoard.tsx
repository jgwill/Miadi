"use client"

/**
 * One drawing from a repository, drawn read-only with the loom's own canvases
 * (`@miadi/stateloom-canvas`), in the Chronicle's palette (rispecs/weaverbird/SPEC.md, the canvas
 * page). The same canvases as the episode room (app/chronicle/components/EpisodeDiagrams.tsx),
 * without its marks and its stage: a repository drawing has no sidecar to write to yet.
 *
 * A decision model or a system has no board in this canvas version: its document is shown
 * as written.
 */

import "@miadi/stateloom-canvas/styles.css"
import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import {
  EntityRelationshipCanvas,
  SequenceCanvas,
  StateMachineCanvas,
  childStatesAt,
  drawableSequence,
  erdAutoLayout,
  findState,
  fitToBoxes,
  IDENTITY_VIEWPORT,
  panBy,
  placeLabels,
  zoomTo,
  routeEdges,
  sequenceLayout,
  themeStyle,
  zoomAt,
  type CanvasTheme,
  type Viewport,
} from "@miadi/stateloom-canvas"
import { autoLayout } from "@miadi/stateloom-react"
import {
  erdElementBoxes,
  machineElementBoxes,
  sequenceElementBoxes,
  unionBox,
  type Box,
  type ElementBox,
  type EntityRelationshipDefinition,
  type SequenceDefinition,
  type StateMachineDefinition,
} from "@miadi/stateloom-protocol"
import { Check, Copy, Expand, FileJson, Move, Shrink, Terminal, TextSelect } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import type { WeaverbirdKind } from "@/lib/weaverbird/repo-drawing"

/** The loom's dark surface in the Chronicle's palette, as the episode room draws it. */
const THEME: Partial<CanvasTheme> = {
  surface: PALETTE.canvas,
  nodeFill: PALETTE.card,
  nodeStroke: PALETTE.border,
  compositeFill: PALETTE.panelAlt,
  finalFill: PALETTE.cardAlt,
  // Read-only: nothing on this board is selected or opened, so no gold (critic fourth pass U43).
  accent: PALETTE.muted,
  accentFill: PALETTE.panelAlt,
  accentInk: PALETTE.textDim,
  danger: "#ff7b72",
  drawSource: PALETTE.muted,
  entry: PALETTE.textDim2,
  exit: PALETTE.muted,
  composite: PALETTE.faint,
  active: PALETTE.accent,
  edge: PALETTE.muted,
  chipFill: PALETTE.panel,
  chipStroke: PALETTE.borderMid,
  label: PALETTE.textStrong,
  // Attribute rows: #959595 holds 5.1:1 on the node fill; #8a8a8a fell at 4.5 (critic second pass U5).
  muted: PALETTE.faint,
  // A UK or PK badge is marked by this colour alone: #959595 holds 5.1:1 on the node fill (critic U8).
  faint: PALETTE.faint,
  panelBg: "rgb(28 28 28 / 0.96)",
  panelBorder: PALETTE.border,
  panelHover: PALETTE.cardAlt,
}

const NARROW_PX = 600

const BOARD: CSSProperties = {
  position: "relative",
  height: "min(70vh, 720px)",
  minHeight: 380,
  borderRadius: 10,
  overflow: "hidden",
  border: `1px solid ${PALETTE.border}`,
  background: PALETTE.canvas,
  touchAction: "none",
}

const ICON_BUTTON: CSSProperties = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "0 0 auto",
  width: 34, height: 34, borderRadius: 9, border: `1px solid ${PALETTE.border}`, color: PALETTE.textDim,
}

function safely<T>(f: () => T, fallback: T): T {
  try {
    return f()
  } catch {
    return fallback
  }
}

export function WeaverbirdBoard({ kind, definition, name }: { kind: WeaverbirdKind; definition: unknown; name: string }) {
  const board = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState<Viewport>(IDENTITY_VIEWPORT)
  const [path, setPath] = useState<string[]>([])
  // Fitted whole, or at the reading scale it opens at: the one button goes from one to the other (critic U17).
  const [whole, setWhole] = useState(false)

  const machine = kind === "machine" ? (definition as StateMachineDefinition) : null
  const erd = kind === "erd" ? (definition as EntityRelationshipDefinition) : null
  const sequence = useMemo(() => (kind === "sequence" ? safely(() => drawableSequence(definition as SequenceDefinition), null) : null), [kind, definition])

  const machinePositions = useMemo(() => (machine ? safely(() => autoLayout(machine), {}) : {}), [machine])
  const erdPositions = useMemo(() => (erd ? safely(() => erdAutoLayout(erd), {}) : {}), [erd])
  const layout = useMemo(() => (sequence ? safely(() => sequenceLayout(sequence), null) : null), [sequence])

  const boxes = useMemo<ElementBox[]>(() => {
    if (machine?.state) return safely(() => machineElementBoxes(childStatesAt(machine.state, path), machinePositions), [])
    if (erd) return safely(() => erdElementBoxes(erd, erdPositions, { rows: true }), [])
    if (sequence && layout) return safely(() => sequenceElementBoxes(sequence, layout), [])
    return []
  }, [machine, erd, sequence, layout, path, machinePositions, erdPositions])

  /**
   * Where the ERD canvas puts its relation labels, placed as it places them (its edge router and
   * chip placer): the element boxes leave them out, and a fit that does not count them cuts them.
   */
  const labelBoxes = useMemo<Box[]>(() => {
    if (!erd) return []
    return safely(() => {
      const seen = new Set<string>()
      const entities = (erd.entities ?? []).filter((e) => e?.name && !seen.has(e.name) && erdPositions[e.name] && seen.add(e.name))
      const indexOf = new Map(entities.map((e, i) => [e.name, `e${i}`]))
      const drawn = (erd.relationships ?? []).filter((r) => r && indexOf.has(r.from) && indexOf.has(r.to))
      const curves = routeEdges(drawn.map((r) => ({ from: indexOf.get(r.from)!, to: indexOf.get(r.to)! })), (id: string) => erdPositions[entities[Number(id.slice(1))].name])
      const pending = drawn.map((rel, i) => ({ event: rel.label ?? "", at: curves[i].at })).filter((l) => l.event)
      return placeLabels(pending, entities.map((e) => erdPositions[e.name])).map((s) => ({ x: s.x, y: s.y, width: s.width, height: s.height }))
    }, [])
  }, [erd, erdPositions])

  /** Fit what is shown. `whole` fits all of it; otherwise a drawing too large to read at that scale opens legible at its top. */
  /** Back to the scale the board opened at, about the board's centre: the place the person reached is kept (critic third pass U21). */
  const toReading = useCallback(() => {
    const rect = board.current?.getBoundingClientRect()
    if (!rect?.width) return
    const reading = rect.width < NARROW_PX ? 0.85 : 1
    setViewport((v) => zoomTo(v, reading, { x: rect.width / 2, y: rect.height / 2 }))
  }, [])

  const fit = useCallback(
    (whole: boolean) => {
      const rect = board.current?.getBoundingClientRect()
      if (!rect?.width || !boxes.length) return
      const tops = boxes.filter((b) => !b.focus.startsWith("attribute:") && !b.focus.startsWith("event:")).map((b) => b.box)
      const targets = [...(tops.length ? tops : boxes.map((b) => b.box)), ...labelBoxes]
      const pad = 28
      const fitted = fitToBoxes(targets, rect.width, rect.height, { padding: pad, maxScale: 1 })
      const phone = rect.width < NARROW_PX
      // Text is 11 px on the canvas: it opens at a scale that keeps it readable (critic U1, 2026-12-06), and the person pans.
      const legible = phone ? 0.85 : 1
      // Everything drawn, relation labels included, so the opening view starts at its left edge.
      const all = unionBox([...boxes.map((b) => b.box), ...labelBoxes])
      if (!all) {
        setViewport(fitted)
        return
      }
      const whole_ = whole || fitted.scale >= legible
      const s = whole_ ? fitted.scale : legible
      // Wider than the board: it opens on the stretch of its top that holds the most shapes, from the
      // labels' left edge when that stretch is as full, and a scenario opens where its first message
      // starts, so a layout whose top row begins far to the right never opens on an empty corner
      // (critic, shared-drawing phase 2, U1).
      const edge = phone ? 12 : pad
      const viewW = (rect.width - 2 * edge) / s
      const viewH = (rect.height - (phone ? 16 : 24)) / s
      const band = targets.slice(0, targets.length - labelBoxes.length).filter((b) => b.y < all.y + viewH)
      const holds = (x0: number) => band.filter((b) => b.x >= x0 && b.x + b.width <= x0 + viewW).length
      let left = all.x
      let most = holds(all.x)
      for (const b of band) {
        const n = holds(b.x)
        if (n > most) {
          most = n
          left = b.x
        }
      }
      const first = kind === "sequence" ? boxes.filter((b) => b.focus.startsWith("message:")).sort((a, b) => a.box.y - b.box.y)[0] : undefined
      if (first) {
        const heads = boxes.filter((b) => b.focus.startsWith("participant:") && b.box.x <= first.box.x).map((b) => b.box.x)
        left = heads.length ? Math.max(...heads) : first.box.x
      }
      // Narrower than the board at that scale: centred.
      const x = all.width * s < rect.width ? (rect.width - all.width * s) / 2 - all.x * s : edge - left * s
      setViewport({ scale: s, x, y: whole_ ? fitted.y : (phone ? 16 : 24) - all.y * s })
    },
    [boxes, labelBoxes, kind],
  )
  useLayoutEffect(() => fit(false), [fit])

  /** Keyboard reading (critic second pass U1): arrows move, + and − zoom about the board's centre, 0 returns to the reading scale. */
  const onKey = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      const rect = board.current?.getBoundingClientRect()
      if (!rect) return
      const step = e.shiftKey ? 256 : 64
      const centre = { x: rect.width / 2, y: rect.height / 2 }
      const moves: Record<string, () => void> = {
        ArrowLeft: () => setViewport((v) => panBy(v, step, 0)),
        ArrowRight: () => setViewport((v) => panBy(v, -step, 0)),
        ArrowUp: () => setViewport((v) => panBy(v, 0, step)),
        ArrowDown: () => setViewport((v) => panBy(v, 0, -step)),
        "+": () => setViewport((v) => zoomAt(v, 1.2, centre)),
        "=": () => setViewport((v) => zoomAt(v, 1.2, centre)),
        "-": () => setViewport((v) => zoomAt(v, 1 / 1.2, centre)),
        "0": () => {
          setWhole(false)
          toReading()
        },
      }
      const move = moves[e.key]
      if (!move || e.ctrlKey || e.metaKey || e.altKey) return
      e.preventDefault()
      move()
    },
    [toReading],
  )

  if (!machine && !erd && !(sequence && layout)) {
    const reason = kind === "decision" ? "This board does not draw decision models yet. Its document is shown as written." : kind === "system" ? "A system lists the drawings that belong together. Open each by its own address, beside this one in the repository." : "This drawing does not read as its kind."
    return (
      <div style={{ display: "grid", gap: 10 }}>
        {/* An explanation, not a row a person acts on (fourth pass U46). */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "2px 0 2px 11px", color: PALETTE.textDim, fontSize: 13, lineHeight: 1.45 }}>
          <FileJson size={16} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto", marginTop: 1 }} />
          <span style={{ minWidth: 0 }}>{reason}</span>
        </div>
        <pre aria-label={`${name}, as written`} style={{ margin: 0, maxHeight: "60vh", overflow: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere", padding: 12, borderRadius: 10, border: `1px solid ${PALETTE.border}`, background: PALETTE.canvas, color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 11.5, lineHeight: 1.5 }}>
          {JSON.stringify(definition, null, 2)}
        </pre>
      </div>
    )
  }

  return (
    <div style={{ display: "grid", gap: 6 }}>
      <style>{`.weaverbird-board:focus-visible { outline: 2px solid ${PALETTE.accent}; outline-offset: 2px; } .wb-hint-narrow { display: none; } @media (max-width: 600px), (pointer: coarse) { .wb-hint-wide { display: none; } .wb-hint-narrow { display: inline; } }`}</style>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, paddingRight: 4 }}>
        <Move size={15} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
        <span id={`wb-hint-${kind}`} style={{ flex: 1, minWidth: 0, color: PALETTE.faint, fontSize: 12.5 }}>
          <span className="wb-hint-wide">Drag or arrow keys to move. Ctrl and the wheel, or + and −, to zoom. 0 returns to the reading scale.</span>
          <span className="wb-hint-narrow">Drag to move, pinch to zoom.</span>
        </span>
        <button
          type="button"
          onClick={() => {
            const next = !whole
            setWhole(next)
            if (next) fit(true)
            else toReading()
          }}
          className="miadi-press"
          title={whole ? "Back to the reading scale" : "Fit the whole drawing in the board"}
          aria-label={whole ? "Back to the reading scale" : "Fit the whole drawing in the board"}
          style={{ ...ICON_BUTTON }}
        >
          {whole ? <Expand size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} /> : <Shrink size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />}
        </button>
      </div>
    <div
      ref={board}
      tabIndex={0}
      onKeyDown={onKey}
      className="weaverbird-board"
      data-weaverbird-board={kind}
      style={{ ...themeStyle(THEME), ...BOARD }}
      aria-label={`${name}, drawn`}
      aria-describedby={`wb-hint-${kind}`}
      aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown + - 0"
      role="group"
      aria-roledescription="drawing"
    >
      {machine && (
        <StateMachineCanvas
          definition={machine}
          positions={machinePositions}
          path={path}
          viewport={viewport}
          onViewportChange={setViewport}
          readOnly
          showBreadcrumb
          showHud={false}
          onNavigateInto={(state) => setPath((p) => (findState(machine.state, state) ? [...p, state] : p))}
          onNavigateTo={(depth) => setPath((p) => p.slice(0, depth))}
          theme={THEME}
          pinchOwner="weaverbird"
        />
      )}
      {erd && <EntityRelationshipCanvas definition={erd} positions={erdPositions} viewport={viewport} onViewportChange={setViewport} readOnly theme={THEME} />}
      {sequence && layout && <SequenceCanvas definition={sequence} layout={layout} viewport={viewport} onViewportChange={setViewport} theme={THEME} />}
    </div>
    </div>
  )
}

/** A command to copy, with its kind icon and word (`agent`), cut at its end so its verb shows (U43). */
export function CopyLine({ kind, line }: { kind: string; line: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null)
  const text = useRef<HTMLSpanElement>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      setCopied("yes")
      setTimeout(() => setCopied(null), 1800)
    } catch {
      // No clipboard (plain http): the whole line is shown and selected, to copy by hand (fourth pass U44).
      setCopied("no")
      requestAnimationFrame(() => {
        if (text.current) window.getSelection()?.selectAllChildren(text.current)
      })
    }
  }
  const label = copied === "yes" ? "Copied" : copied === "no" ? "No clipboard here: the line is selected, copy it by hand" : `Copy: ${line}`
  return (
    <div className={ROW_CLASS} style={{ ...ROW, fontFamily: FONT_MONO, fontSize: 11 }}>
      <Terminal size={16} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{kind}</span>
      <span ref={text} title={line} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: copied === "no" ? "normal" : "nowrap", overflowWrap: "anywhere", minWidth: 0, flex: 1, color: PALETTE.textDim, padding: copied === "no" ? "6px 0" : 0 }}>
        {line}
      </span>
      <button type="button" onClick={copy} className="miadi-press" title={label} aria-label={label} style={ICON_BUTTON}>
        {copied === "yes" ? <Check size={16} strokeWidth={2} color={PALETTE.accent} aria-hidden /> : copied === "no" ? <TextSelect size={16} strokeWidth={1.9} aria-hidden /> : <Copy size={16} strokeWidth={1.9} aria-hidden />}
      </button>
    </div>
  )
}
