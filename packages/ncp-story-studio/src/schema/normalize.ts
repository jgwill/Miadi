// Real NCP files in the wild are not all shaped the same way. The canonical
// examples ship in three layouts, and older exports omit whole collections.
// Normalizing them is fine; doing it silently is not, so every adaptation is
// reported as a note the caller can show.
import { NCP_SCHEMA_VERSION } from './constants.js'
import type { Narrative, NcpDocument, Story } from './types.js'

export interface NormalizeNote {
  path: string
  action: string
}

export interface NormalizeResult {
  document: NcpDocument
  notes: NormalizeNote[]
}

const EMPTY_SUBTEXT = {
  perspectives: [],
  players: [],
  dynamics: [],
  storypoints: [],
  storybeats: [],
} as const

/**
 * Accepts:
 * - `{ schema_version, story }` — canonical, passed through
 * - `{ story, narratives }` — the layout `anora.json` and `the-shawshank-redemption.json` use
 * - `{ story }` without a schema version
 * - a bare story object
 */
export function normalizeNcpInput(input: unknown, options?: { schemaVersion?: string }): NormalizeResult {
  const notes: NormalizeNote[] = []
  if (typeof input !== 'object' || input === null) {
    throw new TypeError('an NCP document must be an object')
  }
  const raw = input as Record<string, unknown>

  let storyRaw: Record<string, unknown>
  if (typeof raw['story'] === 'object' && raw['story'] !== null) {
    storyRaw = { ...(raw['story'] as Record<string, unknown>) }
  } else if (Array.isArray(raw['narratives'])) {
    storyRaw = { ...raw }
    notes.push({ path: '$', action: 'treated the top-level object as the story' })
  } else {
    throw new TypeError('no `story` object and no `narratives` array: this is not an NCP document')
  }

  if (!Array.isArray(storyRaw['narratives']) && Array.isArray(raw['narratives'])) {
    storyRaw['narratives'] = raw['narratives']
    notes.push({ path: '$.narratives', action: 'moved top-level `narratives` under `story`' })
  }
  if (!Array.isArray(storyRaw['narratives'])) {
    storyRaw['narratives'] = []
    notes.push({ path: '$.story.narratives', action: 'added an empty `narratives` array' })
  }

  const narratives = (storyRaw['narratives'] as unknown[]).map((narrativeRaw, index) =>
    normalizeNarrative(narrativeRaw, `$.story.narratives[${index}]`, notes),
  )

  const schemaVersion =
    typeof raw['schema_version'] === 'string' ? raw['schema_version'] : (options?.schemaVersion ?? NCP_SCHEMA_VERSION)
  if (typeof raw['schema_version'] !== 'string') {
    notes.push({ path: '$.schema_version', action: `assumed \`${schemaVersion}\`` })
  }

  const story = { ...storyRaw, narratives } as unknown as Story
  return { document: { schema_version: schemaVersion, story }, notes }
}

/**
 * The prototype's own documents name the structural point of view `pov`; the
 * canonical schema calls it `author_structural_pov`. Carrying `pov` through
 * untouched loses it silently — the validator has no rule about a stray field —
 * so it is renamed here and reported.
 */
function renamePov(raw: Record<string, unknown>, path: string, notes: NormalizeNote[]): Record<string, unknown> {
  if (typeof raw['pov'] !== 'string') return raw
  const { pov, ...rest } = raw
  if (typeof rest['author_structural_pov'] === 'string') {
    notes.push({ path: `${path}.pov`, action: 'dropped: `author_structural_pov` is already set' })
    return rest
  }
  notes.push({ path: `${path}.pov`, action: 'read as `author_structural_pov`' })
  return { ...rest, author_structural_pov: pov }
}

function normalizeNarrative(input: unknown, path: string, notes: NormalizeNote[]): Narrative {
  if (typeof input !== 'object' || input === null) {
    throw new TypeError(`${path} is not a narrative object`)
  }
  const raw = { ...(input as Record<string, unknown>) }

  const subtextRaw = (typeof raw['subtext'] === 'object' && raw['subtext'] !== null ? raw['subtext'] : {}) as Record<
    string,
    unknown
  >
  if (typeof raw['subtext'] !== 'object' || raw['subtext'] === null) {
    notes.push({ path: `${path}.subtext`, action: 'added an empty `subtext`' })
  }
  const subtext: Record<string, unknown> = {}
  for (const key of Object.keys(EMPTY_SUBTEXT) as (keyof typeof EMPTY_SUBTEXT)[]) {
    if (Array.isArray(subtextRaw[key])) {
      subtext[key] =
        key === 'perspectives'
          ? (subtextRaw[key] as unknown[]).map((candidate, index) =>
              typeof candidate === 'object' && candidate !== null
                ? renamePov(candidate as Record<string, unknown>, `${path}.subtext.perspectives[${index}]`, notes)
                : candidate,
            )
          : subtextRaw[key]
    } else {
      subtext[key] = []
      notes.push({ path: `${path}.subtext.${key}`, action: 'added an empty array' })
    }
  }

  const storytellingRaw = (
    typeof raw['storytelling'] === 'object' && raw['storytelling'] !== null ? raw['storytelling'] : {}
  ) as Record<string, unknown>
  if (typeof raw['storytelling'] !== 'object' || raw['storytelling'] === null) {
    notes.push({ path: `${path}.storytelling`, action: 'added an empty `storytelling`' })
  }
  const storytelling: Record<string, unknown> = {}
  for (const key of ['overviews', 'moments'] as const) {
    if (Array.isArray(storytellingRaw[key])) {
      storytelling[key] = storytellingRaw[key]
    } else {
      storytelling[key] = []
      notes.push({ path: `${path}.storytelling.${key}`, action: 'added an empty array' })
    }
  }

  return { ...raw, subtext, storytelling } as unknown as Narrative
}
