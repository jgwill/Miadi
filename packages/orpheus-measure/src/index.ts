/**
 * `@miadi/orpheus-measure` — read a rendered artefact and hold it to a claim.
 *
 * Everything else in the family writes. This reads back, and the difference is
 * the whole point: a generator's header states an intention, and at least three
 * tools sit between that intention and the bytes on disk. Each of them has
 * silently changed something at least once.
 *
 * The measurement surfaces stay behind namespaces, because they are
 * different subjects and their vocabularies collide on purpose — `read`
 * means one thing for a MIDI file and another for a movement capture, and
 * flattening them into one namespace would force one of them to be renamed to
 * something less honest.
 *
 * ```js
 * import { midi, verify } from "@miadi/orpheus-measure"
 *
 * const m = midi.read(bytes)
 * const verdict = verify(bytes, { voidBand: {lo: 45, hi: 53}, mode: "ddorian" })
 * if (!verdict.ok) for (const f of verdict.failed) console.error(f.detail)
 * ```
 */

export * as midi from "./midi.js"
export * as movement from "./movement.js"
export * as fft from "./fft.js"
export * as audio from "./audio.js"
export * as voice from "./voice.js"
export * as recording from "./recording.js"
export * as acted from "./acted.js"
export { verifyActed, formatActedVerdict, DEFAULT_ACTED_SECONDS_TOLERANCE } from "./acted.js"
export type { ActedRecord, ActedClaim, ActedFinding, ActedVerdict } from "./acted.js"

import * as midiNS from "./midi.js"
import type { Note } from "./midi.js"

// --------------------------------------------------------------------------
// claimed versus found
// --------------------------------------------------------------------------

/**
 * What a piece says about itself.
 *
 * Every field is optional and every field present becomes one finding. A claim
 * nobody made is not a claim that passed — `verify` reports which claims it
 * actually checked, so an empty claim object cannot read as a clean bill.
 */
export interface Claim {
  /** A register band that must contain no melodic note. Channel 9 is excluded. */
  readonly voidBand?: { readonly lo: number; readonly hi: number; readonly name?: string }
  /** A mode spelling `@miadi/orpheus-atelier` can parse, e.g. `"ddorian"`. */
  readonly mode?: string
  /** Minimum share of duration inside that mode. Defaults to 1 — exactly pure. */
  readonly minPurity?: number
  /** Tempo values in beats per minute, in order, as the piece claims to change them. */
  readonly tempos?: readonly number[]
  /** Tolerance in bpm when matching tempos. Defaults to 0.5. */
  readonly tempoTolerance?: number
  /** The eighth-note positions the kick claims to land on, e.g. `[0, 2, 4, 6]`. */
  readonly kickPositions?: readonly number[]
  /** Total length in seconds, and how far off is allowed. */
  readonly seconds?: { readonly value: number; readonly tolerance: number }
  /** Another rendering this one claims to be the same material as. */
  readonly source?: Uint8Array
  /** How `source` must match: note-for-note, or the same multiset in any order. */
  readonly sourceMatch?: "notes" | "multiset"
  /** A piece this one continues: each of its notes must still be there, by moment and pitch. */
  readonly keeps?: Uint8Array
  /** How far a kept note may have moved, in quarter notes. Defaults to 0.05. */
  readonly keepsTolerance?: number
  /** The number of notes the piece claims to have. */
  readonly noteCount?: number
}

/** One claim, checked. */
export interface Finding {
  /** Which claim this is — `"voidBand"`, `"mode"`, `"tempos"`, … */
  readonly claim: string
  /** Did the artefact hold it. */
  readonly held: boolean
  /** What was claimed, as the caller stated it. */
  readonly claimed: unknown
  /** What the file actually contains. */
  readonly found: unknown
  /** A sentence a person can act on. */
  readonly detail: string
}

/** The verdict on a whole artefact. */
export interface Verdict {
  /** True only when every claim checked held. */
  readonly ok: boolean
  /** Every claim, in the order they were checked. */
  readonly findings: readonly Finding[]
  /** Just the ones that failed. */
  readonly failed: readonly Finding[]
  /** The names of the claims actually checked — an empty list is not a pass. */
  readonly checked: readonly string[]
  /** The parsed file, so a caller can ask further questions without re-reading. */
  readonly read: midiNS.MidiRead
}

/**
 * The wire value, counted from zero. ABC writes `%%MIDI channel 10` and every
 * manual says ten; the four bits in the file say nine. A constant of 10 here
 * would exclude channel 11 and let every drum hit through as an intruder in a
 * void band — an open hi-hat is note 46, which sits inside 45-53.
 */
const DRUM_CHANNEL = 9

/**
 * A pitch with its name, or the fact that there is no pitch there.
 *
 * `firstDivergence` carries `null` on the side that ran out of notes, and
 * printing `null (undefined)` at the exact moment a person is trying to find
 * out what changed is worse than saying nothing.
 */
const named = (pitch: number | null): string =>
  pitch === null ? "no note (the file ended)" : `${pitch} (${midiNS.pitchName(pitch)})`

/** How many missing notes a sentence names. `found.missing` always holds all of them. */
const NAMED_MISSING = 10

function keepsDetail({ source, missing, added }: midiNS.KeptNotes): string {
  if (source === 0) return "the source has no note, so nothing was compared"
  const fresh = added === 0 ? "none is new" : added === 1 ? "1 is new" : `${added} are new`
  if (missing.length === 0) {
    return `${source === 1 ? "the 1 note of the source is" : `all ${source} notes of the source are`} still there, and ${fresh}`
  }
  const named = missing.slice(0, NAMED_MISSING).map((m) => `${m.name} at bar ${m.bar}, beat ${m.beatInBar}`)
  const rest = missing.length - named.length
  return (
    `${missing.length} of the ${source} notes of the source ${missing.length === 1 ? "is" : "are"} missing: ` +
    `${named.join("; ")}${rest > 0 ? `; and ${rest} more` : ""}. ${fresh[0]!.toUpperCase()}${fresh.slice(1)}.`
  )
}

/**
 * Hold a rendered MIDI to what its author says about it.
 *
 * Nothing here trusts a generator's header. Every number comes out of the
 * bytes.
 *
 * @param bytes    the rendered file — not the ABC, not the score, the artefact
 * @param claim    what the piece says about itself
 * @param parseMode a mode parser, normally `parseMode` from `@miadi/orpheus-atelier`.
 *   It is injected rather than imported so that this function stays usable
 *   when a caller has their own vocabulary, and so a missing mode name is the
 *   caller's error rather than a silent pass.
 */
export function verify(
  bytes: Uint8Array,
  claim: Claim,
  parseMode?: (spec: string) => number[],
): Verdict {
  const read = midiNS.read(bytes)
  const findings: Finding[] = []

  const note = (
    name: string,
    held: boolean,
    claimed: unknown,
    found: unknown,
    detail: string,
  ) => findings.push({ claim: name, held, claimed, found, detail })

  // -- the register left empty on purpose ----------------------------------
  if (claim.voidBand) {
    const { lo, hi, name = `${claim.voidBand.lo}-${claim.voidBand.hi}` } = claim.voidBand
    const intruders = [
      ...new Set(
        read.notes
          .filter((n: Note) => n.channel !== DRUM_CHANNEL)
          .filter((n: Note) => n.pitch >= lo && n.pitch <= hi)
          .map((n: Note) => n.pitch),
      ),
    ].sort((a, b) => a - b)
    note(
      "voidBand",
      intruders.length === 0,
      `${lo}-${hi} empty`,
      intruders,
      intruders.length === 0
        ? `band ${name} (${lo}-${hi}) is empty of melodic notes, as claimed`
        : `band ${name} (${lo}-${hi}) claims to be empty and holds ${intruders.length} ` +
          `pitch(es): ${intruders.map((p) => `${p} (${midiNS.pitchName(p)})`).join(", ")}. ` +
          `Channel ${DRUM_CHANNEL} was excluded, so these are not drums.`,
    )
  }

  // -- the mode -------------------------------------------------------------
  if (claim.mode) {
    if (!parseMode) {
      note(
        "mode",
        false,
        claim.mode,
        null,
        `a mode was claimed but no parser was passed; import parseMode from ` +
          `@miadi/orpheus-atelier and hand it in — guessing the vocabulary here ` +
          `would turn an unreadable spelling into a pass`,
      )
    } else {
      const floor = claim.minPurity ?? 1
      const purity = midiNS.modePurity(read.notes, parseMode(claim.mode))
      const outside = purity.outside
        .map((o) => `${midiNS.PC_NAMES[o.pc]} ${(o.share * 100).toFixed(2)} %`)
        .join(" · ")
      note(
        "mode",
        purity.purity >= floor - 1e-12,
        `${claim.mode} at ${(floor * 100).toFixed(2)} % or better`,
        purity.purity,
        purity.purity >= floor - 1e-12
          ? `${(purity.purity * 100).toFixed(2)} % of duration is inside ${claim.mode}`
          : `${claim.mode} claims ${(floor * 100).toFixed(2)} % purity and the file ` +
            `measures ${(purity.purity * 100).toFixed(2)} %. Outside: ${outside || "nothing"}`,
      )
    }
  }

  // -- tempo, read as events, not as a header -------------------------------
  if (claim.tempos) {
    const tol = claim.tempoTolerance ?? 0.5
    const found = read.tempos.map((t) => t.bpm)
    const held =
      found.length === claim.tempos.length &&
      claim.tempos.every((want, i) => Math.abs((found[i] ?? Number.NaN) - want) <= tol)
    note(
      "tempos",
      held,
      claim.tempos,
      found,
      held
        ? `${found.length} tempo event(s), matching the claim within ${tol} bpm`
        : `${claim.tempos.length} tempo event(s) claimed, ${found.length} in the file: ` +
          `${found.map((b) => b.toFixed(2)).join(" → ") || "none"}. ` +
          `A bare Q: line in the body of a multi-voice tune is dropped in silence — ` +
          `write it inline as [Q:1/4=…] and it survives.`,
    )
  }

  // -- the drums, by position and not by count ------------------------------
  if (claim.kickPositions) {
    const dp = midiNS.drumPositions(read.notes, read.division, read.timeSignatures)
    // 36 is the kick. `byPitch` maps pitch -> (eighth slot -> hit count), so the
    // slots a kick actually occupied are that inner map's keys — the count is
    // deliberately not what is compared here, because the right number of hits
    // in the wrong places is exactly the failure this claim exists to catch.
    const found = [...(dp.byPitch.get(36)?.keys() ?? [])].sort((a, b) => a - b)
    const want = [...new Set(claim.kickPositions)].sort((a, b) => a - b)
    const held = found.length === want.length && found.every((p, i) => p === want[i])
    note(
      "kickPositions",
      held,
      want,
      found,
      held
        ? `the kick lands on ${found.join(", ")} and nowhere else`
        : `the kick claims ${want.join(", ")} and lands on ${found.join(", ") || "nothing"}. ` +
          `The right number of hits in the wrong places is the failure a count cannot see.`,
    )
  }

  // -- length ----------------------------------------------------------------
  if (claim.seconds) {
    const last = read.notes.reduce((m: number, n: Note) => Math.max(m, n.endTick), 0)
    const found = midiNS.tickToSeconds(last, read.division, read.tempos)
    const held = Math.abs(found - claim.seconds.value) <= claim.seconds.tolerance
    note(
      "seconds",
      held,
      claim.seconds.value,
      found,
      held
        ? `${found.toFixed(2)} s, within ${claim.seconds.tolerance} s of the claim`
        : `${claim.seconds.value} s claimed, ${found.toFixed(2)} s measured`,
    )
  }

  // -- the same material as another rendering -------------------------------
  if (claim.source) {
    const how = claim.sourceMatch ?? "notes"
    const same = midiNS.samePitches(claim.source, bytes)
    const held = how === "notes" ? same.noteForNote : same.multiset
    note(
      "source",
      held,
      how === "notes" ? "note for note" : "the same notes in any order",
      { noteForNote: same.noteForNote, multiset: same.multiset, countA: same.countA, countB: same.countB },
      held
        ? how === "notes"
          ? `${same.countB} notes, identical to the source in order and pitch`
          : `the same ${same.countB} pitches as the source, reordered`
        : same.firstDivergence
          ? `first divergence at note ${same.firstDivergence.index}: ` +
            `source ${named(same.firstDivergence.a)}, this file ${named(same.firstDivergence.b)}`
          : `${same.countA} notes in the source, ${same.countB} here`,
    )
  }

  // -- the old notes of a piece someone continued ----------------------------
  if (claim.keeps) {
    const claimed = "every note of the source, by moment and pitch"
    try {
      const kept = midiNS.keepsNotes(claim.keeps, read, claim.keepsTolerance)
      note("keeps", kept.source > 0 && kept.missing.length === 0, claimed, kept, keepsDetail(kept))
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
      note("keeps", false, claimed, null, error.message)
    }
  }

  // -- how many notes there are ---------------------------------------------
  if (claim.noteCount !== undefined) {
    note(
      "noteCount",
      read.notes.length === claim.noteCount,
      claim.noteCount,
      read.notes.length,
      read.notes.length === claim.noteCount
        ? `${read.notes.length} notes, as claimed`
        : `${claim.noteCount} notes claimed, ${read.notes.length} found`,
    )
  }

  // -- a note that never ends is a defect nobody claimed --------------------
  if (read.unclosed > 0) {
    note(
      "unclosed",
      false,
      "every note ends",
      read.unclosed,
      `${read.unclosed} note-on(s) never received a note-off. Nothing claimed this; ` +
        `it is reported because a hanging note plays until the file does.`,
    )
  }

  const failed = findings.filter((f) => !f.held)
  return {
    ok: failed.length === 0,
    findings,
    failed,
    checked: findings.map((f) => f.claim),
    read,
  }
}

/**
 * One line per finding, for a terminal.
 *
 * A verdict with nothing checked prints as such rather than as a pass — the
 * shape of the output has to make "I verified nothing" look different from
 * "I verified everything and it held".
 */
export function formatVerdict(verdict: Verdict): string {
  if (verdict.findings.length === 0) {
    return "nothing was claimed, so nothing was checked — this is not a pass"
  }
  const lines = verdict.findings.map((f) => `${f.held ? "  ok  " : " FAIL "} ${f.claim}  ${f.detail}`)
  const failed = verdict.failed.length
  lines.push(
    failed === 0
      ? `all ${verdict.findings.length} claim(s) held`
      : `${failed} of ${verdict.findings.length} claim(s) failed`,
  )
  return lines.join("\n")
}
