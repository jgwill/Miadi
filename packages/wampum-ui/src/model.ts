/**
 * The belt for reading, as plain data: what a host shows, computed without a
 * framework so a server, a test and any renderer agree.
 *
 * Three ways to look at the same beads:
 * - **as drawn**: the anchors where the bridge placed them, `(row, col)` on the
 *   belt's field. This is the belt as it stands today.
 * - **by moment**: the anchors grouped by the NCP moment that holds their beat,
 *   one row per moment, in the moment's order. A moment is a thread when the
 *   narrative was read from a thread record, and an act when it came from the
 *   Author's Desk. This is a *reading view*: it arranges beads to be read, and
 *   moves none of them on the belt. Where the belt itself places beads waits on
 *   jgwill/Miadi#438.
 * - a **moment's light**: every bead one moment touches, to light it in any view.
 *
 * Nothing here weaves. A bead's material (white shell `W`, quahog purple `P`)
 * is shown only when a person authored the notation (`authored_by`); an
 * unwoven field is shown as places, not as white shell nobody chose.
 * Ref: jgwill/Miadi#780, Episode 57's component spec (`92956c32`).
 */

import { mayGenerateInto } from "@miadi/wampum-narrative-engine"
import type { BeadKind, Belt, NarrativeAnchor, PerspectiveRegistry, RelationalPerspective } from "@miadi/wampum-narrative-engine"

export type MomentKind = "thread" | "act" | "moment"

/** One NCP moment and the beats it holds, named as the narrative names them. */
export interface MomentGroup {
  id: string
  label: string
  /** Anchor (beat) ids, in the moment's order. */
  beatIds: string[]
  /** Where the moment's record lives, when known (`miadi-chronicle:120/threads.yaml#PT3`). */
  address?: string
}

/** A note from the bridge's crossing report, as the bridge writes it. */
export interface CrossingNoteView {
  kind: string
  subject: string
  count?: number
  message: string
}

/** Everything a host needs to show one belt. */
export interface BeltData {
  /** A stable key for the host (a folder, a file). */
  key: string
  /** Where this belt was made, as an address a reader can open. */
  address?: string
  belt: Belt
  moments: MomentGroup[]
  momentKind: MomentKind
  notes?: CrossingNoteView[]
  /** A sentence on where the belt came from, for its caption. */
  caption?: string
}

export interface DrawnCell {
  row: number
  col: number
  /** The bead's material, only when a person authored the notation. */
  material: BeadKind | null
  anchor: NarrativeAnchor | null
}

/** Whether the field's materials were authored by a person. */
export function isAuthored(belt: Belt): boolean {
  return typeof belt.notation.authored_by === "string" && belt.notation.authored_by.trim() !== ""
}

/** The field as the bridge drew it: one row of cells per belt row, anchors where they were placed. */
export function asDrawn(belt: Belt): DrawnCell[][] {
  const authored = isAuthored(belt)
  const at = new Map(belt.anchors.map((a) => [`${a.row}:${a.col}`, a]))
  const rows: DrawnCell[][] = []
  for (let row = 0; row < belt.notation.rows; row += 1) {
    const cells: DrawnCell[] = []
    for (let col = 0; col < belt.notation.columns; col += 1) {
      const material = authored ? (belt.notation.cells[row * belt.notation.columns + col] ?? null) : null
      cells.push({ row, col, material, anchor: at.get(`${row}:${col}`) ?? null })
    }
    rows.push(cells)
  }
  return rows
}

export interface MomentRow {
  moment: MomentGroup
  anchors: NarrativeAnchor[]
}

/**
 * The reading view: one row per moment, its anchors in the moment's order. An
 * anchor no moment holds is listed apart, never dropped.
 */
export function byMoment(belt: Belt, moments: readonly MomentGroup[]): { rows: MomentRow[]; unplaced: NarrativeAnchor[] } {
  const byId = new Map(belt.anchors.map((a) => [a.id, a]))
  const placed = new Set<string>()
  const rows = moments.map((moment) => {
    const anchors: NarrativeAnchor[] = []
    for (const id of moment.beatIds) {
      const anchor = byId.get(id)
      if (anchor) {
        anchors.push(anchor)
        placed.add(id)
      }
    }
    return { moment, anchors }
  })
  return { rows, unplaced: belt.anchors.filter((a) => !placed.has(a.id)) }
}

/** The beads one moment touches. */
export function touchedBy(moments: readonly MomentGroup[], momentId: string | null): Set<string> {
  return new Set(moments.find((m) => m.id === momentId)?.beatIds ?? [])
}

/** The moment that holds an anchor, if any. */
export function momentOf(moments: readonly MomentGroup[], anchorId: string): MomentGroup | undefined {
  return moments.find((m) => m.beatIds.includes(anchorId))
}

export interface ReadingColumn {
  position: RelationalPerspective
  /** The reading written for this anchor from this position, or null: empty until someone with standing writes it. */
  reading: string | null
  /** False for a position no machine may write into (the sacred register, or consent required). */
  machineMayWrite: boolean
}

/**
 * One column per registered position, in the registry's order, with the
 * anchor's reading from that position or null. A reading keyed to a position
 * the registry does not hold is returned apart, so nothing written is hidden.
 */
export function readingColumns(anchor: NarrativeAnchor, registry: PerspectiveRegistry): { columns: ReadingColumn[]; unregistered: [string, string][] } {
  const readings = anchor.readings ?? {}
  const columns = registry.list().map((position) => ({
    position,
    reading: typeof readings[position.id] === "string" && readings[position.id]!.trim() !== "" ? readings[position.id]! : null,
    machineMayWrite: mayGenerateInto(position),
  }))
  const unregistered = Object.entries(readings).filter(([id]) => !registry.has(id))
  return { columns, unregistered }
}

/** The label for a moment kind's reading view. */
export function momentViewLabel(kind: MomentKind): string {
  return kind === "thread" ? "By thread" : kind === "act" ? "By act" : "By moment"
}

interface NcpMomentLike {
  id: string
  summary?: string
  storybeats?: { sequence?: number; storybeat_id: string }[]
}

/**
 * A belt's data from the bridge's output and the NCP narrative it projected:
 * the narrative's moments become the groups (threads or acts).
 */
export function beltDataFrom(input: {
  key: string
  belt: Belt
  moments: readonly NcpMomentLike[]
  momentKind: MomentKind
  notes?: CrossingNoteView[]
  address?: string
  caption?: string
  /** Where each moment's record lives, by moment id. */
  momentAddress?: (momentId: string) => string | undefined
}): BeltData {
  const moments: MomentGroup[] = input.moments.map((m) => {
    const beats = [...(m.storybeats ?? [])].sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0)).map((b) => b.storybeat_id)
    const address = input.momentAddress?.(m.id)
    return { id: m.id, label: m.summary ? `${m.id} · ${m.summary}` : m.id, beatIds: beats, ...(address ? { address } : {}) }
  })
  return {
    key: input.key,
    belt: input.belt,
    moments,
    momentKind: input.momentKind,
    ...(input.notes ? { notes: input.notes } : {}),
    ...(input.address ? { address: input.address } : {}),
    ...(input.caption ? { caption: input.caption } : {}),
  }
}
