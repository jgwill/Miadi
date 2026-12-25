/**
 * ABC CONSTRUCTION — the guards the atelier paid for on 2026-08-16.
 *
 * Ported from `atelier-jerry/scripts/atelier_abc.py` (standard library only, no
 * I/O at all). This file invents nothing: it encodes SIX TRAPS that were each
 * measured against the real tools on a real host, and that this package exists
 * to make unrepeatable. Every rule below carries the measurement that produced
 * it, because a rule without its number is an opinion, and an opinion is what
 * gets edited away six months later.
 *
 *   1. AN EXPLICIT ACCIDENTAL ON EVERY NOTE, naturals included.   -> `pitch`
 *   2. A BARE `Q:` IN A MULTI-VOICE BODY IS SILENTLY IGNORED.     -> `tempoInline`
 *   3. A FIVE-EIGHTH REST CANNOT BE ONE `z5`.                     -> `rest`
 *   4. A RANGE NARROWER THAN AN OCTAVE LEAVES PITCH CLASSES
 *      WITH NO REPRESENTATIVE.                                    -> `inWindow`
 *   5. DRUMS ARE A VOICE ON CHANNEL 10, AND NEVER A PROGRAM.      -> `drumBar`, `header`
 *   6. `clef=treble-8` SOUNDS AN OCTAVE BELOW WHAT IS WRITTEN.    -> `header`
 *
 * And one measurement that is not a trap but the reason `dynamics` is written
 * rather than emitted as a MIDI directive: `%%MIDI beat` WAS MEASURED NOT
 * REACHING VOICE 1 — the rendered MIDI carried velocities 80-105 where 40-112
 * had been asked for. Written marks (`!pp!` … `!fff!`) arrive twice instead:
 * abc2midi turns them into velocity and abcm2ps engraves them in the score.
 *
 * What does NOT live here: `RegisterPlan` and `provenance`. They belong to
 * `@miadi/orpheus-atelier`, which depends on this package. The edge runs one way
 * and it is never reversed, so anything here that a register plan needs takes
 * `lo` / `hi` as arguments instead of asking a plan for them.
 *
 * Pure text, like the rest of `@miadi/orpheus-core`: no filesystem, no process, no
 * `node:*` import, nothing that a browser page cannot evaluate.
 */

import { Ava8Error, InvalidNoteError } from './errors.js'

// ═════════════════════════════════════════════════════════════════════════
//  Errors — each one carries its own fix in its text.
// ═════════════════════════════════════════════════════════════════════════

/**
 * A duration abcm2ps refuses — it answers "Note too much dotted" and exits 1.
 *
 * Raised by `splitLength`, `pitch`, `tiedNote` and `rest` at construction time,
 * so the refusal happens where the number is written rather than in a render
 * that runs minutes later and names no line.
 */
export class IllegalLength extends Ava8Error {
  /** The offending duration, in units of `L:`. */
  readonly units: number

  constructor(units: number, detail: string) {
    super(detail)
    this.name = 'IllegalLength'
    this.units = units
  }
}

/**
 * A pitch class has no representative inside the requested MIDI range.
 *
 * Raised by `inWindow`. The message names the fix — a full octave — because the
 * original failure was a bare `assert` with no text, and two of six harmonic
 * stations went silently unplayable behind it.
 */
export class WindowTooNarrow extends Ava8Error {
  /** The pitch class, 0-11, that had nowhere to live. */
  readonly pitchClass: number
  /** The bottom of the range asked for. */
  readonly lo: number
  /** The top of the range asked for. */
  readonly hi: number

  constructor(pitchClass: number, lo: number, hi: number, detail: string) {
    super(detail)
    this.name = 'WindowTooNarrow'
    this.pitchClass = pitchClass
    this.lo = lo
    this.hi = hi
  }
}

/**
 * Two named MIDI bands overlap.
 *
 * Nothing in this package raises it: the `RegisterPlan` that does lives in
 * `@miadi/orpheus-atelier`, one layer up. The class lives HERE because the
 * dependency runs one way — a consumer that catches `Ava8Error` has to catch
 * this one too, and an error class defined above the layer that everybody
 * imports makes `instanceof` stop working across the seam.
 *
 * Two crossing bands make an emptiness check useless: the band that had to stay
 * empty is no longer verifiable, because a note in the overlap belongs to both.
 */
export class BandsOverlap extends Ava8Error {
  constructor(detail: string) {
    super(detail)
    this.name = 'BandsOverlap'
  }
}

// ═════════════════════════════════════════════════════════════════════════
//  1. PITCHES — an explicit accidental on every note
// ═════════════════════════════════════════════════════════════════════════

/**
 * Pitch class -> its ABC letter WITH the accidental written out.
 *
 * The natural sign `=` is not decoration. Without it, a `^C` placed earlier in
 * the same bar changes every later C of that bar.
 */
export const NOTE_LETTER: Readonly<Record<number, string>> = Object.freeze({
  0: '=C',
  1: '^C',
  2: '=D',
  3: '^D',
  4: '=E',
  5: '=F',
  6: '^F',
  7: '=G',
  8: '^G',
  9: '=A',
  10: '^A',
  11: '=B',
})

function buildLegalLengths(): readonly number[] {
  const set = new Set<number>()
  for (let k = 0; k <= 6; k++) set.add(2 ** k)
  for (let k = 0; k <= 5; k++) set.add(3 * 2 ** k)
  for (let k = 0; k <= 3; k++) set.add(7 * 2 ** k)
  return Object.freeze([...set].sort((a, b) => a - b))
}

/**
 * The whole-number durations abcm2ps accepts, in units of `L:` — plain (2^k),
 * dotted (3·2^k) and double-dotted (7·2^k).
 *
 * Measured on abcm2ps-8.14.14: 5, 9, 10 and 11 exit 1 with "Note too much
 * dotted"; 1, 2, 3, 4, 6, 7, 8, 12, 14 and 16 pass.
 *
 * THE TABLE IS SOUND, NOT COMPLETE, and it is deliberately left that way.
 * Re-measured on 2026-08-17, same abcm2ps, under `L:1/8`:
 *
 *   · 15 and 30 (TRIPLE-dotted, 15·2^k) are ACCEPTED by abcm2ps and refused
 *     here. The cost is one extra sign — `rest(15)` writes `z14 z`, which lasts
 *     exactly as long and reads fine. The cost of the other direction is a score
 *     that does not exist, so the table stays conservative.
 *   · 56, 64 and 96 are listed here but abcm2ps answers "Bad length" for them
 *     under `L:1/8`, and accepts all three under `L:1/32`. The ceiling is on the
 *     ABSOLUTE duration, not on the figure — and this table cannot see `L:`,
 *     which is a header field a caller sets somewhere else entirely. Nothing
 *     under 56 units was refused at any `L:` measured, and 56 units of an eighth
 *     is seven bars of 4/4 held on one sign, so the hole is real and remote.
 *     Do not read `isLegalLength(64) === true` as "abcm2ps will engrave it".
 */
export const LEGAL_LENGTHS: readonly number[] = buildLegalLengths()

/**
 * True if `n` units of `L:` can be written as ONE figure.
 *
 * The counter-example that costs money is 5. See `rest` and `tiedNote`.
 */
export function isLegalLength(n: number): boolean {
  return Number.isInteger(n) && LEGAL_LENGTHS.includes(n)
}

/**
 * Split `n` units into legal figures, GREEDY LONGEST-FIRST.
 *
 * `splitLength(5)` -> `[4, 1]`, `splitLength(11)` -> `[8, 3]`.
 *
 * Longest-first is the choice a musician reads fastest: the beat that carries
 * the weight is written first and the remainder hangs off it, which is also how
 * abcm2ps beams it.
 */
export function splitLength(n: number): number[] {
  const units = Math.trunc(n)
  if (!Number.isFinite(n) || units <= 0) {
    throw new IllegalLength(units, `a duration must be strictly positive, got ${JSON.stringify(n)}`)
  }
  const out: number[] = []
  let remaining = units
  while (remaining > 0) {
    let take = 0
    for (const candidate of LEGAL_LENGTHS) {
      if (candidate <= remaining && candidate > take) take = candidate
    }
    out.push(take)
    remaining -= take
  }
  return out
}

const WRITABLE_FIGURES = LEGAL_LENGTHS.filter((x) => x <= 32).join(', ')

/**
 * The duration suffix of an ABC token.
 *
 * `undefined`/`null` and 1 are not written; a string (`'3/2'`, `'/2'`) passes
 * through on the caller's responsibility; an integer is checked against
 * `LEGAL_LENGTHS`.
 */
function lengthToken(length: number | string | null | undefined): string {
  if (length === null || length === undefined) return ''
  if (typeof length === 'string') return length
  const n = Math.trunc(length)
  if (n === 1) return ''
  if (!isLegalLength(n)) {
    throw new IllegalLength(
      n,
      `length ${n} is illegal: abcm2ps answers "Note too much dotted" and exits 1. ` +
        `The writable figures are ${WRITABLE_FIGURES}. For a note use tiedNote(midi, ${n}); ` +
        `for a rest use rest(${n}).`,
    )
  }
  return String(n)
}

/**
 * A MIDI note -> its ABC token, EXPLICIT ACCIDENTAL INCLUDED.
 *
 * C4 = MIDI 60 = `=C`. Octaves go lowercase then apostrophes upward, commas
 * downward: `pitch(60)` -> `'=C'`, `pitch(61)` -> `'^C'`, `pitch(48)` -> `'=C,'`,
 * `pitch(36)` -> `'=C,,'`, `pitch(72)` -> `'=c'`, `pitch(84)` -> `"=c'"`,
 * `pitch(67, 2)` -> `'=G2'`.
 *
 * WHY THE NATURAL IS ALWAYS WRITTEN
 * In ABC an accidental holds until the bar line, for every later note of THE
 * SAME LETTER. Writing `^F ... F` inside one bar does not give F sharp then F
 * natural: it gives TWO F sharps.
 *
 * Reproduced with abc2midi 4.88, one bar, the same intent twice:
 *
 *     ^F,, =G,,  F,, =G,, ^F,, =G,,  F,, =G,,  -> 42 43 42 43 42 43 42 43
 *     ^F,, =G,, =F,, =G,, ^F,, =G,, =F,, =G,,  -> 42 43 41 43 42 43 41 43
 *
 * That is the "42 instead of 41" the atelier paid for, exactly. The condition is
 * a letter RECURRING in a bar after an accidental — which is why a chromatic or
 * modal line is where it bites, and why a run that happens never to repeat a
 * letter renders fine and teaches you nothing.
 *
 * The cost of the systematic natural is one character. The cost of leaving it
 * out is a wrong pitch that no reading of the source reveals — it only shows up
 * in the rendered MIDI.
 *
 * `length` is in units of `L:`. An integer is checked here, so 5 raises
 * `IllegalLength` instead of letting abcm2ps refuse the score much later.
 *
 * @throws {InvalidNoteError} on a MIDI number outside 0..127.
 * @throws {IllegalLength} on a duration abcm2ps cannot write as one figure.
 */
export function pitch(midi: number, length?: number | string | null): string {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) {
    throw new InvalidNoteError(String(midi), 'expected an integer MIDI number in 0..127')
  }
  let token = NOTE_LETTER[((midi % 12) + 12) % 12]
  const octave = Math.floor(midi / 12) - 5 // 0 = the octave of C4
  if (octave >= 1) {
    token = token.slice(0, -1) + token.slice(-1).toLowerCase() + "'".repeat(octave - 1)
  } else if (octave < 0) {
    token += ','.repeat(-octave)
  }
  return token + lengthToken(length)
}

/**
 * A note of an illegal duration, written as tied legal figures.
 *
 * `tiedNote(60, 5)` -> `'=C4-=C'`.
 *
 * This is the only honest way to hold five eighths on one pitch: `=C5` does not
 * exist for abcm2ps.
 */
export function tiedNote(midi: number, eighths: number): string {
  return splitLength(eighths)
    .map((part) => pitch(midi, part))
    .join('-')
}

// ═════════════════════════════════════════════════════════════════════════
//  2. RANGES — a full octave, or a pitch class has nowhere to live
// ═════════════════════════════════════════════════════════════════════════

/**
 * The pitch of `pitchClass` that lives inside the MIDI range `[lo, hi]` —
 * the HIGHEST representative of the class that still fits under `hi`.
 *
 * `inWindow(9, 59, 69)` -> 69 (the A of 59-69). `inWindow(2, 33, 44)` -> 38.
 *
 * THE TRAP, AND IT BROKE TWO STATIONS OUT OF SIX
 * A span of fewer than twelve semitones does not contain all twelve classes.
 * Written 59-67 it has no A at all (57 is below, 69 is above); written 69-79 it
 * has no G sharp (68 is below, 80 is above). Two of six harmonic stations became
 * unplayable with nothing saying so before the render. The original generator
 * hid the problem behind a `while n < lo: n += 12` that pushed the note ABOVE
 * `hi`, followed by a bare `assert` with no message.
 *
 * THE FIX IS A FULL OCTAVE: `hi - lo >= 11`. The error below says that in words.
 *
 * `lo` / `hi` are arguments rather than a band name on purpose: the register
 * plan that names bands lives in `@miadi/orpheus-atelier`, one layer above this
 * package, and this package never imports upward.
 *
 * @throws {WindowTooNarrow} when the class has no representative in the range.
 */
export function inWindow(pitchClass: number, lo: number, hi: number): number {
  const pc = ((Math.trunc(pitchClass) % 12) + 12) % 12
  const low = Math.trunc(lo)
  const high = Math.trunc(hi)
  if (high < low) {
    throw new WindowTooNarrow(pc, low, high, `inverted range: lo=${low} > hi=${high}`)
  }
  const n = pc + 12 * Math.floor((high - pc) / 12) // highest one at or below hi
  if (n < low) {
    const span = high - low + 1
    throw new WindowTooNarrow(
      pc,
      low,
      high,
      `pitch class ${pc} (${NOTE_LETTER[pc]}) has no representative in the MIDI range ` +
        `${low}-${high}: the range is only ${span} semitone${span > 1 ? 's' : ''} wide. ` +
        'A RANGE NARROWER THAN AN OCTAVE leaves pitch classes with nowhere to live, and ' +
        'that is the bug that made two of six harmonic stations unplayable. THE FIX IS A ' +
        `FULL OCTAVE: hi - lo >= 11, for instance ${low}-${Math.max(high, low + 11)}.`,
    )
  }
  return n
}

// ═════════════════════════════════════════════════════════════════════════
//  3. DYNAMICS — written, because the MIDI beat directive does not arrive
// ═════════════════════════════════════════════════════════════════════════

/** The ladder, softest to loudest. */
export const DYNAMIC_MARKS = ['pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff'] as const

/** One rung of the ladder. */
export type DynamicMark = (typeof DYNAMIC_MARKS)[number]

/** A measured value -> the mark of the step it falls in. The last rung is an open ceiling. */
export type DynamicLadder = readonly (readonly [threshold: number, mark: DynamicMark])[]

/**
 * The amplitude steps held in the day's generators.
 *
 * The numbers are deliberately UNITLESS: the atelier's movement captures do not
 * declare their units, and the music comes only from ratios.
 */
export const DEFAULT_DYNAMIC_LADDER: DynamicLadder = Object.freeze([
  [0.2, 'pp'],
  [0.45, 'p'],
  [0.9, 'mp'],
  [1.35, 'mf'],
  [1.8, 'f'],
  [2.2, 'ff'],
  [Number.POSITIVE_INFINITY, 'fff'],
] as const)

function normalizeDynamic(level: string | number): DynamicMark {
  if (typeof level === 'string') {
    const mark = level.trim().replace(/^!+|!+$/g, '').toLowerCase()
    if (!(DYNAMIC_MARKS as readonly string[]).includes(mark)) {
      throw new Ava8Error(`unknown dynamic "${level}"; the ladder is ${DYNAMIC_MARKS.join(' ')}`)
    }
    return mark as DynamicMark
  }
  const i = Math.trunc(level)
  if (!Number.isFinite(level) || i < 0 || i >= DYNAMIC_MARKS.length) {
    throw new Ava8Error(
      `dynamic step ${level} outside 0-${DYNAMIC_MARKS.length - 1} (${DYNAMIC_MARKS.join(' ')})`,
    )
  }
  return DYNAMIC_MARKS[i]
}

/**
 * A WRITTEN dynamic mark: `!pp!` … `!fff!`.
 *
 * `dynamics('mf')` -> `'!mf!'`, `dynamics(3)` -> `'!mf!'`.
 *
 * WHY WRITTEN, AND NOT `%%MIDI beat`
 * The directive WAS MEASURED NOT REACHING VOICE 1. The rendered MIDI carried
 * velocities 80-105 where 40-112 had been asked for: it looked like it was
 * working and was not. Nothing in the source showed it; only re-reading the .mid
 * did.
 *
 * A written mark arrives TWICE instead — abc2midi turns it into velocity, and
 * abcm2ps engraves it in the score. So it is both heard and checkable by eye,
 * which is exactly what a decision a human must be able to undo should be.
 *
 * Only re-emit a mark when it CHANGES; `dynamicsIfChanged` does that for you.
 */
export function dynamics(level: string | number): string {
  return `!${normalizeDynamic(level)}!`
}

/**
 * A measured value -> the written mark of the step it falls in. The first
 * threshold strictly above the value wins.
 */
export function dynamicsFromValue(value: number, ladder: DynamicLadder = DEFAULT_DYNAMIC_LADDER): string {
  for (const [threshold, mark] of ladder) {
    if (value < threshold) return dynamics(mark)
  }
  return dynamics(ladder[ladder.length - 1][1])
}

/**
 * The mark, but ONLY WHEN THE LEVEL CHANGES — `''` when it repeats.
 *
 * `dynamicsIfChanged('mf', 'mf')` -> `''`; `dynamicsIfChanged('f', 'mf')` -> `'!f!'`;
 * `dynamicsIfChanged('pp')` -> `'!pp!'` (nothing came before it).
 *
 * A mark re-emitted every bar clutters the engraved score with a decision that
 * was already made and adds nothing at all to the MIDI: abc2midi holds the
 * velocity until the next mark. The score is half of why the mark is written
 * rather than sent as a MIDI directive, so keeping it readable is not cosmetic.
 */
export function dynamicsIfChanged(level: string | number, previous?: string | number | null): string {
  const mark = normalizeDynamic(level)
  if (previous === null || previous === undefined) return `!${mark}!`
  return normalizeDynamic(previous) === mark ? '' : `!${mark}!`
}

// ═════════════════════════════════════════════════════════════════════════
//  4. MID-TUNE TEMPO — inline, or it does not exist
// ═════════════════════════════════════════════════════════════════════════

/**
 * A tempo change in the middle of a piece: `[Q:1/4=136]`.
 *
 * `tempoInline(136)` -> `'[Q:1/4=136]'`, `tempoInline(240, '1/8')` -> `'[Q:1/8=240]'`.
 *
 * Paste it AT THE HEAD OF THE BAR, INSIDE A VOICE:
 *
 *     [V:1] [Q:1/4=136]=E2 =G =B |
 *
 * THE TRAP
 * A `Q:` field sitting alone on its own line in the body of a MULTI-VOICE tune —
 * one with interleaved `[V:n]` lines, which is every piece this atelier writes —
 * is SILENTLY IGNORED by abc2midi. No warning, no error, exit status 0.
 *
 * Reproduced with abc2midi 4.88, four bars, two voices, the change asked for at
 * bar 3:
 *
 *     bare `Q:1/4=136` on its own line  -> tempo events [96.0]
 *     inline `[Q:1/4=136]` in the voice -> tempo events [96.0, 136.0]
 *
 * And the nastiest part, also measured: in a SINGLE-voice tune the bare form
 * does work. So it works while you are prototyping and stops working the moment
 * the piece grows a second voice, with nothing announcing the change. A 120 ->
 * 136 shift measured on somebody's body ended up existing only in the comments.
 *
 * Always verify by RE-READING the tempo events of the rendered .mid, never the
 * source.
 */
export function tempoInline(bpm: number, unit = '1/4'): string {
  const n = Math.trunc(bpm)
  if (!Number.isFinite(bpm) || n <= 0) {
    throw new Ava8Error(`non-positive tempo: ${JSON.stringify(bpm)}`)
  }
  return `[Q:${unit}=${n}]`
}

// ═════════════════════════════════════════════════════════════════════════
//  5. DRUMS — channel 10
// ═════════════════════════════════════════════════════════════════════════

/**
 * The GM percussion map the atelier uses. The voice carrying them declares
 * `%%MIDI channel 10` and `clef=perc`; the written pitches are then read as
 * percussion numbers, not as notes.
 *
 * kick 36 `=C,,` · snare 38 `=D,,` · clap 39 `^D,,` · closed hat 42 `^F,,` ·
 * open hat 46 `^A,,`.
 */
export const GM_DRUMS: Readonly<Record<string, number>> = Object.freeze({
  kick: 36,
  snare: 38,
  clap: 39,
  hat_closed: 42,
  hat_open: 46,
  // Aliases, so a groove can be typed the way it is spoken.
  hat: 42,
  hh: 42,
  bd: 36,
  sd: 38,
})

/** The MIDI channel GM reserves for percussion. One-based, as every tool prints it. */
export const DRUM_CHANNEL = 10

/**
 * Where a percussion voice strikes, in eighths of a bar.
 *
 * Either a list of indices (`[0, 2, 4, 6]`) or a character grid (`'x.x.x.x.'`) —
 * in the grid anything other than `.`, `-` or `_` is a hit, and spaces and bar
 * lines are ignored.
 */
export type DrumHits = string | readonly number[]

/** A GM percussion name (or a raw MIDI number as a string) -> where it strikes. */
export type DrumPattern = Readonly<Record<string, DrumHits>>

function drumPositions(spec: DrumHits, eighths: number): number[] {
  if (typeof spec === 'string') {
    const grid = [...spec].filter((c) => c !== ' ' && c !== '|')
    if (grid.length !== eighths) {
      throw new Ava8Error(
        `grid of ${grid.length} cells for a bar of ${eighths} eighths: "${spec}"`,
      )
    }
    const out: number[] = []
    grid.forEach((c, i) => {
      if (c !== '.' && c !== '-' && c !== '_') out.push(i)
    })
    return out
  }
  return spec.map((i) => Math.trunc(i))
}

/**
 * One bar of drums, channel 10, written in eighths.
 *
 * `drumBar({ kick: [0, 2, 4, 6], hat_closed: '.x.x.x.x' })` ->
 * `'=C,, ^F,, [=C,,^F,,] ^F,, [=C,,^F,,] ^F,, [=C,,^F,,] ^F,,'`
 *
 * Empty eighths become rests; SIMULTANEOUS HITS GROUP INTO AN ABC CHORD
 * `[=C,,^F,,]`, which abc2midi reads as simultaneous percussion.
 *
 * The voice receiving this text must have been declared with `channel: 10` in
 * `header` — otherwise the pitches come out as bass notes an octave and a half
 * below middle C, and the piece is wrong without any tool complaining. And when
 * you later verify the rendered MIDI against a band that had to stay empty,
 * EXCLUDE CHANNEL 10 FIRST: there a "46" is not a B flat 2, it is an open
 * hi-hat, and a perfectly placed kit would raise a false alarm.
 */
export function drumBar(pattern: DrumPattern, eighths = 8): string {
  if (!Number.isInteger(eighths) || eighths <= 0) {
    throw new Ava8Error(`a bar of ${JSON.stringify(eighths)} eighths`)
  }
  const slots: number[][] = Array.from({ length: eighths }, () => [])

  for (const [name, spec] of Object.entries(pattern)) {
    const known = GM_DRUMS[name]
    const note = known ?? Number.parseInt(name, 10)
    if (!Number.isInteger(note)) {
      throw new Ava8Error(
        `unknown percussion "${name}"; known: ${Object.keys(GM_DRUMS).sort().join(', ')} ` +
          '(or a raw MIDI number)',
      )
    }
    for (const i of drumPositions(spec, eighths)) {
      if (i < 0 || i >= eighths) {
        throw new Ava8Error(`hit outside the bar: eighth ${i} in a bar of ${eighths}`)
      }
      slots[i].push(note)
    }
  }

  return slots
    .map((hits) => {
      const uniq = [...new Set(hits)].sort((a, b) => a - b)
      if (uniq.length === 0) return 'z'
      if (uniq.length === 1) return pitch(uniq[0])
      return `[${uniq.map((n) => pitch(n)).join('')}]`
    })
    .join(' ')
}

/** Four on the floor: one kick on every beat. */
export function fourOnTheFloor(eighths = 8, drum = 'kick'): Record<string, number[]> {
  const hits: number[] = []
  for (let i = 0; i < eighths; i += 2) hits.push(i)
  return { [drum]: hits }
}

/** The offbeat hat: one closed hi-hat on every off-eighth. */
export function offbeatHat(eighths = 8, drum = 'hat_closed'): Record<string, number[]> {
  const hits: number[] = []
  for (let i = 1; i < eighths; i += 2) hits.push(i)
  return { [drum]: hits }
}

// ═════════════════════════════════════════════════════════════════════════
//  6. RESTS — legal for abcm2ps
// ═════════════════════════════════════════════════════════════════════════

/**
 * A rest of `eighths` units of `L:`, written as LEGAL figures.
 *
 * `rest(8)` -> `'z8'`, `rest(5)` -> `'z4 z'`, `rest(1)` -> `'z'`,
 * `rest(11)` -> `'z8 z3'`.
 *
 * THE TRAP
 * `z5` is not a five-eighth rest: it is an error. abcm2ps answers "Note too much
 * dotted" and exits 1 — the score does not exist. Measured on abcm2ps-8.14.14:
 * 5, 9, 10 and 11 fail; 1, 2, 3, 4, 6, 7, 8, 12, 14 and 16 pass. A figure only
 * exists plain, dotted or double-dotted: 2^k, 3·2^k, 7·2^k. A five-eighth rest
 * in 4/4 is therefore TWO SIGNS, not one.
 */
export function rest(eighths: number): string {
  return splitLength(eighths)
    .map((part) => `z${lengthToken(part === 1 ? null : part)}`)
    .join(' ')
}

// ═════════════════════════════════════════════════════════════════════════
//  7. THE HEADER
// ═════════════════════════════════════════════════════════════════════════

/**
 * One voice of a tune.
 *
 * A drum voice declares `channel: 10` and OMITS `program`: on channel 10 the
 * PITCH chooses the percussion, not the program. Passing both raises.
 */
export interface AbcVoiceSpec {
  /** `V:` identifier. Defaults to the voice's 1-based position. */
  id?: string | number
  /** Long name printed at the left of the first staff. */
  name?: string
  /** Short name printed on every later staff. */
  sname?: string
  /** `treble`, `bass`, `perc`, … See the warning on `header` about `-8` clefs. */
  clef?: string
  /** GM program, 0-127. Illegal together with `channel: 10`. */
  program?: number
  /** MIDI channel. 10 is percussion. */
  channel?: number
  /** `%%MIDI control 7`, 0-127. */
  volume?: number
  /** Keep abc2midi's automatic guitar chords. Off by default. */
  gchord?: boolean
}

/** Everything a tune header carries besides its title and its voices. */
export interface AbcHeaderOptions {
  /** `X:`. Default 1. */
  index?: number
  /** A second `T:` line. */
  subtitle?: string
  /** `C:` */
  composer?: string
  /** `M:`. Default `4/4`. */
  meter?: string
  /** `L:`. Default `1/8`. */
  unitLength?: string
  /** `Q:` for the START of the tune. A mid-tune change needs `tempoInline`. */
  tempo?: number
  /** The beat `tempo` counts. Default `1/4`. */
  tempoUnit?: string
  /** `K:`. Default `C`. */
  key?: string
  /** `%%score`. Default: every voice id, bracketed and bar-joined. */
  score?: string
  /** Pasted verbatim BEFORE `X:` — where a provenance block goes. */
  preamble?: string
  /** Extra `%%` directives, emitted after `Q:`. A leading `%%` is optional. */
  directives?: readonly string[]
}

/**
 * A complete tune header: `X`/`T`/`C`/`M`/`L`/`Q`, `%%score`, `K`, then the voices.
 *
 * Each voice gets `%%MIDI gchordoff` (unless `gchord: true`), then
 * `%%MIDI channel` if asked, then `%%MIDI program` and `%%MIDI control 7`.
 *
 * TWO REFUSALS AND A WARNING, ALL PAID FOR
 *
 * CHANNEL 10 AND A PROGRAM TOGETHER RAISE. On channel 10 the program does not
 * choose the instrument — the pitch does. A drum voice that also carries
 * `%%MIDI program` renders as drums anyway on one synth and as a pitched
 * instrument on the next, and neither tool says a word.
 *
 * `clef=treble-8` SOUNDS AN OCTAVE BELOW WHAT IS WRITTEN. It is a tenor / guitar
 * clef: the score shows C4, the instrument plays C3. If you are writing measured
 * pitches — somebody's band, the note he holds — that clef moves all of them by
 * an octave without saying so, and a register check then PASSES while the render
 * is wrong. So `header` emits a `%` warning line under any `clef=…-8`. Use
 * `treble` and write the real pitches; use `-8` only when the score is meant for
 * a transposing instrument, and say so in the provenance.
 *
 * VOICE IDS MUST RUN 1, 2, 3 … WITH NO GAP. Measured on 2026-08-17 with
 * abc2midi 4.88: a header whose voices are `V:1` and `V:3` renders with
 *
 *     Warning in line-char 12-0 : V:3 out of sequence, treating as V:1
 *
 * on stderr and EXIT STATUS 0. The second voice is silently renumbered to 2 and
 * takes MIDI channel 2 with it — so a drum voice that declared `channel: 10`
 * came back on channel index 1, and every kick, hat and clap sounded as a
 * pitched bass note. The kit was correct, the channel directive was correct, and
 * the ONLY thing that said so was a warning on a stream nobody reads. `header`
 * does not renumber for you: it emits the ids you give it, because renumbering
 * would silently disagree with a `%%score` you wrote by hand. Give it 1..n.
 *
 * @throws {Ava8Error} on no voices at all, or on channel 10 plus a program.
 */
export function header(
  title: string,
  voices: readonly AbcVoiceSpec[],
  opts: AbcHeaderOptions = {},
): string {
  const list = [...voices]
  if (list.length === 0) {
    throw new Ava8Error('a tune with no voice; header() wants at least one')
  }

  const {
    index = 1,
    subtitle,
    composer,
    meter = '4/4',
    unitLength = '1/8',
    tempo,
    tempoUnit = '1/4',
    key = 'C',
    score,
    preamble,
    directives = [],
  } = opts

  const lines: string[] = []
  if (preamble) {
    lines.push(preamble.replace(/\n+$/, ''))
    lines.push('%')
  }
  lines.push(`X:${Math.trunc(index)}`)
  lines.push(`T:${title}`)
  if (subtitle) lines.push(`T:${subtitle}`)
  if (composer) lines.push(`C:${composer}`)
  lines.push(`M:${meter}`)
  lines.push(`L:${unitLength}`)
  if (tempo !== undefined) lines.push(`Q:${tempoUnit}=${Math.trunc(tempo)}`)
  for (const directive of directives) {
    lines.push(directive.startsWith('%%') ? directive : `%%${directive}`)
  }
  const ids = list.map((v, i) => String(v.id ?? i + 1))
  lines.push(`%%score ${score ?? `[${ids.join(' | ')}]`}`)
  lines.push(`K:${key}`)

  list.forEach((voice, i) => {
    const id = String(voice.id ?? i + 1)
    const bits = [`V:${id}`]
    if (voice.name) bits.push(`name="${voice.name}"`)
    if (voice.sname) bits.push(`sname="${voice.sname}"`)
    if (voice.clef) bits.push(`clef=${voice.clef}`)
    lines.push(bits.join(' '))

    if (voice.clef && voice.clef.endsWith('-8')) {
      lines.push(
        `% WARNING clef=${voice.clef} SOUNDS AN OCTAVE BELOW what is written ` +
          '-- intended? say so in the provenance.',
      )
    }
    if (!voice.gchord) lines.push('%%MIDI gchordoff')
    if (voice.channel !== undefined) lines.push(`%%MIDI channel ${Math.trunc(voice.channel)}`)
    if (voice.program !== undefined) {
      if (Math.trunc(voice.channel ?? 0) === DRUM_CHANNEL) {
        throw new Ava8Error(
          `voice ${id} is on channel ${DRUM_CHANNEL} AND carries program ${voice.program}: on ` +
            `channel ${DRUM_CHANNEL} the PITCH chooses the percussion, not the program. Drop ` +
            '"program".',
        )
      }
      lines.push(`%%MIDI program ${Math.trunc(voice.program)}`)
    }
    if (voice.volume !== undefined) lines.push(`%%MIDI control 7 ${Math.trunc(voice.volume)}`)
  })

  lines.push('%')
  return lines.join('\n')
}
