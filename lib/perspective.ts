/**
 * The three perspectives on one event: engineer, ceremony, story_engine.
 *
 * They are readings of the same event, not separate universes (jgwill/Miadi#676).
 * Stored values are the bare names. Records written before the rename carry
 * 'engineer-world', 'ceremony-world', 'story-engine-world' or the uppercase API
 * forms; readers map all of them to the bare value.
 */

export type PerspectiveValue = 'engineer' | 'ceremony' | 'story_engine'

export const PERSPECTIVE_VALUES: readonly PerspectiveValue[] = ['engineer', 'ceremony', 'story_engine']

/** Map any stored spelling to the bare value, or undefined when it is not a perspective. */
export function toPerspectiveValue(value: unknown): PerspectiveValue | undefined {
  if (typeof value !== 'string') return undefined
  const bare = value.trim().toLowerCase().replace(/[-_\s]world$/, '').replace(/[-\s]/g, '_')
  return (PERSPECTIVE_VALUES as readonly string[]).includes(bare) ? (bare as PerspectiveValue) : undefined
}

/** Map a stored list, dropping entries that are not perspectives and duplicates. */
export function toPerspectiveValues(list: unknown): PerspectiveValue[] {
  if (!Array.isArray(list)) return []
  const out: PerspectiveValue[] = []
  for (const item of list) {
    const value = toPerspectiveValue(item)
    if (value && !out.includes(value)) out.push(value)
  }
  return out
}
