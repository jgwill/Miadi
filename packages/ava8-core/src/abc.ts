/**
 * A text model for ABC notation — headers in, headers out, structural
 * validation, multi-tune split/join.
 *
 * Deliberately abcjs-free: nothing here parses music, it reads and rewrites the
 * header block. The prototype had no such layer at all; ABC strings were passed
 * around raw and only ever inspected by abcjs inside a React component.
 */

export interface AbcTuneInfo {
  /** `X:` */
  index?: string
  /** `T:` */
  title?: string
  /** `M:` */
  meter?: string
  /** `L:` */
  unitNoteLength?: string
  /** `K:` */
  key?: string
  /** `Q:` resolved to bpm, best effort. */
  tempo?: number
  /** `C:` */
  composer?: string
  /** `R:` */
  rhythm?: string
}

/** The header letters this package addresses by name. */
export type AbcHeaderField = 'X' | 'T' | 'M' | 'L' | 'K' | 'Q' | 'C' | 'R'

const HEADER_LINE = /^[ \t]*([A-Za-z]):(.*)$/

/** Header letters defined by the ABC v2.1 standard. Anything else earns a warning. */
const KNOWN_HEADER_LETTERS = new Set([
  'A', 'B', 'C', 'D', 'F', 'G', 'H', 'I', 'K', 'L', 'M', 'N', 'O', 'P',
  'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Z',
  'm', 'r', 's', 'w',
])

/** Canonical header order used when inserting a header that is not present yet. */
const FIELD_ORDER: AbcHeaderField[] = ['X', 'T', 'C', 'R', 'M', 'L', 'Q', 'K']

function toLines(abc: string): string[] {
  return String(abc ?? '').replace(/\r\n?/g, '\n').split('\n')
}

function isComment(line: string): boolean {
  return line.trimStart().startsWith('%')
}

/**
 * Index one past the last line of the header block.
 *
 * ABC puts `K:` last, so the block ends there when a key is present; otherwise
 * it ends at the first line that is neither a header, a comment, nor blank.
 */
function headerBlockEnd(lines: string[]): number {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '' || isComment(line)) continue
    const match = HEADER_LINE.exec(line)
    if (!match) return i
    if (match[1] === 'K') return i + 1
  }
  return lines.length
}

/** `Q:1/4=120`, `Q:"Allegro" 1/4=120` and bare `Q:120` all resolve to 120. */
function parseTempo(value: string): number | undefined {
  const equals = value.lastIndexOf('=')
  const tail = equals === -1 ? value : value.slice(equals + 1)
  const match = /(\d+)/.exec(tail)
  if (!match) return undefined
  if (equals === -1 && !/^\s*\d+\s*$/.test(value)) return undefined
  const bpm = Number.parseInt(match[1], 10)
  return Number.isFinite(bpm) ? bpm : undefined
}

/**
 * Read the header block of a single tune.
 *
 * Survives the prototype's real data, e.g.
 * `"X:1\nT:The Spiral Awakens\nM:4/4\nL:1/8\nK:Cmin\nC2E2G2c2|G2E2C4|"`.
 * The first occurrence of each field wins; later `T:` lines are subtitles.
 */
export function parseAbcHeaders(abc: string): AbcTuneInfo {
  const lines = toLines(abc)
  const end = headerBlockEnd(lines)
  const info: AbcTuneInfo = {}

  for (let i = 0; i < end; i++) {
    const match = HEADER_LINE.exec(lines[i])
    if (!match) continue
    const [, field, rawValue] = match
    const value = rawValue.trim()

    switch (field) {
      case 'X':
        if (info.index === undefined) info.index = value
        break
      case 'T':
        if (info.title === undefined) info.title = value
        break
      case 'M':
        if (info.meter === undefined) info.meter = value
        break
      case 'L':
        if (info.unitNoteLength === undefined) info.unitNoteLength = value
        break
      case 'K':
        if (info.key === undefined) info.key = value
        break
      case 'C':
        if (info.composer === undefined) info.composer = value
        break
      case 'R':
        if (info.rhythm === undefined) info.rhythm = value
        break
      case 'Q': {
        if (info.tempo !== undefined) break
        const bpm = parseTempo(value)
        if (bpm !== undefined) info.tempo = bpm
        break
      }
      default:
        break
    }
  }

  return info
}

/**
 * Everything after the header block — the music, with the headers removed.
 *
 * Input that is already a bare body (no header lines at all) comes back
 * unchanged, so `abcBodyToNotes` accepts a whole tune or just its body.
 *
 * Internal: consumed by `src/abc-notes.ts`, not re-exported from the package
 * root.
 */
export function abcBody(abc: string): string {
  const lines = toLines(abc)
  return lines.slice(headerBlockEnd(lines)).join('\n')
}

/** `T:` of the tune, or `undefined`. */
export function abcTitle(abc: string): string | undefined {
  return parseAbcHeaders(abc).title
}

/**
 * Set or replace one header, keeping ABC's canonical field order when inserting.
 *
 * `K:` always lands last in the header block; every other field is inserted
 * before `K:` at its canonical rank.
 */
export function setAbcHeader(abc: string, field: AbcHeaderField, value: string): string {
  const lines = toLines(abc)
  const end = headerBlockEnd(lines)

  for (let i = 0; i < end; i++) {
    const match = HEADER_LINE.exec(lines[i])
    if (match && match[1] === field) {
      lines[i] = `${field}:${value}`
      return lines.join('\n')
    }
  }

  const rank = FIELD_ORDER.indexOf(field)
  let insertAt = end
  for (let i = 0; i < end; i++) {
    const match = HEADER_LINE.exec(lines[i])
    if (!match) continue
    const otherRank = FIELD_ORDER.indexOf(match[1] as AbcHeaderField)
    if (otherRank === -1) continue
    if (otherRank > rank) {
      insertAt = i
      break
    }
    insertAt = i + 1
  }

  lines.splice(insertAt, 0, `${field}:${value}`)
  return lines.join('\n')
}

/**
 * Canonical whitespace: LF line endings, no trailing spaces, no blank lines in
 * the header block, at most one blank line in the body, no leading or trailing
 * blank lines, and `X:  1` tightened to `X:1`. Idempotent.
 */
export function normalizeAbc(abc: string): string {
  const lines = toLines(abc).map((line) => line.replace(/[ \t]+$/, ''))
  const end = headerBlockEnd(lines)

  const header: string[] = []
  for (let i = 0; i < end; i++) {
    const line = lines[i]
    if (line.trim() === '') continue
    const match = HEADER_LINE.exec(line)
    header.push(match ? `${match[1]}:${match[2].trim()}` : line.trimStart())
  }

  const body: string[] = []
  for (let i = end; i < lines.length; i++) {
    const line = lines[i]
    if (line.trim() === '' && body.length > 0 && body[body.length - 1] === '') continue
    body.push(line.trim() === '' ? '' : line)
  }
  while (body.length > 0 && body[0] === '') body.shift()
  while (body.length > 0 && body[body.length - 1] === '') body.pop()

  return [...header, ...body].join('\n')
}

/**
 * Structural validation only — no abcjs, no music parsing.
 *
 * Errors block: no `X:`, no `K:`, tune body before `K:`, empty body.
 * Warnings do not block: unknown header letters, missing `T:`, missing `M:`.
 */
export function validateAbc(abc: string): { valid: boolean; errors: string[]; warnings: string[] } {
  const errors: string[] = []
  const warnings: string[] = []
  const lines = toLines(abc)

  let sawX = false
  let sawK = false
  let sawT = false
  let sawM = false
  let bodyBeforeKey = false
  let bodyLines = 0

  for (const line of lines) {
    if (line.trim() === '' || isComment(line)) continue
    const match = HEADER_LINE.exec(line)

    if (!sawK) {
      if (!match) {
        bodyBeforeKey = true
        continue
      }
      const field = match[1]
      if (field === 'X') sawX = true
      else if (field === 'T') sawT = true
      else if (field === 'M') sawM = true
      else if (field === 'K') sawK = true
      if (!KNOWN_HEADER_LETTERS.has(field)) {
        warnings.push(`Unknown header letter "${field}:" — not an ABC v2.1 field`)
      }
      continue
    }

    // Past K:. Lyric/annotation lines such as `w:` are not music.
    if (!match) bodyLines++
  }

  if (!sawX) errors.push('Missing X: reference number header')
  if (!sawK) errors.push('Missing K: key header')
  if (bodyBeforeKey) errors.push('Tune body appears before the K: header — K: must close the header block')
  if (sawK && bodyLines === 0) errors.push('Tune has an empty body — no music follows K:')
  if (!sawT) warnings.push('Missing T: title header')
  if (!sawM) warnings.push('Missing M: meter header')

  return { valid: errors.length === 0, errors, warnings }
}

/**
 * Split a multi-tune ABC file into individual tunes at each `X:` line.
 *
 * Any preamble before the first `X:` is dropped. Input with no `X:` at all comes
 * back as a single tune so nothing is silently lost.
 */
export function splitAbcTunes(abc: string): string[] {
  const lines = toLines(abc)
  const tunes: string[] = []
  let current: string[] | null = null

  for (const line of lines) {
    if (/^[ \t]*X:/.test(line)) {
      if (current) tunes.push(current.join('\n'))
      current = [line]
      continue
    }
    if (current) current.push(line)
  }
  if (current) tunes.push(current.join('\n'))

  if (tunes.length === 0) {
    const only = normalizeAbc(abc)
    return only === '' ? [] : [only]
  }
  return tunes.map((tune) => normalizeAbc(tune)).filter((tune) => tune !== '')
}

/** Concatenate tunes into one file, renumbering `X:` as 1..n. */
export function joinAbcTunes(tunes: string[]): string {
  return tunes
    .map((tune) => normalizeAbc(tune))
    .filter((tune) => tune !== '')
    .map((tune, i) => normalizeAbc(setAbcHeader(tune, 'X', String(i + 1))))
    .join('\n\n')
}
