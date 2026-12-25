/**
 * `@miadi/orpheus-atelier` — the atelier's law, as data.
 *
 * Everything else in the orpheus family WRITES. This package decides, and refuses.
 * It carries the constants that five separate files used to quote at each
 * other, the verdicts those constants produce, and the one rule the whole
 * method turns on:
 *
 *   A REGISTER IS LEFT EMPTY ON PURPOSE — the band a person sings in.
 *
 * ## No default bands, and that is the point
 *
 * A void band is a measurement of somebody's voice. The atelier that produced
 * this package measured one at MIDI 45-53; publishing that number as an
 * exported default would put a fact about a living person's body on a public
 * registry, where it cannot be unpublished after seventy-two hours.
 *
 * So `RegisterPlan` takes its bands as a required argument. The SHAPE is
 * public; the numbers stay wherever they were measured. This costs one
 * argument at every call site and nothing else.
 *
 * ## The thresholds belong to a person
 *
 * `STRIDENCE` is one musician's calibration on his own material, reached by
 * ear over months. It is exported so tools agree with each other, never so a
 * tool can move it. When nothing passes, say the number; do not lower the bar.
 */

// --------------------------------------------------------------------------
// spectral verdicts
// --------------------------------------------------------------------------

/**
 * Share of a whole piece's spectral energy between 2 and 5 kHz, above which a
 * timbre was rejected and at or below which it was accepted. Jerry's ear, his
 * material, cited as his.
 *
 * A multi-voice piece rarely reaches `accept`. That is a property of the
 * threshold's origin — it was calibrated on simpler textures — not a failure
 * of the piece.
 */
export const STRIDENCE = {
  /** above this, rejected outright */
  reject: 0.1312,
  /** at or below this, accepted */
  accept: 0.0598,
  /** at or below this, soft */
  soft: 0.03,
  /** the band the share is taken over, in Hz */
  bandHz: [2000, 5000] as const,
} as const

export type StridenceVerdict = "rejected" | "under the bar" | "accepted" | "soft"

/** Name the band a measured share falls in. Does not decide; only names. */
export function stridenceVerdict(share: number): StridenceVerdict {
  if (!Number.isFinite(share)) throw new TypeError("stridence share must be finite")
  if (share > STRIDENCE.reject) return "rejected"
  if (share <= STRIDENCE.soft) return "soft"
  if (share <= STRIDENCE.accept) return "accepted"
  return "under the bar"
}

// --------------------------------------------------------------------------
// the register plan
// --------------------------------------------------------------------------

/** An inclusive MIDI range. */
export interface Band {
  readonly lo: number
  readonly hi: number
}

export interface BandSpec extends Band {
  /** `true` for the band that must stay empty — the one a person sings in. */
  readonly void?: boolean
}

export class BandsOverlap extends Error {}
export class BandNotEmpty extends Error {
  constructor(
    message: string,
    readonly band: string,
    readonly intruders: readonly number[],
  ) {
    super(message)
  }
}
export class WindowTooNarrow extends Error {}

/**
 * Percussion lives on the channel everyone calls 10, and its "pitches" are
 * instruments, not notes. An open hi-hat is note 46, which sits inside a void
 * band of 45-53 and would raise a false alarm on a perfectly correct drum kit.
 *
 * **The value is 9, not 10.** Every manual, and `%%MIDI channel 10` in ABC,
 * counts channels from one; the four bits in the file count from zero. So a
 * MIDI reader hands you 9 for the drums, and a constant of 10 silently fails
 * to exclude a single drum hit — while excluding channel 11 instead. That
 * exact mismatch existed here between this package and the reader that feeds
 * it, and it was found by porting the reader, not by any test passing.
 *
 * `DRUM_CHANNEL_SPOKEN` is the number to *write* in ABC and to print for a
 * human. `DRUM_CHANNEL` is the number to *compare against a parsed note*.
 */
export const DRUM_CHANNEL = 9

/** What ABC writes and what a manual says: `%%MIDI channel 10`. */
export const DRUM_CHANNEL_SPOKEN = 10

/**
 * A note as this package needs to see it.
 *
 * Channel is the **wire value, counted from zero**, which is what every MIDI
 * parser produces. An absent channel means melodic, so an unlabelled note is
 * never quietly forgiven as percussion.
 */
export interface PlacedNote {
  readonly pitch: number
  readonly channel?: number
}

/**
 * Named, non-overlapping MIDI bands, one of which is empty on purpose.
 *
 * Bands are REQUIRED. There is no default set, because a default would be a
 * published measurement of a person's voice — see the module docstring.
 */
export class RegisterPlan {
  readonly bands: ReadonlyMap<string, BandSpec>

  constructor(bands: Readonly<Record<string, BandSpec>>) {
    const entries = Object.entries(bands ?? {})
    if (entries.length === 0) {
      throw new TypeError(
        "RegisterPlan requires at least one band. There is no default set: a " +
          "void band is a measurement of somebody's voice and does not belong " +
          "in a published constant.",
      )
    }
    for (const [name, band] of entries) {
      if (!Number.isInteger(band.lo) || !Number.isInteger(band.hi)) {
        throw new TypeError(`band ${name}: lo and hi must be integers`)
      }
      if (band.lo > band.hi) {
        throw new TypeError(`band ${name}: lo ${band.lo} is above hi ${band.hi}`)
      }
    }
    const sorted = entries.slice().sort((a, b) => a[1].lo - b[1].lo)
    for (let i = 1; i < sorted.length; i += 1) {
      const [prevName, prev] = sorted[i - 1]!
      const [name, band] = sorted[i]!
      if (band.lo <= prev.hi) {
        throw new BandsOverlap(
          `bands ${prevName} (${prev.lo}-${prev.hi}) and ${name} ` +
            `(${band.lo}-${band.hi}) overlap; a plan whose bands overlap cannot ` +
            "prove anything about where a voice is safe",
        )
      }
    }
    this.bands = new Map(entries)
  }

  band(name: string): BandSpec {
    const found = this.bands.get(name)
    if (!found) throw new RangeError(`no band named ${name}`)
    return found
  }

  /** The names of every band declared void. */
  get voidBands(): string[] {
    return [...this.bands].filter(([, b]) => b.void).map(([n]) => n)
  }

  /** Which band a pitch falls in, or `undefined` if it falls between them. */
  contains(pitch: number): string | undefined {
    for (const [name, band] of this.bands) {
      if (pitch >= band.lo && pitch <= band.hi) return name
    }
    return undefined
  }

  /**
   * The highest pitch of `pitchClass` inside a band.
   *
   * Throws when the band is narrower than an octave and that class has no
   * representative in it. Two harmonic stations were silently lost to exactly
   * this before it threw: a window of 59-67 has no A (A3 = 57 below it, A4 = 69
   * above), and a window of 69-79 has no G#. A full octave always works.
   */
  place(pitchClass: number, bandName: string): number {
    const band = this.band(bandName)
    const pc = ((pitchClass % 12) + 12) % 12
    let n = pc + 12 * Math.floor((band.hi - pc) / 12)
    while (n < band.lo) n += 12
    if (n > band.hi) {
      throw new WindowTooNarrow(
        `band ${bandName} (${band.lo}-${band.hi}, ${band.hi - band.lo + 1} ` +
          `semitones) has no representative of pitch class ${pc}. A band used ` +
          "for placement must span a full octave — widen it rather than " +
          "moving the note.",
      )
    }
    return n
  }

  /**
   * Prove a band is empty in a RENDERED score.
   *
   * Read the rendered artefact, never the generator's intent: the whole reason
   * this exists is that a count coming out right is not proof. Channel 10 is
   * excluded — a drum "pitch" is an instrument number.
   */
  assertEmpty(notes: readonly PlacedNote[], bandName: string): void {
    const band = this.band(bandName)
    const intruders = notes
      .filter((n) => (n.channel ?? -1) !== DRUM_CHANNEL)
      .filter((n) => n.pitch >= band.lo && n.pitch <= band.hi)
      .map((n) => n.pitch)
    if (intruders.length > 0) {
      const unique = [...new Set(intruders)].sort((a, b) => a - b)
      throw new BandNotEmpty(
        `band ${bandName} (${band.lo}-${band.hi}) holds ${intruders.length} ` +
          `note(s) at ${unique.join(", ")}. It was declared empty because ` +
          "somebody sings there.",
        bandName,
        unique,
      )
    }
  }

  /** Every void band proven empty at once. Returns the names it checked. */
  assertVoidEmpty(notes: readonly PlacedNote[]): string[] {
    const checked = this.voidBands
    if (checked.length === 0) {
      throw new RangeError(
        "this plan declares no void band, so there is nothing to prove empty",
      )
    }
    for (const name of checked) this.assertEmpty(notes, name)
    return checked
  }
}

// --------------------------------------------------------------------------
// modes
// --------------------------------------------------------------------------

/**
 * Scale formulas as pitch-class offsets from the tonic.
 *
 * Not all of them have seven degrees, and that is deliberate: the two
 * pentatonics have five and `chromatic` has twelve. A test that asserts
 * "seven" over this whole table is asserting a property of the diatonic
 * modes, not of the table — DIATONIC below names the set that claim is
 * about.
 */
export const SCALES: Readonly<Record<string, readonly number[]>> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  minor: [0, 2, 3, 5, 7, 8, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  harmonicminor: [0, 2, 3, 5, 7, 8, 11],
  melodicminor: [0, 2, 3, 5, 7, 9, 11],
  pentatonicmajor: [0, 2, 4, 7, 9],
  pentatonicminor: [0, 3, 5, 7, 10],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
}

/** The seven-degree modes — the subset the "seven notes" claim is about. */
export const DIATONIC: readonly string[] = [
  "major", "ionian", "dorian", "phrygian", "lydian", "mixolydian",
  "minor", "aeolian", "locrian", "harmonicminor", "melodicminor",
]

const TONICS: Readonly<Record<string, number>> = {
  c: 0, "c#": 1, cs: 1, db: 1, cb: 11,
  d: 2, "d#": 3, ds: 3, eb: 3,
  e: 4, "e#": 5, es: 5, fb: 4,
  f: 5, "f#": 6, fs: 6, gb: 6,
  g: 7, "g#": 8, gs: 8, ab: 8,
  a: 9, "a#": 10, as: 10, bb: 10,
  b: 11, "b#": 0, bs: 0,
}

/**
 * `"ddorian"`, `"e phrygian"`, `"Bb-major"` or a bare list `"0,2,4,5,7,9,11"`
 * into a sorted pitch-class set.
 *
 * `s` is accepted for a sharp — `"dsdorian"` is D# dorian — because a mode
 * often arrives as a filename or a shell argument, where `#` starts a comment
 * and has to be quoted. Refusing `s` made a working spelling fail for a reason
 * that had nothing to do with music.
 */
export function parseMode(spec: string): number[] {
  const text = String(spec).trim().toLowerCase()
  if (/^[0-9,\s]+$/.test(text)) {
    const pcs = text.split(/[,\s]+/).filter(Boolean).map((n) => Number(n) % 12)
    if (pcs.length === 0) throw new TypeError(`empty pitch-class list: ${spec}`)
    return [...new Set(pcs)].sort((a, b) => a - b)
  }
  const cleaned = text.replace(/[-_]/g, " ")
  const match = cleaned.match(/^([a-g][#bs]?)\s*([a-z]+)$/)
  if (!match) throw new TypeError(`cannot read mode ${spec}`)
  const tonic = TONICS[match[1]!]
  const formula = SCALES[match[2]!]
  if (tonic === undefined) throw new TypeError(`unknown tonic in ${spec}`)
  if (!formula) {
    throw new TypeError(
      `unknown scale in ${spec}; known: ${Object.keys(SCALES).sort().join(", ")}`,
    )
  }
  const pcs = formula.map((step) => (((tonic + step) % 12) + 12) % 12)
  return [...new Set(pcs)].sort((a, b) => a - b)
}

/** Share of duration inside a pitch-class set, and what fell outside it. */
export function modePurity(
  weights: ReadonlyMap<number, number> | Readonly<Record<number, number>>,
  allowed: readonly number[],
): { purity: number; total: number; outside: Array<{ pc: number; share: number }> } {
  const entries =
    weights instanceof Map
      ? [...weights.entries()]
      : Object.entries(weights).map(([k, v]) => [Number(k), v] as [number, number])
  const total = entries.reduce((sum, [, w]) => sum + w, 0)
  if (total === 0) return { purity: 1, total: 0, outside: [] }
  const set = new Set(allowed.map((pc) => ((pc % 12) + 12) % 12))
  let inside = 0
  const outside: Array<{ pc: number; share: number }> = []
  for (const [pc, w] of entries) {
    const cls = ((pc % 12) + 12) % 12
    if (set.has(cls)) inside += w
    else if (w > 0) outside.push({ pc: cls, share: w / total })
  }
  outside.sort((a, b) => b.share - a.share)
  return { purity: inside / total, total, outside }
}

// --------------------------------------------------------------------------
// the General MIDI drum map, as the atelier writes it
// --------------------------------------------------------------------------

export const GM_DRUMS = {
  kick: 36,
  kickAcoustic: 35,
  snare: 38,
  clap: 39,
  hatClosed: 42,
  hatPedal: 44,
  hatOpen: 46,
  crash: 49,
  ride: 51,
} as const

export type DrumName = keyof typeof GM_DRUMS

/** Four on the floor: eighth-note positions 0, 2, 4, 6 within a 4/4 bar. */
export const FOUR_ON_THE_FLOOR: readonly number[] = [0, 2, 4, 6]
/** The offbeat, where a closed hat sits. */
export const OFFBEAT_EIGHTHS: readonly number[] = [1, 3, 5, 7]

export { provenance, ProvenanceMissing } from "./provenance.js"
export type { Provenance } from "./provenance.js"
export {
  readLedger,
  voicedBasenames,
  openGates,
  entryBasenames,
  FILE_KEYS,
  VOICE_KEYS,
} from "./consent.js"
export type { LedgerEntry, LedgerRead, HeldGate } from "./consent.js"
export {
  parseActedScript,
  refuseUnactedTags,
  voiceConsent,
  CHATTERBOX_TURBO_TAGS,
  ScriptRefused,
  TagRefused,
  ConsentRefused,
} from "./acted.js"
export type { ActedScript, VoiceConsent, VoicedBy } from "./acted.js"
