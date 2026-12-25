import { glyphs } from '@miadi/orpheus-core'

import type { Melody, MelodyStore } from './store.js'

/**
 * The cosmology, as melodies.
 *
 * Absorbed verbatim from `seedInitialData()` in
 * `Ava8/app/api/melodies/route.ts`: one melody per glyph, keyed by the glyph's
 * **name** (not its id) and carrying its `abcNotation`. The one change is that
 * it reads `glyphs()` rather than the imported JSON, so a cosmology swapped in
 * with `loadMusicData()` seeds its own melodies.
 */
export function glyphSeedMelodies(): Melody[] {
  return Object.values(glyphs()).map((glyph) => ({ name: glyph.name, abc: glyph.abcNotation }))
}

/**
 * Seed the store when, and only when, it is empty.
 *
 * The prototype ran `redis.keys("melody:*")` on every `GET` and seeded when the
 * result was empty; this keeps that behaviour, including the "only if no
 * melodies exist" guard, so a user's saved melodies are never overwritten.
 *
 * @returns how many melodies were written — `0` when the store already had some.
 */
export async function seedIfEmpty(store: MelodyStore): Promise<number> {
  const existing = await store.list()
  if (existing.length > 0) return 0

  const seeds = glyphSeedMelodies()
  for (const melody of seeds) {
    await store.save(melody)
  }
  return seeds.length
}
