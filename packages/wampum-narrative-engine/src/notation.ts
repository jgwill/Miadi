import type { BeadKind, Notation } from './types.js'

export const BEAD_KINDS: readonly BeadKind[] = Object.freeze(['W', 'P']) as readonly BeadKind[]

export function isBeadKind(value: unknown): value is BeadKind {
  return value === 'W' || value === 'P'
}

/** A whole, non-negative coordinate. 1.5 is not a position on a woven field. */
function isIndex(value: number): boolean {
  return Number.isInteger(value) && value >= 0
}

/**
 * An unwoven field of the given size. This is what a belt gets when nobody has
 * woven it, and it is a real state rather than a placeholder: anchors can be
 * placed and read on blank ground.
 */
export function blankNotation(rows: number, columns: number): Notation {
  if (!Number.isInteger(rows) || !Number.isInteger(columns) || rows < 1 || columns < 1) {
    throw new RangeError(`a notation needs whole positive dimensions, got ${rows} x ${columns}`)
  }
  return { rows, columns, cells: new Array<BeadKind>(rows * columns).fill('W') }
}

/**
 * The bead at a position, or `undefined` when the position is off the field.
 *
 * A fractional coordinate is off the field, not near it. Without that check the
 * index arithmetic silently lands somewhere real — `(1.5, 0)` on a four-column
 * field reads `(1, 2)` — and every caller downstream, `validateBelt` included,
 * inherits the wrong answer.
 */
export function cellAt(notation: Notation, row: number, col: number): BeadKind | undefined {
  if (!isIndex(row) || !isIndex(col)) return undefined
  if (row >= notation.rows || col >= notation.columns) return undefined
  return notation.cells[row * notation.columns + col]
}

/** A copy of the notation with one bead changed. Notations are never mutated. */
export function setCell(notation: Notation, row: number, col: number, bead: BeadKind): Notation {
  if (!isBeadKind(bead)) {
    throw new TypeError(`a bead is "W" or "P", got ${JSON.stringify(bead)}`)
  }
  if (cellAt(notation, row, col) === undefined) {
    throw new RangeError(`(${row},${col}) is not a position on a ${notation.rows} x ${notation.columns} field`)
  }
  const cells = [...notation.cells]
  cells[row * notation.columns + col] = bead
  return { ...notation, cells }
}

/** The field as rows of beads, for a renderer that wants to walk it. */
export function notationRows(notation: Notation): BeadKind[][] {
  const out: BeadKind[][] = []
  for (let row = 0; row < notation.rows; row += 1) {
    out.push(notation.cells.slice(row * notation.columns, (row + 1) * notation.columns))
  }
  return out
}

/**
 * Whether anything has been woven. A consumer showing a belt should say so when
 * this is false, rather than presenting blank ground as a pattern.
 */
export function isWoven(notation: Notation): boolean {
  return notation.cells.some((bead) => bead === 'P')
}

/** How many anchors a field has room for. */
export function notationCapacity(notation: Notation): number {
  return notation.rows * notation.columns
}
