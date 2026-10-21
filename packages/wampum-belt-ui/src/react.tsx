/**
 * The React host of the belt pieces: BeltLoom, BeltSelector, AnchorReadings,
 * and BeltPanel, which wires the three. Belts and a registry in, the selected
 * anchor out. No component fetches, saves, weaves or writes a reading.
 */
import { useRef, useState, type KeyboardEvent } from "react"
import type { Belt, PerspectiveRegistry } from "@miadi/wampum-narrative-engine"
import {
  MACHINE_NOTICE,
  NOT_A_RANKING,
  NO_READING,
  REFUSED_TO_MACHINES,
  UNWOVEN_CAPTION,
  beltSummary,
  keepAnchor,
  loomOf,
  nextAnchor,
  readingColumns,
} from "./index.js"

const cx = (...names: Array<string | false | undefined>) => names.filter(Boolean).join(" ")

// ── W1 BeltLoom ─────────────────────────────────────────────────────────────

export interface BeltLoomProps {
  belt: Belt
  selected?: string
  onSelect?: (anchorId: string) => void
}

/**
 * The field of beads. Only a bead where an anchor is placed answers: click it,
 * or reach it with the arrow keys and press Enter. No line is drawn between
 * anchors, because a belt asserts no order between them.
 */
export function BeltLoom({ belt, selected, onSelect }: BeltLoomProps) {
  const loom = loomOf(belt)
  const refs = useRef(new Map<string, HTMLButtonElement>())
  const [focusId, setFocusId] = useState<string | undefined>(selected)
  const tabStop = loom.anchors.find((a) => a.id === (focusId ?? selected))?.id ?? loom.anchors[0]?.id

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const by = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0
    if (!by) return
    event.preventDefault()
    const next = nextAnchor(loom, focusId ?? tabStop, by)
    if (!next) return
    setFocusId(next.id)
    refs.current.get(next.id)?.focus()
  }

  return (
    <figure className="wbu-loom">
      <div
        className="wbu-field"
        role="group"
        aria-label={`${belt.title}: ${beltSummary(belt)}`}
        onKeyDown={onKeyDown}
        style={{ gridTemplateColumns: `repeat(${belt.notation.columns}, var(--wbu-bead-w))` }}
      >
        {loom.rows.flat().map(({ row, col, bead, anchor }) =>
          anchor ? (
            <button
              key={`${row}-${col}`}
              ref={(el) => {
                if (el) refs.current.set(anchor.id, el)
                else refs.current.delete(anchor.id)
              }}
              type="button"
              className={cx("wbu-bead", bead === "P" ? "wbu-p" : "wbu-w", "wbu-anchor", anchor.id === selected && "wbu-selected")}
              data-anchor={anchor.id}
              data-pos={`${row},${col}`}
              tabIndex={anchor.id === tabStop ? 0 : -1}
              aria-pressed={anchor.id === selected}
              aria-label={`${anchor.title}, row ${row + 1}, column ${col + 1}`}
              onFocus={() => setFocusId(anchor.id)}
              onClick={() => onSelect?.(anchor.id)}
            />
          ) : (
            <span key={`${row}-${col}`} className={cx("wbu-bead", bead === "P" ? "wbu-p" : "wbu-w")} data-pos={`${row},${col}`} aria-hidden="true" />
          ),
        )}
      </div>
      <figcaption className="wbu-caption">
        {loom.woven ? beltSummary(belt) : UNWOVEN_CAPTION}
        {belt.notation.authored_by ? ` Woven by ${belt.notation.authored_by}.` : ""}
      </figcaption>
    </figure>
  )
}

// ── W2 BeltSelector ─────────────────────────────────────────────────────────

export interface BeltSelectorProps {
  belts: readonly Belt[]
  selected?: string
  onSelect: (beltId: string) => void
  /** A label per belt beyond its title, for example "as the bridge draws today". */
  note?: (belt: Belt) => string | undefined
}

/** Only the belts the episode holds. No preset historical belt is offered. */
export function BeltSelector({ belts, selected, onSelect, note }: BeltSelectorProps) {
  return (
    <div className="wbu-selector" role="group" aria-label="Belts">
      {belts.map((belt) => {
        const on = belt.id === selected
        const extra = note?.(belt)
        return (
          <button key={belt.id} type="button" className={cx("wbu-chip", on && "wbu-chip-on")} aria-pressed={on} onClick={() => onSelect(belt.id)}>
            <span>{belt.title}</span>
            {extra && <span className="wbu-chip-note">{extra}</span>}
          </button>
        )
      })}
    </div>
  )
}

// ── W3 AnchorReadings ───────────────────────────────────────────────────────

export interface AnchorReadingsProps {
  belt: Belt
  anchorId?: string
  registry: PerspectiveRegistry
  /** Position ids whose readings a machine wrote. */
  machine?: readonly string[]
}

/**
 * The readings of the selected anchor, side by side, one column per registered
 * position. Focus re-presents the anchor through one position; it removes
 * nothing from the record.
 */
export function AnchorReadings({ belt, anchorId, registry, machine }: AnchorReadingsProps) {
  const [focus, setFocus] = useState<string | null>(null)
  const anchor = belt.anchors.find((a) => a.id === anchorId)
  if (!anchor) {
    return (
      <section className="wbu-readings" aria-label="Readings">
        <p className="wbu-caption">{belt.anchors.length ? "Select an anchor on the loom to see its readings." : "No anchor is placed on this belt."}</p>
      </section>
    )
  }
  const columns = readingColumns(anchor, registry, machine ? { machine } : {})
  const shown = focus ? columns.filter((c) => c.perspective.id === focus) : columns
  return (
    <section className="wbu-readings" aria-label={`Readings of ${anchor.title}`}>
      <header className="wbu-readings-head">
        <h3 className="wbu-title">{anchor.title}</h3>
        <div className="wbu-selector" role="group" aria-label="Focus on one position">
          <button type="button" className={cx("wbu-chip", focus === null && "wbu-chip-on")} aria-pressed={focus === null} onClick={() => setFocus(null)}>
            All positions
          </button>
          {columns.map((c) => (
            <button
              key={c.perspective.id}
              type="button"
              className={cx("wbu-chip", focus === c.perspective.id && "wbu-chip-on")}
              aria-pressed={focus === c.perspective.id}
              onClick={() => setFocus(c.perspective.id)}
            >
              {c.perspective.display}
            </button>
          ))}
        </div>
      </header>
      <p className="wbu-caption">
        {focus
          ? `Seen through ${columns.find((c) => c.perspective.id === focus)?.perspective.display ?? focus} alone. The other positions are still on the record.`
          : NOT_A_RANKING}
      </p>
      <div className="wbu-columns">
        {shown.map((c) => (
          <article key={c.perspective.id} className={cx("wbu-column", c.reading === null && "wbu-empty", c.machine && "wbu-machine")} data-position={c.perspective.id}>
            <header>
              <span className="wbu-who">{c.perspective.display}</span>
              <span className="wbu-register">{c.perspective.register} register</span>
            </header>
            <p className="wbu-stance">{c.perspective.stance}</p>
            <p className="wbu-reading">{c.reading ?? NO_READING}</p>
            {c.machine && <p className="wbu-notice">{MACHINE_NOTICE}</p>}
            {!c.mayGenerate && c.reading === null && <p className="wbu-notice">{REFUSED_TO_MACHINES}</p>}
          </article>
        ))}
      </div>
    </section>
  )
}

// ── The three together ──────────────────────────────────────────────────────

export interface BeltPanelProps {
  belts: readonly Belt[]
  registry: PerspectiveRegistry
  machine?: readonly string[]
  note?: (belt: Belt) => string | undefined
  initialBelt?: string
  theme?: string
}

export function BeltPanel({ belts, registry, machine, note, initialBelt, theme }: BeltPanelProps) {
  const [beltId, setBeltId] = useState(initialBelt ?? belts[0]?.id)
  const belt = belts.find((b) => b.id === beltId) ?? belts[0]
  const [anchorId, setAnchorId] = useState<string | undefined>(undefined)
  if (!belt) return <div className={cx("wbu", theme)}><p className="wbu-caption">No belt is held here yet.</p></div>
  return (
    <div className={cx("wbu", theme)}>
      {belts.length > 1 && (
        <BeltSelector
          belts={belts}
          selected={belt.id}
          {...(note ? { note } : {})}
          onSelect={(id) => {
            const next = belts.find((b) => b.id === id)
            setBeltId(id)
            setAnchorId(next ? keepAnchor(next, anchorId) : undefined)
          }}
        />
      )}
      <BeltLoom belt={belt} {...(anchorId ? { selected: anchorId } : {})} onSelect={setAnchorId} />
      <AnchorReadings belt={belt} registry={registry} {...(anchorId ? { anchorId } : {})} {...(machine ? { machine } : {})} />
    </div>
  )
}
