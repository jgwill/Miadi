/**
 * The belt as an interface, over `@miadi/wampum-narrative-engine`'s types.
 *
 * Three pieces, rebuilt from the Android Wampum prototype as its component
 * spec asks (rispecs/wampum-narrative-engine/android-prototype-components.rispec.md):
 * the loom that draws a belt's field and answers where an anchor is placed, the
 * selector that moves between the belts an episode holds, and the readings of
 * an anchor side by side, none ranked above another.
 *
 * This module is framework-free: it shapes what to draw. Nothing in it weaves,
 * derives a pattern, chooses a category or writes a reading.
 */
import {
  anchorAt,
  anchorById,
  anchorsInFieldOrder,
  isWoven,
  mayGenerateInto,
  notationRows,
  type BeadKind,
  type Belt,
  type NarrativeAnchor,
  type PerspectiveRegistry,
  type RelationalPerspective,
} from "@miadi/wampum-narrative-engine"

export const UNWOVEN_CAPTION = "Unwoven. A weave is authored, never derived."
export const NO_READING = "No reading. Nobody with standing has written one."
export const NOT_A_RANKING = "Positions stand side by side. Their order is not a ranking."
export const MACHINE_NOTICE =
  "A machine's analysis of the belt. It is not community testimony and carries no sacred authority."
export const REFUSED_TO_MACHINES = "No machine may write here. This position is spoken only by someone with standing."

export interface LoomBead {
  row: number
  col: number
  bead: BeadKind
  anchor?: NarrativeAnchor
}

export interface Loom {
  rows: LoomBead[][]
  woven: boolean
  /** Anchors in the order a screen draws them. It is an order, not the order. */
  anchors: NarrativeAnchor[]
}

/** The field as rows of beads, each anchor placed where the belt puts it. */
export function loomOf(belt: Belt): Loom {
  const rows = notationRows(belt.notation).map((beads, row) =>
    beads.map((bead, col) => {
      const anchor = anchorAt(belt, row, col)
      return anchor ? { row, col, bead, anchor } : { row, col, bead }
    }),
  )
  return { rows, woven: isWoven(belt.notation), anchors: anchorsInFieldOrder(belt) }
}

/**
 * The anchor to keep selected after moving to another belt: the same id when
 * the new belt holds one, otherwise none. Nothing is picked for the reader.
 */
export function keepAnchor(next: Belt, anchorId: string | undefined): string | undefined {
  return anchorId && anchorById(next, anchorId) ? anchorId : undefined
}

/** The anchor one step along the field order from `id`, stopping at the ends. */
export function nextAnchor(loom: Loom, id: string | undefined, by: 1 | -1): NarrativeAnchor | undefined {
  if (!loom.anchors.length) return undefined
  const at = loom.anchors.findIndex((a) => a.id === id)
  if (at === -1) return by === 1 ? loom.anchors[0] : loom.anchors[loom.anchors.length - 1]
  return loom.anchors[Math.max(0, Math.min(loom.anchors.length - 1, at + by))]
}

export interface ReadingColumn {
  perspective: RelationalPerspective
  /** The reading as written, or null when nobody has written one. */
  reading: string | null
  /** Written by a machine position: it carries the notice and stands after the relational ones. */
  machine: boolean
  /** False when the engine refuses any generator this position. */
  mayGenerate: boolean
}

/**
 * The readings of an anchor as columns, one per registered position, in
 * registry order, with machine positions after the others. A reading under a
 * position nobody registered still shows, as its own column: a voice is never
 * dropped because the registry did not know it.
 */
export function readingColumns(
  anchor: NarrativeAnchor,
  registry: PerspectiveRegistry,
  options: { machine?: readonly string[] } = {},
): ReadingColumn[] {
  const machine = new Set(options.machine ?? [])
  const readings = anchor.readings ?? {}
  const known = registry.list()
  const strangers: RelationalPerspective[] = Object.keys(readings)
    .filter((id) => !registry.has(id))
    .map((id) => ({ id, display: id, stance: "A position this belt's registry does not name.", register: "relational", consent_required: false }))
  const columns = [...known, ...strangers].map((perspective) => ({
    perspective,
    reading: readings[perspective.id] ?? null,
    machine: machine.has(perspective.id),
    mayGenerate: mayGenerateInto(perspective),
  }))
  return [...columns.filter((c) => !c.machine), ...columns.filter((c) => c.machine)]
}

/** What a belt says about itself: size, whether woven, category chosen or not, anchors placed. */
export function beltSummary(belt: Belt): string {
  const parts = [`${belt.notation.rows} × ${belt.notation.columns}`]
  parts.push(isWoven(belt.notation) ? "woven" : "unwoven")
  parts.push(belt.category ? belt.category : "no category chosen")
  parts.push(`${belt.anchors.length} ${belt.anchors.length === 1 ? "anchor" : "anchors"}`)
  return parts.join(" · ")
}
