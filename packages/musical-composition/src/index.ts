/**
 * @miadi/musical-composition — the studio artifact domain home.
 *
 * This module exports the domain's vocabulary and nothing else. No studio
 * code exists yet, and none is invented here: the studio's successor shape
 * is undecided and held by the human (rispecs/capture-vocabulary.spec.md
 * §11.2). What CAN be stated is what the vocabulary law (§3) already ruled:
 * the domain's name, and the songwriting layer the studio owns.
 *
 * MIDI takes and every other capture belong to the capture domain
 * (`@miadi/capture`); this domain will consume `@miadi/capture-client` for
 * its capture needs. Today it consumes nothing, and says so.
 */

/** The domain name, as ruled 2026-08-09 (rispecs/capture-vocabulary.spec.md §3). */
export const MUSICAL_COMPOSITION_DOMAIN = "musical-composition" as const

/**
 * The songwriting layer — the fields the studio owns, exactly as the
 * vocabulary law names them: key, capo, tempo, sections, chords.
 */
export const SONGWRITING_LAYER = [
  "key",
  "capo",
  "tempo",
  "sections",
  "chords",
] as const

export type SongwritingField = (typeof SONGWRITING_LAYER)[number]
