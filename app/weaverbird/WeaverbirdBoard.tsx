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
  sequenceLayout,
  themeStyle,
  type CanvasTheme,
  type Viewport,
} from "@miadi/stateloom-canvas"
import { autoLayout } from "@miadi/stateloom-react"
import {
  erdElementBoxes,
  machineElementBoxes,
  sequenceElementBoxes,
  unionBox,
  type ElementBox,
  type EntityRelationshipDefinition,
  type SequenceDefinition,
  type StateMachineDefinition,
} from "@miadi/stateloom-protocol"
import { Check, Copy, FileJson, Scan, TextSelect } from "lucide-react"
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
  accent: PALETTE.accent,
  accentFill: "#3a3020",
  accentInk: PALETTE.accentSoft,
  edge: PALETTE.muted,
  chipFill: PALETTE.panel,
  chipStroke: PALETTE.borderMid,
  label: PALETTE.textStrong,
  muted: PALETTE.muted,
  faint: PALETTE.faint2,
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

  /** Fit what is shown. `whole` fits all of it; otherwise a drawing too large to read at that scale opens legible at its top. */
  const fit = useCallback(
    (whole: boolean) => {
      const rect = board.current?.getBoundingClientRect()
      if (!rect?.width || !boxes.length) return
      const tops = boxes.filter((b) => !b.focus.startsWith("attribute:") && !b.focus.startsWith("event:")).map((b) => b.box)
      const targets = tops.length ? tops : boxes.map((b) => b.box)
      // An ERD's relation labels are drawn outside the element boxes, centred on their lines: more room around it.
      const pad = erd ? 64 : 28
      const fitted = fitToBoxes(targets, rect.width, rect.height, { padding: pad, maxScale: 1 })
      const phone = rect.width < NARROW_PX
      // Text is 11 px on the canvas: it opens at a scale that keeps it readable (critic U1, 2026-12-06), and the person pans.
      const legible = phone ? 0.85 : 1
      // Everything drawn, relation labels included, so the opening view starts at its left edge.
      const all = unionBox(boxes.map((b) => b.box))
      if (!all) {
        setViewport(fitted)
        return
      }
      const whole_ = whole || fitted.scale >= legible
      const s = whole_ ? fitted.scale : legible
      // Narrower than the board at that scale: centred, which leaves room for the labels the boxes do not count.
      const x = all.width * s < rect.width ? (rect.width - all.width * s) / 2 - all.x * s : (phone ? 12 : pad) - all.x * s
      setViewport({ scale: s, x, y: whole_ ? fitted.y : (phone ? 16 : 24) - all.y * s })
    },
    [boxes, erd],
  )
  useLayoutEffect(() => fit(false), [fit])

  if (!machine && !erd && !(sequence && layout)) {
    const reason = kind === "decision" ? "A decision model is drawn on the loom; this board draws state machines, data and scenarios." : kind === "system" ? "A system lists the drawings that belong together; open each by its own address." : "This drawing does not read as its kind."
    return (
      <div style={{ display: "grid", gap: 10 }}>
        <div className={ROW_CLASS} style={{ ...ROW, color: PALETTE.textDim, fontSize: 13 }}>
          <FileJson size={16} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />
          <span style={{ minWidth: 0 }}>{reason}</span>
        </div>
        <pre aria-label={`${name}, as written`} style={{ margin: 0, maxHeight: "60vh", overflow: "auto", padding: 12, borderRadius: 10, border: `1px solid ${PALETTE.border}`, background: PALETTE.canvas, color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 11.5, lineHeight: 1.5 }}>
          {JSON.stringify(definition, null, 2)}
        </pre>
      </div>
    )
  }

  return (
    <div ref={board} data-weaverbird-board={kind} style={{ ...themeStyle(THEME), ...BOARD }} aria-label={`${name}, drawn`} role="img">
      {machine && (
        <StateMachineCanvas
          definition={machine}
          positions={machinePositions}
          path={path}
          viewport={viewport}
          onViewportChange={setViewport}
          readOnly
          showBreadcrumb
          onNavigateInto={(state) => setPath((p) => (findState(machine.state, state) ? [...p, state] : p))}
          onNavigateTo={(depth) => setPath((p) => p.slice(0, depth))}
          theme={THEME}
          pinchOwner="weaverbird"
        />
      )}
      {erd && <EntityRelationshipCanvas definition={erd} positions={erdPositions} viewport={viewport} onViewportChange={setViewport} readOnly theme={THEME} />}
      {sequence && layout && <SequenceCanvas definition={sequence} layout={layout} viewport={viewport} onViewportChange={setViewport} theme={THEME} />}
      <div style={{ position: "absolute", top: 8, right: 8, zIndex: 20 }}>
        <button type="button" onClick={() => fit(true)} className="miadi-press" title="Fit the whole drawing" aria-label="Fit the whole drawing" style={{ ...ICON_BUTTON, background: "rgb(28 28 28 / 0.92)" }}>
          <Scan size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </button>
      </div>
    </div>
  )
}

/** A line to copy, with its kind word (`agent`), cut at its start so its identifying end shows. */
export function CopyLine({ kind, line }: { kind: string; line: string }) {
  const [copied, setCopied] = useState<"yes" | "no" | null>(null)
  async function copy() {
    try {
      await navigator.clipboard.writeText(line)
      setCopied("yes")
    } catch {
      setCopied("no")
    }
    setTimeout(() => setCopied(null), 1800)
  }
  const label = copied === "yes" ? "Copied" : copied === "no" ? `No clipboard here: ${line}` : `Copy: ${line}`
  return (
    <div className={ROW_CLASS} style={{ ...ROW, fontFamily: FONT_MONO, fontSize: 11 }}>
      <span style={{ color: PALETTE.faint, flex: "0 0 auto" }}>{kind}</span>
      <span title={line} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1, direction: "rtl", textAlign: "left", color: PALETTE.textDim }}>
        {"\u200e" + line + "\u200e"}
      </span>
      <button type="button" onClick={copy} className="miadi-press" title={label} aria-label={label} style={ICON_BUTTON}>
        {copied === "yes" ? <Check size={16} strokeWidth={2} color={PALETTE.accent} aria-hidden /> : copied === "no" ? <TextSelect size={16} strokeWidth={1.9} aria-hidden /> : <Copy size={16} strokeWidth={1.9} aria-hidden />}
      </button>
    </div>
  )
}
