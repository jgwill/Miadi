import { cellAt, isBeadKind } from './notation.js'
import type { Belt } from './types.js'

export interface BeltProblem {
  path: string
  message: string
}

export interface BeltValidation {
  ok: boolean
  problems: BeltProblem[]
}

/**
 * Structural checks only: that the field is a field, that every anchor is on
 * it, and that ids are unique.
 *
 * This runs on belts nobody constructed through this package's own helpers —
 * deserialized from a store, hand-authored, arrived over a wire. So it cannot
 * assume `blankNotation` guarded the dimensions, and it checks them itself. An
 * earlier version compared `cells.length` against `rows * columns` alone, which
 * accepted a `-2 x -3` field carrying six beads.
 *
 * Nothing here judges whether a belt is *right* — whether its category suits
 * its story, whether a reading is apt, whether the weave means what it says.
 * Those are not decidable by a validator, and one that pretended otherwise
 * would be making the authoring decisions it exists to leave alone.
 */
export function validateBelt(belt: Belt): BeltValidation {
  const problems: BeltProblem[] = []
  const { notation } = belt

  const dimensionsOk =
    Number.isInteger(notation.rows) &&
    Number.isInteger(notation.columns) &&
    notation.rows >= 1 &&
    notation.columns >= 1

  if (!dimensionsOk) {
    problems.push({
      path: 'notation',
      message: `a field needs whole positive dimensions, got ${notation.rows} x ${notation.columns}`,
    })
  } else {
    const expected = notation.rows * notation.columns
    if (notation.cells.length !== expected) {
      problems.push({
        path: 'notation.cells',
        message: `field is ${notation.rows} x ${notation.columns} (${expected} beads) but carries ${notation.cells.length}`,
      })
    }
  }

  const strange = notation.cells.findIndex((bead) => !isBeadKind(bead))
  if (strange >= 0) {
    problems.push({
      path: `notation.cells[${strange}]`,
      message: `a bead is "W" or "P", got ${JSON.stringify(notation.cells[strange])}`,
    })
  }

  const seen = new Set<string>()
  belt.anchors.forEach((anchor, index) => {
    if (seen.has(anchor.id)) {
      problems.push({ path: `anchors[${index}].id`, message: `duplicate anchor id "${anchor.id}"` })
    }
    seen.add(anchor.id)

    if (dimensionsOk && cellAt(notation, anchor.row, anchor.col) === undefined) {
      problems.push({
        path: `anchors[${index}]`,
        message: `anchor "${anchor.id}" sits at (${anchor.row},${anchor.col}), which is not a position on a ${notation.rows} x ${notation.columns} field`,
      })
    }
  })

  const occupied = new Map<string, string>()
  for (const anchor of belt.anchors) {
    const key = `${anchor.row},${anchor.col}`
    const taken = occupied.get(key)
    if (taken !== undefined) {
      problems.push({
        path: 'anchors',
        message: `"${anchor.id}" and "${taken}" both sit at (${key})`,
      })
    }
    occupied.set(key, anchor.id)
  }

  return { ok: problems.length === 0, problems }
}
