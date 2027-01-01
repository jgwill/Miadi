/** Which keys a screen of some width shows. No page here: the element draws what this says. */

/** A finger needs this much, in pixels. */
export const KEY_WIDTH = 44
const WHITES = [0, 2, 4, 5, 7, 9, 11]
/** One octave, and four and a key. */
const FEWEST = 7, MOST = 29
/** The lowest and the highest C a keyboard begins with. */
const LOWEST = 12, HIGHEST = 108

export interface Key {
  note: number
  black: boolean
  /** How many white keys stand to its left. */
  after: number
}

/** How many white keys fit. Seven at least, so a narrow page still has an octave. */
export const whitesIn = (width: number): number => Math.min(MOST, Math.max(FEWEST, Math.floor(width / KEY_WIDTH) || 0))

/** The C to begin with, so that middle C is near the middle. */
export const firstNote = (whites: number): number => (whites < 12 ? 60 : whites < 25 ? 48 : 36)

/** The keys from a C, low to high. None is above note 127. */
export function keysFrom(first: number, whites: number): Key[] {
  const keys: Key[] = []
  for (let note = first, after = 0; note <= 127; note += 1) {
    const black = !WHITES.includes(note % 12)
    if (!black && after === whites) break
    // A black key needs a white one on each side of it.
    if (black && after === whites) continue
    keys.push({ note, black, after })
    if (!black) after += 1
  }
  return keys
}

/** An octave lower (-1) or higher (1), or null when there is none. */
export function octaveFrom(first: number, step: -1 | 1): number | null {
  const next = first + 12 * step
  return next < LOWEST || next > HIGHEST ? null : next
}
