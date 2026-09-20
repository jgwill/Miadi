import { cellAt } from './notation.js'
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
 * Structural checks only: that the field is the size it claims, that every
 * anchor is on it, and that ids are unique.
 *
 * Nothing here judges whether a belt is *right* — whether its category suits its
 * story, whether a reading is apt, whether the weave means what it says. Those
 * are not decidable by a validator, and a validator that pretended otherwise
 * would be making the authoring decisions it is meant to leave alone.
 */
export function validateBelt(belt: Belt): BeltValidation {
  const problems: BeltProblem[] = []
  const { notation } = belt

  const expected = notation.rows * notation.columns
  if (notation.cells.length !== expected) {
    problems.push({
      path: 'notation.cells',
      message: `field is ${notation.rows} x ${notation.columns} (${expected} beads) but carries ${notation.cells.length}`,
    })
  }

  const seen = new Set<string>()
  belt.anchors.forEach((anchor, index) => {
    if (seen.has(anchor.id)) {
      problems.push({ path: `anchors[${index}].id`, message: `duplicate anchor id "${anchor.id}"` })
    }
    seen.add(anchor.id)

    if (cellAt(notation, anchor.row, anchor.col) === undefined) {
      problems.push({
        path: `anchors[${index}]`,
        message: `anchor "${anchor.id}" sits at (${anchor.row},${anchor.col}), off a ${notation.rows} x ${notation.columns} field`,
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
