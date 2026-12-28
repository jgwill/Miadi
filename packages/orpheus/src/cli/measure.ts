/**
 * `orpheus measure` and `orpheus verify` — the reading verbs.
 *
 * Every other verb in this CLI writes: it turns an intention into a file. These
 * two go the other way. `measure` reads a rendered artefact and prints what is
 * in it; `verify` holds the same artefact to claims and **exits non-zero when
 * one fails**, which is the only reason it exists. A verifier that always exits
 * 0 is a decoration a build script will happily run forever.
 *
 * ## Two rules that are not negotiable here
 *
 * **The register band is never a default.** `--empty` has no fallback value.
 * A void band is a measurement of a living person's voice; a default one baked
 * into a CLI would put that measurement on a public registry, where it cannot
 * be unpublished after seventy-two hours. `@miadi/orpheus-atelier` makes the same
 * refusal one layer down by taking its bands as a required argument, and this
 * is that refusal reaching a command line. When no band is given, `verify`
 * checks no band **and says so on stderr** — silence would read as a pass.
 *
 * **Nothing checked is not everything passed.** `verify` with no claim flags
 * prints the fact that nothing was claimed and exits 2. `Verdict.ok` from
 * `@miadi/orpheus-measure` is `true` for an empty claim — correctly, since no
 * finding failed — so this file never reports `ok` without also requiring that
 * at least one claim was checked.
 *
 * ## Dispatch is on content, never on the extension
 *
 * A `.mid` that is really a WAV, or a `.jsonl` that is really Standard MIDI, is
 * an ordinary accident of a render pipeline with three tools in it. The header
 * is the truth: `MThd` for SMF, `RIFF`/`WAVE` for a wave file, one JSON object
 * per line for a movement capture. When the name and the content disagree,
 * `measure` reads the content and mentions the disagreement.
 */

import { readFile } from 'node:fs/promises'
import { basename, extname, resolve } from 'node:path'

import { parseMode, stridenceVerdict, STRIDENCE } from '@miadi/orpheus-atelier'
import {
  audio as audioNS,
  formatVerdict,
  midi as midiNS,
  movement as movementNS,
  verify,
  type Claim,
  type Verdict,
} from '@miadi/orpheus-measure'

import { CliUsageError, flagPresent, flagValue, numberFlag, type ParsedArgs } from './args.js'
import { CliError } from './error.js'
import { err, out, readStdinBytes } from './io.js'

/** What `measure` accepts beyond the global flags. */
export const MEASURE_FLAGS = ['json'] as const

/** What `verify` accepts beyond the global flags. Every one of them is a claim. */
export const VERIFY_FLAGS = [
  'json',
  'empty',
  'mode',
  'min-purity',
  'tempo',
  'tempo-tolerance',
  'kick',
  'seconds',
  'tolerance',
  'source',
  'multiset',
  'keeps',
  'notes',
] as const

/**
 * `--tolerance` when `--seconds` is given without one, in seconds.
 *
 * A length claim with no tolerance is a claim on a float, which never holds:
 * `abc2midi` rounds the last note-off to a tick, and a tick is not a second.
 * So there is a default here, and — unlike a register band — it is a property
 * of tick arithmetic rather than of anybody's body. It is exported so `--help`
 * prints the real number instead of a second copy of it.
 */
export const DEFAULT_SECONDS_TOLERANCE = 0.5

// --------------------------------------------------------------------------
// what kind of file this is, decided by looking at it
// --------------------------------------------------------------------------

export type ArtefactKind = 'midi' | 'wav' | 'movement'

const MTHD = [0x4d, 0x54, 0x68, 0x64] as const
const RIFF = [0x52, 0x49, 0x46, 0x46] as const
const WAVE = [0x57, 0x41, 0x56, 0x45] as const

function magic(bytes: Uint8Array, at: number, want: readonly number[]): boolean {
  return bytes.length >= at + want.length && want.every((b, i) => bytes[at + i] === b)
}

/**
 * Which of the three readable artefacts this is, or `null`.
 *
 * Only the first line of a candidate JSONL is examined: a movement capture runs
 * to tens of thousands of lines, and a decision that has to read all of them
 * before saying what the file is would be slower than the measurement.
 */
export function sniff(bytes: Uint8Array): ArtefactKind | null {
  if (magic(bytes, 0, MTHD)) return 'midi'
  if (magic(bytes, 0, RIFF) && magic(bytes, 8, WAVE)) return 'wav'

  const head = Buffer.from(bytes.subarray(0, Math.min(bytes.length, 64 * 1024))).toString('utf8')
  for (const raw of head.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    try {
      const parsed: unknown = JSON.parse(line)
      if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null
      return 't' in parsed && 'values' in parsed ? 'movement' : null
    } catch {
      return null
    }
  }
  return null
}

/** What the file name claims to be, for the one line that reports a disagreement. */
function kindFromExtension(label: string): ArtefactKind | null {
  switch (extname(label).toLowerCase()) {
    case '.mid':
    case '.midi':
    case '.smf':
      return 'midi'
    case '.wav':
    case '.wave':
      return 'wav'
    case '.jsonl':
    case '.ndjson':
      return 'movement'
    default:
      return null
  }
}

const KIND_NAMES: Record<ArtefactKind, string> = {
  midi: 'a Standard MIDI file',
  wav: 'a WAV file',
  movement: 'a JSONL movement capture',
}

/** `-` is stdin, as it is for every other verb; anything else is a path. */
async function readArtefact(args: ParsedArgs, verb: string): Promise<{ bytes: Uint8Array; label: string }> {
  const target = args.positionals[0]
  if (target === undefined) {
    throw new CliUsageError(`${verb} needs a file argument (or "-" for stdin)`)
  }
  if (target === '-') return { bytes: await readStdinBytes(), label: 'stdin' }

  try {
    return { bytes: await readFile(resolve(target)), label: target }
  } catch (error) {
    throw new CliError(`Cannot read ${target}: ${(error as Error).message}`)
  }
}

/**
 * Decide the kind, and say it out loud when the name disagreed.
 *
 * The notice is on stderr in every case, including under `--json`, so that a
 * file whose extension lies is reported to the person without ever appearing
 * in the document a pipeline parses.
 */
function classify(bytes: Uint8Array, label: string, quiet: boolean): ArtefactKind {
  const kind = sniff(bytes)
  if (kind === null) {
    const head = [...bytes.subarray(0, 8)]
      .map((b) => (b >= 0x20 && b < 0x7f ? String.fromCharCode(b) : '.'))
      .join('')
    throw new CliError(
      `${label} is not a readable artefact: it begins ${JSON.stringify(head)}. ` +
        'Expected MThd (Standard MIDI), RIFF/WAVE (a wave file), or one JSON object per line ' +
        'carrying "t" and "values" (a movement capture).',
    )
  }

  const claimed = kindFromExtension(label)
  if (!quiet && claimed !== null && claimed !== kind) {
    err(
      `orpheus: ${basename(label)} is named as ${KIND_NAMES[claimed]} and is ${KIND_NAMES[kind]}. ` +
        'Read as what it contains — the header is the truth, the extension is a habit.\n',
    )
  }
  return kind
}

// --------------------------------------------------------------------------
// orpheus measure
// --------------------------------------------------------------------------

const pct = (x: number): string => `${(x * 100).toFixed(2)} %`
const row = (name: string, body: string): string => `${name.padEnd(11)} ${body}`

/** Read a MIDI file whole, or say which file could not be: a check of two files has two names. */
function readMidi(bytes: Uint8Array, label: string): midiNS.MidiRead {
  try {
    return midiNS.read(bytes, label)
  } catch (error) {
    throw new CliError((error as Error).message)
  }
}

function measureMidi(bytes: Uint8Array, label: string): { text: string; json: unknown } {
  const read = readMidi(bytes, label)
  const regs = midiNS.registers(read.notes)
  const pcs = midiNS.pitchClasses(read.notes)
  const lastTick = read.notes.reduce((m, n) => Math.max(m, n.endTick), 0)
  const seconds = midiNS.tickToSeconds(lastTick, read.division, read.tempos)

  const lines = [
    row('midi', `format ${read.format}, ${read.nTracks} track(s), division ${read.division}`),
    row('notes', `${read.notes.length}, ${read.unclosed} unclosed`),
    row(
      'tempo',
      read.tempos.length === 0
        ? 'no tempo event — 120 bpm is assumed by every player'
        : read.tempos.map((t) => `${t.bpm.toFixed(2)} bpm @ tick ${t.tick}`).join('  →  '),
    ),
    row(
      'meter',
      read.timeSignatures.length === 0
        ? 'none declared — 4/4 is assumed'
        : read.timeSignatures.map((t) => `${t.numerator}/${t.denominator} @ tick ${t.tick}`).join('  →  '),
    ),
    row('length', `${seconds.toFixed(2)} s`),
  ]

  if (regs.tracks.size > 0) {
    lines.push('tracks')
    for (const [index, t] of regs.tracks) {
      const name = read.trackNames.get(index)
      lines.push(
        `  ${String(index).padStart(2)}  ${(name ? `"${name}"` : '—').padEnd(20)} ` +
          `ch ${t.channels.join('/')}  ${String(t.count).padStart(4)} note(s)  ` +
          `${midiNS.pitchName(t.min)} ${t.min} – ${midiNS.pitchName(t.max)} ${t.max}  span ${t.span}`,
      )
    }
  }

  const crossing = regs.overlaps.filter((o) => o.semitones > 0)
  lines.push(
    'overlaps',
    ...(crossing.length === 0
      ? ['  no two tracks share a pitch region']
      : crossing.map(
          (o) =>
            `  track ${o.a} × track ${o.b}  ${midiNS.pitchName(o.low)} ${o.low} – ` +
            `${midiNS.pitchName(o.high)} ${o.high}  ${o.semitones} semitone(s), ` +
            `${o.sharedPitches.length} shared pitch(es)`,
        )),
  )

  if (pcs.totalTicks > 0) {
    const sounding = pcs.ranked.filter((pc) => pcs.byPc[pc]!.ticks > 0)
    lines.push(
      'classes',
      `  ${sounding.map((pc) => `${midiNS.PC_NAMES[pc]} ${pct(pcs.byPc[pc]!.share)}`).join('   ')}`,
      '  (weighted by sounding duration, not by note count; the drum channel is excluded)',
    )
  }

  // `drumPositions` refuses SMPTE division rather than inventing a bar number,
  // and a file that carries none is a perfectly good file — so this is a
  // reported absence, not a failure of the whole measurement.
  let drums: unknown = null
  try {
    const dp = midiNS.drumPositions(read.notes, read.division, read.timeSignatures)
    if (dp.count > 0) {
      lines.push('drums')
      const byPitch: Record<number, number[]> = {}
      for (const [pitch, slots] of [...dp.byPitch].sort((a, b) => a[0] - b[0])) {
        const eighths = [...slots.keys()].sort((a, b) => a - b)
        byPitch[pitch] = eighths
        lines.push(
          `  ${pitch}  ${(dp.names.get(pitch) ?? '?').padEnd(12)} eighth-note slot(s) ${eighths.join(', ')}`,
        )
      }
      drums = { count: dp.count, byPitch }
    }
  } catch (error) {
    lines.push('drums', `  not placed on a bar grid: ${(error as Error).message}`)
  }

  return {
    text: lines.join('\n'),
    json: {
      file: label,
      kind: 'midi',
      format: read.format,
      tracks: read.nTracks,
      division: read.division,
      notes: read.notes.length,
      unclosed: read.unclosed,
      seconds,
      tempos: read.tempos.map((t) => ({ tick: t.tick, bpm: t.bpm })),
      timeSignatures: read.timeSignatures.map((t) => ({
        tick: t.tick,
        numerator: t.numerator,
        denominator: t.denominator,
      })),
      trackNames: Object.fromEntries(read.trackNames),
      registers: Object.fromEntries(
        [...regs.tracks].map(([i, t]) => [
          i,
          { min: t.min, max: t.max, span: t.span, count: t.count, channels: t.channels },
        ]),
      ),
      overlaps: crossing.map((o) => ({
        a: o.a,
        b: o.b,
        low: o.low,
        high: o.high,
        semitones: o.semitones,
        sharedPitches: o.sharedPitches,
      })),
      pitchClasses: pcs.byPc.map((w, pc) => ({ pc, name: midiNS.PC_NAMES[pc], share: w.share, ticks: w.ticks })),
      drums,
    },
  }
}

function measureWav(bytes: Uint8Array, label: string): { text: string; json: unknown } {
  const decoded = audioNS.decodeWav(bytes)
  const seconds = decoded.samples.length / decoded.rate
  const share = audioNS.stridence(decoded)
  const verdictName = stridenceVerdict(share)

  return {
    text: [
      row(
        'wav',
        `${decoded.rate} Hz, ${decoded.channels} channel(s) mixed to mono, ` +
          `${decoded.samples.length} sample(s), ${seconds.toFixed(2)} s`,
      ),
      ...(decoded.announcedSeconds === undefined
        ? []
        : [row('cut', `the file ends before its own length: ${seconds.toFixed(2)} s of ${decoded.announcedSeconds.toFixed(2)} s are here`)]),
      row(
        'stridence',
        `${pct(share)} of spectral magnitude in ` +
          `${STRIDENCE.bandHz[0]}-${STRIDENCE.bandHz[1]} Hz — ${verdictName}`,
      ),
      '            (the thresholds are one musician\'s calibration on his own material.',
      '             When nothing passes, say the number; do not move the bar.)',
    ].join('\n'),
    json: {
      file: label,
      kind: 'wav',
      rate: decoded.rate,
      channels: decoded.channels,
      samples: decoded.samples.length,
      seconds,
      ...(decoded.announcedSeconds === undefined ? {} : { cut: { announcedSeconds: decoded.announcedSeconds } }),
      stridence: { share, verdict: verdictName, bandHz: [...STRIDENCE.bandHz] },
    },
  }
}

function measureMovement(bytes: Uint8Array, label: string): { text: string; json: unknown } {
  const parsed = movementNS.parse(Buffer.from(bytes).toString('utf8'))
  const rates = movementNS.rates(parsed.packets)
  const onsets = movementNS.onsets(parsed.packets)
  const heading = movementNS.unwrapHeading(parsed.packets)
  const still = movementNS.stillness(parsed.packets)

  const lines = [
    row('movement', `${parsed.packets.length} packet(s) from ${parsed.lines} line(s)`),
    row(
      'malformed',
      `${parsed.malformed} unusable line(s), ` +
        `${parsed.wrongLength.length} packet(s) not ${movementNS.EXPECTED_CHANNELS} channels wide`,
    ),
    // First, always. A held value is the capture's UDP mitigation, not a
    // sample of a body, and every number below is read through it.
    row('held', `${pct(rates.heldRatio)} of raw packets repeated the previous value`),
    row(
      'rates',
      `${rates.packetHz.toFixed(2)} packet Hz, ${rates.newValueHz.toFixed(2)} new-value Hz` +
        (rates.resolutionMs === null ? '' : `, resolution ${rates.resolutionMs.toFixed(1)} ms`) +
        `, over ${rates.duration.toFixed(2)} s`,
    ),
    row(
      'onsets',
      `${onsets.n} attack(s)` +
        (onsets.medianGap === null ? '' : `, median gap ${onsets.medianGap.toFixed(3)} s`) +
        `, deduped first: ${onsets.deduped ? 'yes' : 'NO — doubt every number'}`,
    ),
    row(
      'heading',
      heading.wraps === 0
        ? '0 wraps removed — either north was never crossed or this channel is not a heading'
        : `${heading.wraps} wrap(s) removed, turn ${heading.turn.toFixed(3)} over the take`,
    ),
    row(
      'stillness',
      `${still.spans.length} span(s), ${pct(still.stillShare)} of the take still, ` +
        `${still.nSections} section(s) at threshold ${still.threshold}`,
    ),
  ]

  return {
    text: lines.join('\n'),
    json: {
      file: label,
      kind: 'movement',
      packets: parsed.packets.length,
      lines: parsed.lines,
      malformed: parsed.malformed,
      malformedLines: parsed.malformedLines,
      wrongLength: parsed.wrongLength,
      rates: {
        heldRatio: rates.heldRatio,
        packets: rates.packets,
        newValues: rates.newValues,
        duration: rates.duration,
        packetHz: rates.packetHz,
        newValueHz: rates.newValueHz,
        resolutionMs: rates.resolutionMs,
      },
      onsets: { n: onsets.n, medianGap: onsets.medianGap, threshold: onsets.threshold, deduped: onsets.deduped },
      heading: { wraps: heading.wraps, turn: heading.turn, turnDegrees: heading.turnDegrees },
      stillness: {
        threshold: still.threshold,
        spans: still.spans.length,
        stillShare: still.stillShare,
        sections: still.nSections,
        cuts: still.cuts,
      },
    },
  }
}

/**
 * `orpheus measure <file>` — read a rendered artefact and print what is in it.
 *
 * It states, it does not judge. The one exception is stridence, which is
 * reported next to the verdict band it falls in, because a bare share means
 * nothing without the calibration it is read against — and that calibration is
 * quoted, never applied to reject anything here.
 */
export async function verbMeasure(args: ParsedArgs): Promise<number> {
  const json = flagPresent(args, 'json')
  const { bytes, label } = await readArtefact(args, 'measure')
  const kind = classify(bytes, label, false)

  const measured =
    kind === 'midi'
      ? measureMidi(bytes, label)
      : kind === 'wav'
        ? measureWav(bytes, label)
        : measureMovement(bytes, label)

  out(json ? `${JSON.stringify(measured.json, null, 2)}\n` : `${measured.text}\n`)
  return 0
}

// --------------------------------------------------------------------------
// orpheus verify
// --------------------------------------------------------------------------

/** `LO-HI`, and nothing else. There is no default and there is no guessing. */
function bandFlag(raw: string): { lo: number; hi: number } {
  const match = /^(\d{1,3})\s*-\s*(\d{1,3})$/.exec(raw.trim())
  if (!match) {
    throw new CliUsageError(
      `--empty expects an inclusive MIDI band written LO-HI, got ${JSON.stringify(raw)}`,
    )
  }
  const lo = Number(match[1])
  const hi = Number(match[2])
  if (lo > hi) throw new CliUsageError(`--empty ${raw}: the low note must not be above the high one`)
  if (hi > 127) throw new CliUsageError(`--empty ${raw}: MIDI stops at 127`)
  return { lo, hi }
}

/** A comma- or space-separated list of numbers, e.g. `--tempo 96,136`. */
function numberList(raw: string, flag: string): number[] {
  const parts = raw
    .split(/[,\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)
  if (parts.length === 0) throw new CliUsageError(`--${flag} was given no numbers`)
  return parts.map((part) => {
    const value = Number(part)
    if (!Number.isFinite(value)) {
      throw new CliUsageError(`--${flag} expects numbers, got ${JSON.stringify(part)}`)
    }
    return value
  })
}

/** Read the artefact a `--source` or a `--keeps` claim compares against. */
async function readSource(path: string, flag: 'source' | 'keeps'): Promise<Uint8Array> {
  let bytes: Uint8Array
  try {
    bytes = await readFile(resolve(path))
  } catch (error) {
    throw new CliError(`Cannot read --${flag} ${path}: ${(error as Error).message}`)
  }
  if (sniff(bytes) !== 'midi') {
    throw new CliUsageError(`--${flag} ${path} is not a Standard MIDI file; the comparison is of notes`)
  }
  readMidi(bytes, `--${flag} ${path}`)
  return bytes
}

/** Everything the command line claimed, as one `Claim`. */
async function buildClaim(args: ParsedArgs): Promise<Claim> {
  const claim: {
    -readonly [K in keyof Claim]: Claim[K]
  } = {}

  const empty = flagValue(args, 'empty')
  if (empty !== undefined) claim.voidBand = bandFlag(empty)

  const mode = flagValue(args, 'mode')
  if (mode !== undefined) {
    // Parsed here as well as inside `verify`, so an unreadable spelling is a
    // usage error naming the flag rather than a TypeError from two layers down.
    try {
      parseMode(mode)
    } catch (error) {
      throw new CliUsageError(`--mode ${mode}: ${(error as Error).message}`)
    }
    claim.mode = mode
  }

  const minPurity = numberFlag(args, 'min-purity')
  if (minPurity !== undefined) {
    if (mode === undefined) throw new CliUsageError('--min-purity has nothing to be pure of without --mode')
    if (minPurity < 0 || minPurity > 1) {
      throw new CliUsageError(`--min-purity is a share between 0 and 1, got ${minPurity}`)
    }
    claim.minPurity = minPurity
  }

  const tempo = flagValue(args, 'tempo')
  if (tempo !== undefined) claim.tempos = numberList(tempo, 'tempo')

  const tempoTolerance = numberFlag(args, 'tempo-tolerance')
  if (tempoTolerance !== undefined) {
    if (tempo === undefined) throw new CliUsageError('--tempo-tolerance has nothing to loosen without --tempo')
    claim.tempoTolerance = tempoTolerance
  }

  const kick = flagValue(args, 'kick')
  if (kick !== undefined) claim.kickPositions = numberList(kick, 'kick')

  const seconds = numberFlag(args, 'seconds')
  const tolerance = numberFlag(args, 'tolerance')
  if (tolerance !== undefined && seconds === undefined) {
    throw new CliUsageError('--tolerance applies to --seconds, and --seconds was not given')
  }
  if (seconds !== undefined) {
    claim.seconds = { value: seconds, tolerance: tolerance ?? DEFAULT_SECONDS_TOLERANCE }
  }

  const multiset = flagPresent(args, 'multiset')
  const source = flagValue(args, 'source')
  if (multiset && source === undefined) {
    throw new CliUsageError('--multiset says how --source is compared, and --source was not given')
  }
  if (source !== undefined) {
    claim.source = await readSource(source, 'source')
    claim.sourceMatch = multiset ? 'multiset' : 'notes'
  }

  const keeps = flagValue(args, 'keeps')
  if (keeps !== undefined) claim.keeps = await readSource(keeps, 'keeps')

  const notes = numberFlag(args, 'notes')
  if (notes !== undefined) {
    if (!Number.isInteger(notes) || notes < 0) {
      throw new CliUsageError(`--notes expects a whole count 0 or greater, got ${notes}`)
    }
    claim.noteCount = notes
  }

  return claim
}

/**
 * The verdict as one JSON document.
 *
 * `read` is summarised rather than serialised whole: the parsed file carries
 * every note it holds, and a verdict on a four-minute piece would be megabytes
 * of note events wrapped around the eight lines a caller came for. Counts,
 * maps and the tempo and meter events survive, because those are what a claim
 * is ever written against.
 */
function verdictJson(verdict: Verdict, file: string, held: boolean): unknown {
  return {
    file,
    ok: held,
    nothingClaimed: verdict.findings.length === 0,
    registerBandChecked: verdict.checked.includes('voidBand'),
    checked: verdict.checked,
    findings: verdict.findings.map((f) => ({
      claim: f.claim,
      held: f.held,
      claimed: f.claimed,
      found: f.found,
      detail: f.detail,
    })),
    failed: verdict.failed.map((f) => f.claim),
    read: {
      format: verdict.read.format,
      tracks: verdict.read.nTracks,
      division: verdict.read.division,
      notes: verdict.read.notes.length,
      unclosed: verdict.read.unclosed,
      trackNames: Object.fromEntries(verdict.read.trackNames),
      tempos: verdict.read.tempos.map((t) => ({ tick: t.tick, bpm: t.bpm })),
      timeSignatures: verdict.read.timeSignatures.map((t) => ({
        tick: t.tick,
        numerator: t.numerator,
        denominator: t.denominator,
      })),
    },
  }
}

/**
 * `orpheus verify <file> [claims]` — hold an artefact to what was claimed about it.
 *
 * Exit codes are the product. 0 means every claim held **and there was at least
 * one**; 1 means the file was read and a claim failed; 2 means the command line
 * could not be turned into a claim at all — including the case where no claim
 * was written.
 */
export async function verbVerify(args: ParsedArgs): Promise<number> {
  const json = flagPresent(args, 'json')
  const { bytes, label } = await readArtefact(args, 'verify')
  const kind = classify(bytes, label, false)
  if (kind !== 'midi') {
    throw new CliUsageError(
      `verify reads ${KIND_NAMES.midi}; ${label} is ${KIND_NAMES[kind]}. ` +
        'Every claim this verb takes is a claim about notes. `orpheus measure` reads the other two.',
    )
  }

  readMidi(bytes, label)
  const claim = await buildClaim(args)

  // Said before the verdict, so it is on screen whether the run passes or
  // fails, and on stderr so that `--json` stays one document. A band that is
  // not checked is a band that was not measured; nothing here invents one.
  if (claim.voidBand === undefined) {
    err(
      'orpheus: no register band was checked — pass --empty LO-HI to check one. ' +
        'This CLI ships no default band, because a void band is a measurement of a ' +
        "living person's voice and a default would publish it.\n",
    )
  }

  const verdict = verify(bytes, claim, parseMode)

  // `Verdict.ok` is true for an empty claim — no finding failed, because there
  // were none. That is correct of the library and wrong as an exit code, so
  // "something was actually checked" is required here and nowhere else.
  const held = verdict.ok && verdict.findings.length > 0

  if (json) out(`${JSON.stringify(verdictJson(verdict, label, held), null, 2)}\n`)
  else out(`${formatVerdict(verdict)}\n`)

  if (verdict.findings.length === 0) {
    err(
      `orpheus: ${label} was read and nothing was claimed about it, so nothing was checked. ` +
        'Pass at least one of --empty, --mode, --tempo, --kick, --seconds, --source, --keeps or --notes.\n',
    )
    return 2
  }

  return held ? 0 : 1
}
