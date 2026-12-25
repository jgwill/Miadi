/**
 * An acted clip, held to the record written beside it.
 *
 * `Gerico1007/assembly-emotion-render` writes a wav and, next to it, a JSON
 * record of how the wav was made: the script, the text handed to the engine,
 * the text without tags, the tags, whose voice, their consent, the seconds of
 * audio. The record is the engine's claim about its own output. This module
 * reads the wav and the record and reports where they agree.
 *
 * The two rules are the engine's, carried as data by `@miadi/orpheus-atelier`:
 *
 *   I1  a tag is consumed or refused, never spoken and never dropped
 *   I2  no cloned voice without the consent of the person whose voice it is
 *
 * ## What is checked, and what is not
 *
 * Checked from the record: every tag in the script reached the engine, in
 * order; the tagless text carries no bracket; the consent names the person.
 * Checked from the wav: its length is the length the record states, and, when
 * the caller gives a floor, that it is not silence.
 *
 * NOT checked: that the engine acted a tag out and did not say it. Nothing here
 * listens to the words. A record can state `tags: ["sigh"]` over a clip in
 * which a voice says "sigh". Settling that takes a transcript of the clip, and
 * a transcript is another program's reading. Until one is passed in, `tags`
 * means "handed to the engine", and the detail line says so.
 */

import {
  parseActedScript,
  refuseUnactedTags,
  voiceConsent,
  type ActedScript,
} from "@miadi/orpheus-atelier"

import { decodeWav, type Audio } from "./audio.js"

/** The fields of the engine's record this module reads. Others pass through. */
export interface ActedRecord {
  /** The script as it was given, tags in brackets. */
  readonly script?: unknown
  /** The script with tags normalised: what the engine was handed. */
  readonly engine_text?: unknown
  /** The script with tags removed: what a transcript shows. */
  readonly clean_text?: unknown
  /** The tags, normalised, in order. */
  readonly tags?: unknown
  /** The engine that rendered, `turbo` or `multilingual`. */
  readonly engine?: unknown
  /** Whose voice. */
  readonly person?: unknown
  /** That person's consent: `person`, `given`, `scope`. */
  readonly consent?: unknown
  /** Length of the audio in seconds, as the engine counted its samples. */
  readonly audio_seconds?: unknown
  readonly [key: string]: unknown
}

/** What the caller adds to the record's own claims. Both are optional. */
export interface ActedClaim {
  /**
   * The tags the engine acts out. When given, every tag in the record must be
   * one of them. There is no default: see `refuseUnactedTags`.
   */
  readonly allowedTags?: readonly string[]
  /** How far the wav's length may sit from `audio_seconds`. Defaults to 0.02 s. */
  readonly secondsTolerance?: number
  /**
   * The level, in dB relative to full scale, the clip's RMS must reach. When
   * absent, loudness is not checked. No default, because how quiet a take may
   * be is the judgement of whoever asked for it.
   */
  readonly minRmsDb?: number
}

/** One claim, checked. The same shape `verify` uses for a MIDI. */
export interface ActedFinding {
  readonly claim: string
  readonly held: boolean
  readonly claimed: unknown
  readonly found: unknown
  readonly detail: string
}

/** The verdict on one clip and its record. */
export interface ActedVerdict {
  /** True only when every claim checked held. */
  readonly ok: boolean
  readonly findings: readonly ActedFinding[]
  readonly failed: readonly ActedFinding[]
  /** The names of the claims checked, in order. */
  readonly checked: readonly string[]
  /** The decoded clip: mono samples and the rate. */
  readonly read: Audio
  /** Length of the clip in seconds, from its own samples. */
  readonly seconds: number
  /** RMS of the clip in dB relative to full scale. `-Infinity` for silence. */
  readonly rmsDb: number
}

/**
 * The record rounds `audio_seconds` to a hundredth, so two honest readings of
 * one file differ by up to 0.005 s. 0.02 leaves room for that and for nothing
 * that could be heard.
 */
export const DEFAULT_ACTED_SECONDS_TOLERANCE = 0.02

function tagList(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string")) return null
  return value as string[]
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i])
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function shown(tags: readonly string[]): string {
  return tags.length === 0 ? "none" : tags.map((tag) => `[${tag}]`).join(" ")
}

/**
 * Hold a rendered clip to the record written beside it.
 *
 * Four claims are always checked, because the record always makes them:
 * `tags`, `cleanText`, `seconds` and `consent`. `allowedTags` and `audible`
 * are checked when the caller supplies them, and `checked` lists which ran.
 *
 * Throws `UnsupportedWav` for bytes that are not a PCM or IEEE float WAV. A
 * clip that cannot be read has no verdict.
 *
 * @param wav    the rendered file's bytes
 * @param record the JSON the engine wrote beside it, parsed
 * @param claim  what the caller adds: the engine's tag set, a loudness floor
 */
export function verifyActed(
  wav: Uint8Array,
  record: ActedRecord,
  claim: ActedClaim = {},
): ActedVerdict {
  const read = decodeWav(wav, { float: true })
  const seconds = read.rate > 0 ? read.samples.length / read.rate : 0
  let sumSquares = 0
  for (let i = 0; i < read.samples.length; i += 1) {
    sumSquares += read.samples[i]! * read.samples[i]!
  }
  const rms = read.samples.length > 0 ? Math.sqrt(sumSquares / read.samples.length) : 0
  const rmsDb = rms > 0 ? 20 * Math.log10(rms) : -Infinity

  const findings: ActedFinding[] = []
  const recorded = tagList(record.tags)

  // ---- tags: nothing dropped between the script and the engine -------------
  let parsed: ActedScript | null = null
  if (typeof record.script !== "string") {
    findings.push({
      claim: "tags",
      held: false,
      claimed: record.tags,
      found: null,
      detail: "the record carries no script, so nothing shows what was asked of the engine",
    })
  } else {
    try {
      parsed = parseActedScript(record.script)
    } catch (error) {
      findings.push({
        claim: "tags",
        held: false,
        claimed: record.tags,
        found: null,
        detail: `this script is one the engine refuses, and a clip exists for it: ${message(error)}`,
      })
    }
    if (parsed) {
      const held =
        recorded !== null &&
        sameList(parsed.tags, recorded) &&
        record.engine_text === parsed.engineText
      let detail: string
      if (held) {
        detail =
          parsed.tags.length === 0
            ? "the script has no tag and none was handed to the engine"
            : `${shown(parsed.tags)} in the script, the same handed to the engine, in order ` +
              "(handed over, not listened for)"
      } else if (recorded === null) {
        detail = `the script has ${shown(parsed.tags)} and the record lists no tags`
      } else if (!sameList(parsed.tags, recorded)) {
        detail = `the script has ${shown(parsed.tags)} and the record lists ${shown(recorded)}`
      } else {
        detail = "the tags agree, and the text handed to the engine is not the script's"
      }
      findings.push({
        claim: "tags",
        held,
        claimed: { tags: record.tags, engine_text: record.engine_text },
        found: { tags: parsed.tags, engine_text: parsed.engineText },
        detail,
      })
    }
  }

  // ---- cleanText: no tag reaches a transcript as words ---------------------
  {
    const clean = record.clean_text
    const isText = typeof clean === "string"
    const bracket = isText && (clean.includes("[") || clean.includes("]"))
    const agrees = parsed === null || clean === parsed.cleanText
    const held = isText && !bracket && agrees
    findings.push({
      claim: "cleanText",
      held,
      claimed: clean,
      found: parsed ? parsed.cleanText : null,
      detail: !isText
        ? "the record carries no clean_text"
        : bracket
          ? "the tagless text still carries a bracket, which a transcript would print"
          : !agrees
            ? "the tagless text is not the script with its tags removed"
            : "the tagless text carries no bracket",
    })
  }

  // ---- allowedTags: only when the caller names the engine's set ------------
  if (claim.allowedTags !== undefined) {
    const engine = typeof record.engine === "string" && record.engine ? record.engine : "the engine"
    let held = recorded !== null
    let detail = "the record lists no tags to check"
    if (recorded !== null) {
      try {
        refuseUnactedTags({ tags: recorded }, claim.allowedTags, engine)
        detail =
          recorded.length === 0
            ? "no tag to check against the engine's set"
            : `every tag is one ${engine} acts out`
      } catch (error) {
        held = false
        detail = message(error)
      }
    }
    findings.push({
      claim: "allowedTags",
      held,
      claimed: claim.allowedTags,
      found: recorded,
      detail,
    })
  }

  // ---- seconds: the wav is as long as the record says ----------------------
  {
    const tolerance = claim.secondsTolerance ?? DEFAULT_ACTED_SECONDS_TOLERANCE
    const stated = record.audio_seconds
    const isNumber = typeof stated === "number" && Number.isFinite(stated)
    const held = isNumber && Math.abs(seconds - stated) <= tolerance
    findings.push({
      claim: "seconds",
      held,
      claimed: stated,
      found: Number(seconds.toFixed(3)),
      detail: !isNumber
        ? `the record states no audio_seconds, and the clip is ${seconds.toFixed(2)} s`
        : held
          ? `${seconds.toFixed(2)} s of audio, as the record states`
          : `the record states ${stated} s and the clip is ${seconds.toFixed(2)} s ` +
            `(tolerance ${tolerance} s): this is not the file the record describes`,
    })
  }

  // ---- consent: the voice is used under its person's word (I2) -------------
  {
    let held = true
    let detail: string
    let found: unknown = null
    try {
      const consent = voiceConsent(record)
      found = consent
      detail = `${consent.person} consented on ${consent.given}, for: ${consent.scope}`
    } catch (error) {
      held = false
      detail = message(error)
    }
    findings.push({ claim: "consent", held, claimed: record.consent ?? null, found, detail })
  }

  // ---- audible: only when the caller gives a floor -------------------------
  if (claim.minRmsDb !== undefined) {
    const held = rmsDb >= claim.minRmsDb
    const level = Number.isFinite(rmsDb) ? `${rmsDb.toFixed(1)} dBFS` : "digital silence"
    findings.push({
      claim: "audible",
      held,
      claimed: claim.minRmsDb,
      found: Number.isFinite(rmsDb) ? Number(rmsDb.toFixed(2)) : null,
      detail: held
        ? `RMS ${level}, at or above the floor of ${claim.minRmsDb} dBFS`
        : `RMS ${level}, under the floor of ${claim.minRmsDb} dBFS`,
    })
  }

  const failed = findings.filter((finding) => !finding.held)
  return {
    ok: failed.length === 0,
    findings,
    failed,
    checked: findings.map((finding) => finding.claim),
    read,
    seconds,
    rmsDb,
  }
}

/** One line per finding, for a terminal. The same layout as `formatVerdict`. */
export function formatActedVerdict(verdict: ActedVerdict): string {
  const lines = verdict.findings.map(
    (f) => `${f.held ? "  ok  " : " FAIL "} ${f.claim}  ${f.detail}`,
  )
  const failed = verdict.failed.length
  lines.push(
    failed === 0
      ? `all ${verdict.findings.length} claim(s) held`
      : `${failed} of ${verdict.findings.length} claim(s) failed`,
  )
  return lines.join("\n")
}
