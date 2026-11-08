"use client"

/**
 * `@miadi/wampum-ui/react`: the belt's views for any React host (the Author's
 * Desk, a Chronicle episode room, a ceremony page). Import the stylesheet once:
 * `import "@miadi/wampum-ui/styles.css"`.
 *
 * The views read; they never write, weave or choose. Ref: jgwill/Miadi#780.
 */

import { useMemo, useState } from "react"
import { createRegistry, type RelationalPerspective } from "@miadi/wampum-narrative-engine"
import { asDrawn, byMoment, isAuthored, momentOf, momentViewLabel, readingColumns, touchedBy, type BeltData } from "./model.js"

export type BeltView = "drawn" | "moments"

export interface BeltViewsProps {
  data: BeltData
  /** The positions a reader can read an anchor from. Defaults to the engine's seeded four. */
  positions?: RelationalPerspective[]
  /** Says whose positions these are (for example "the engine's seed; this episode has registered none yet"). */
  positionsLabel?: string
  initialView?: BeltView
  /** A moment (thread or act) lit when the view opens. */
  initialLit?: string | null
  /** An anchor opened when the view opens, its readings shown. */
  initialSelected?: string | null
  /** How an address becomes a link. Defaults to the chronicle's open door. */
  hrefFor?: (address: string) => string
  /** Show the bridge's crossing report under the belt. */
  showNotes?: boolean
  /** Force a tone; by default the stylesheet follows the host (`.dark` on the root, or the system). */
  tone?: "light" | "dark"
}

const openDoor = (address: string) => `/api/chronicle/open?uri=${encodeURIComponent(address)}`

export function BeltViews({
  data,
  positions,
  positionsLabel,
  initialView = "drawn",
  initialLit = null,
  initialSelected = null,
  hrefFor = openDoor,
  showNotes = true,
  tone,
}: BeltViewsProps) {
  const [view, setView] = useState<BeltView>(initialView)
  const [lit, setLit] = useState<string | null>(initialLit)
  const [selected, setSelected] = useState<string | null>(initialSelected && data.belt.anchors.some((a) => a.id === initialSelected) ? initialSelected : null)
  const registry = useMemo(() => (positions ? createRegistry(positions) : createRegistry()), [positions])
  const drawn = useMemo(() => asDrawn(data.belt), [data.belt])
  const grouped = useMemo(() => byMoment(data.belt, data.moments), [data.belt, data.moments])
  const litBeads = useMemo(() => touchedBy(data.moments, lit), [data.moments, lit])
  const anchor = data.belt.anchors.find((a) => a.id === selected) ?? null
  const authored = isAuthored(data.belt)
  const readingLabel = momentViewLabel(data.momentKind)

  const bead = (a: (typeof data.belt.anchors)[number]) => (
    <button
      key={a.id}
      type="button"
      className="mw-bead mw-bead--anchor"
      data-lit={litBeads.has(a.id) || undefined}
      data-selected={a.id === selected || undefined}
      aria-pressed={a.id === selected}
      title={a.title}
      onClick={() => setSelected(a.id === selected ? null : a.id)}
    >
      <span className="mw-bead__label">{a.title}</span>
    </button>
  )

  return (
    <section className="mw-belt" data-tone={tone} aria-label={`Belt: ${data.belt.title}`}>
      <header className="mw-belt__head">
        <div>
          <p className="mw-eyebrow">Wampum belt</p>
          <h3 className="mw-belt__title">{data.belt.title}</h3>
          {data.caption && <p className="mw-muted">{data.caption}</p>}
          {data.address && (
            <a className="mw-address" href={hrefFor(data.address)} target="_blank" rel="noreferrer">
              {data.address}
            </a>
          )}
        </div>
        <div className="mw-tabs" role="tablist" aria-label="Belt views">
          <button type="button" role="tab" aria-selected={view === "drawn"} className="mw-tab" onClick={() => setView("drawn")}>
            As the bridge draws it
          </button>
          <button type="button" role="tab" aria-selected={view === "moments"} className="mw-tab" onClick={() => setView("moments")}>
            {readingLabel} <span className="mw-muted">(reading view)</span>
          </button>
        </div>
      </header>

      {data.moments.length > 0 && (
        <div className="mw-filter" role="group" aria-label={`Light the beads of a ${data.momentKind}`}>
          <span className="mw-muted">Light a {data.momentKind}:</span>
          {data.moments.map((m) => (
            <button key={m.id} type="button" className="mw-chip" aria-pressed={lit === m.id} onClick={() => setLit(lit === m.id ? null : m.id)} title={m.label}>
              {m.id}
            </button>
          ))}
        </div>
      )}

      {view === "drawn" ? (
        <div className="mw-field-wrap">
          <p className="mw-muted">
            {authored
              ? `Woven by ${data.belt.notation.authored_by}.`
              : "Unwoven. A weave is authored, never derived: these are places on the field, not beads anyone chose."}{" "}
            {data.belt.notation.rows} × {data.belt.notation.columns}, {data.belt.anchors.length} anchors.
          </p>
          <div className="mw-field" role="grid" aria-label="The belt's field" style={{ gridTemplateColumns: `repeat(${data.belt.notation.columns}, var(--mw-bead-w))` }}>
            {drawn.flat().map((cell) =>
              cell.anchor ? (
                <div key={`${cell.row}:${cell.col}`} role="gridcell" className="mw-cell" data-material={cell.material ?? undefined}>
                  {bead(cell.anchor)}
                </div>
              ) : (
                <div key={`${cell.row}:${cell.col}`} role="gridcell" className="mw-cell mw-cell--empty" data-material={cell.material ?? undefined} aria-label="an empty place" />
              ),
            )}
          </div>
        </div>
      ) : (
        <div className="mw-moments">
          <p className="mw-muted">
            A reading view: the same beads arranged {data.momentKind === "moment" ? "by moment" : `one row per ${data.momentKind}`}, to read. It moves
            none of them on the belt; where the belt itself places beads waits on jgwill/Miadi#438.
          </p>
          {grouped.rows.map((row) => (
            <div key={row.moment.id} className="mw-moment" data-lit={lit === row.moment.id || undefined}>
              <div className="mw-moment__label">
                {row.moment.address ? (
                  <a href={hrefFor(row.moment.address)} target="_blank" rel="noreferrer">
                    {row.moment.label}
                  </a>
                ) : (
                  row.moment.label
                )}
              </div>
              <div className="mw-moment__beads">{row.anchors.length ? row.anchors.map(bead) : <span className="mw-muted">no beads</span>}</div>
            </div>
          ))}
          {grouped.unplaced.length > 0 && (
            <div className="mw-moment">
              <div className="mw-moment__label mw-muted">in no {data.momentKind}</div>
              <div className="mw-moment__beads">{grouped.unplaced.map(bead)}</div>
            </div>
          )}
        </div>
      )}

      {anchor && <AnchorReadings anchor={anchor} momentLabel={momentOf(data.moments, anchor.id)?.label} registry={registry} positionsLabel={positionsLabel} onClose={() => setSelected(null)} />}

      {showNotes && data.notes && data.notes.length > 0 && (
        <details className="mw-notes">
          <summary>What the bridge reports ({data.notes.length})</summary>
          <ul>
            {data.notes.map((n, i) => (
              <li key={`${n.kind}-${n.subject}-${i}`}>
                <span className="mw-chip mw-chip--static" data-kind={n.kind}>
                  {n.kind}
                </span>{" "}
                <code>{n.subject}</code> {n.message}
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  )
}

export interface AnchorReadingsProps {
  anchor: { id: string; title: string; readings?: Record<string, string>; annotations?: Record<string, string | number> }
  momentLabel?: string
  registry: ReturnType<typeof createRegistry>
  positionsLabel?: string
  onClose?: () => void
}

/** One anchor read from every registered position, side by side. An empty position stays empty. */
export function AnchorReadings({ anchor, momentLabel, registry, positionsLabel, onClose }: AnchorReadingsProps) {
  const { columns, unregistered } = readingColumns({ ...anchor, row: 0, col: 0 }, registry)
  return (
    <div className="mw-readings" role="region" aria-label={`Readings of ${anchor.title}`}>
      <div className="mw-readings__head">
        <div>
          <p className="mw-eyebrow">Readings{momentLabel ? ` · ${momentLabel}` : ""}</p>
          <h4 className="mw-readings__title">{anchor.title}</h4>
          {typeof anchor.annotations?.sequence !== "undefined" && <p className="mw-muted">sequence {anchor.annotations.sequence}, kept as a note</p>}
        </div>
        {onClose && (
          <button type="button" className="mw-tab" onClick={onClose}>
            Close
          </button>
        )}
      </div>
      <p className="mw-muted">
        Side by side, in the registry's order; the order is not a ranking.{positionsLabel ? ` Positions: ${positionsLabel}.` : ""}
      </p>
      <div className="mw-columns">
        {columns.map((c) => (
          <div key={c.position.id} className="mw-column" data-empty={c.reading === null || undefined}>
            <p className="mw-column__who">{c.position.display}</p>
            <p className="mw-muted">
              {c.position.register} register{c.position.consent_required ? ", consent required" : ""}
            </p>
            {c.reading ? <p className="mw-column__reading">{c.reading}</p> : <p className="mw-column__empty">No reading. Nobody with standing has written one.</p>}
            {!c.machineMayWrite && <p className="mw-muted">No machine writes here.</p>}
          </div>
        ))}
      </div>
      {unregistered.length > 0 && (
        <div className="mw-unregistered">
          <p className="mw-muted">Readings from positions this registry does not hold:</p>
          <ul>
            {unregistered.map(([id, text]) => (
              <li key={id}>
                <strong>{id}</strong>: {text}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
