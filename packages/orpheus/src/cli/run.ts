import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

import {
  buildSymphony,
  defaultMusicData,
  getGlyph,
  glyphs,
  instrumentMidiProgram,
  instruments,
  loadMusicData,
  notesToMidiBytes,
  parseAbcHeaders,
  splitAbcTunes,
  symphonyDurationBeats,
  symphonyToAbc,
  tempoLimits,
  tempoName,
  validateAbc,
  type Ava8MusicData,
} from '@miadi/orpheus-core'
import {
  abcReadingWarnings,
  abcTempos,
  abcToMidi,
  renderScoreFrameToSvgString,
  renderScoreToSvgString,
  renderTunebookToSvgStrings,
  scoreTimings,
  type SvgExportOptions,
} from '@miadi/orpheus-abcjs'
import { midi as midiMeasures } from '@miadi/orpheus-measure'

import { createAva8Server, defaultAva8Port } from '../server/index.js'
import {
  assertKnownFlags,
  assertPositionals,
  booleanFlag,
  CliUsageError,
  flagPresent,
  flagValue,
  integerFlag,
  numberFlag,
  parseArgs,
  type ParsedArgs,
} from './args.js'
import { ACTED_FLAGS, DEFAULT_ACTED_SECONDS_TOLERANCE, verbActed } from './acted.js'
import { CliError } from './error.js'
import { decodeText, err, out, readStdinBytes } from './io.js'
import {
  DEFAULT_SECONDS_TOLERANCE,
  MEASURE_FLAGS,
  VERIFY_FLAGS,
  verbMeasure,
  verbVerify,
} from './measure.js'

const require = createRequire(import.meta.url)

/** The version `--version` prints — read from the manifest, never restated. */
export function cliVersion(): string {
  const pkg = require('../../package.json') as { version?: string }
  return pkg.version ?? '0.0.0'
}

/** `orpheus frames --fps` when the caller names none. Film rate, and the film spec's own. */
const DEFAULT_FPS = 30

/**
 * The upper bound on `--fps`.
 *
 * Every frame is a full engraving, so the cost of a run is linear in the count
 * and a mistyped `--fps 3000` on a three-minute tune is 540,000 files. 120 is
 * past every display rate a frame sequence is encoded for; beyond it the flag is
 * a typo, and a typo that writes for an hour is worse than one that exits.
 */
const MAX_FPS = 120

/**
 * `--cursor-class` when the caller names none.
 *
 * Equal to `@miadi/orpheus-abcjs`'s own default, restated here so `--help` can
 * print it. The two must stay equal: one stylesheet rule dresses both a frame on
 * disk and a live cursor in a browser.
 */
const DEFAULT_CURSOR_CLASS = 'ava8-cursor'

const HELP = `orpheus — scores, MIDI and measurement on the command line

Usage: orpheus <verb> [options]

Verbs:
  glyphs                                     list the loaded cosmology
  render <file.abc|-> [-o out.svg]           headless SVG via jsdom
  tunebook <file.abc|-> -o <dir>             one SVG per tune of a multi-tune file
  frames <file.abc|-> -o <dir>               one SVG per frame, cursor on the sounding note
  midi   <file.abc|-> [-o out.mid]           ABC -> MIDI
  export <glyph>      [-o out.mid]           glyph melody -> MIDI
  symphony [--glyphs a,b,c] [--tempo N] [--title T] [-o out.abc]
  measure <file|->                           read a rendered artefact, print what is in it
  verify  <file|-> [claims]                  hold a rendered MIDI to claims; exits non-zero
  acted   <clip.wav> [claims]                hold an acted voice clip to the record beside it
  serve  [--port ${defaultAva8Port}] [--data <dir>] [--host <addr>]
  init   [dir] [--force]                     write music-data.json
  info   <file.abc|->                        parsed headers + validation report

Options:
  -o, --out <file>      write to a file instead of stdout
      --json            machine-readable output (glyphs, info, symphony,
                        measure, verify, acted) — on stdout, with nothing else on it
      --tempo <bpm>     tempo for export/symphony/midi, 40 to 240 beats a minute
      --instrument <id> instrument for export/symphony/midi: ${instruments.map(({ id }) => id).join(', ')}
      --music-data <f>  load a cosmology from JSON (also: MUSIC_DATA_PATH)
      --help            this text
      --version         package version

Engraving (render, tunebook, frames; --tune-index: render, frames):
      --scale <n>        engraving scale, 1 is unscaled. Needs --no-responsive:
                         abcjs drops scale whenever responsive is on.
      --staff-width <n>  engraved staff width in points. Default 740.
      --responsive       size from the container instead of the staff width.
                         Off by default for a file — a string has no container.
      --no-responsive    the default, stated out loud.
      --padding <n>      engraving margin on all four sides, in points.
      --print            page layout rather than screen layout.
      --no-standalone    omit the width/height a detached <svg> needs. Only for
                         markup you are re-parenting into a container you styled.
      --tune-index <n>   which tune of a multi-tune file to engrave, 0-based.
      --selection-color <css>  note highlight. abcjs hard-codes #ff0000 otherwise.
      --all-tunes        render every tune, like \`orpheus tunebook\`. Needs -o <dir>.

Frames (frames):
      --fps <n>          frames per second, a whole number from 1 to ${MAX_FPS}.
                         Default ${DEFAULT_FPS}.
      --from <ms>        moment of the first frame. Default 0.
      --to <ms>          stop here instead of at the end of the tune.
      --cursor-class <c> class written on the sounding note. Default ${DEFAULT_CURSOR_CLASS}.
      --tempo <bpm>      tempo the timeline is computed at. Omit it and the
                         tune's own Q: decides.

Reading a score (render, tunebook, frames, midi):
  On stderr: each place that could not be read, with its line in the tune.
  What is written there, often a note, is missing from what is made.
  Also which tune was taken from a file that holds several (render, frames,
  midi), and the tempo that is used when no Q: gives one (frames, midi).

MIDI (midi):
  On stderr: how many notes were added for the names of the chords ("C"), and
  which %%MIDI instructions of the score were not handled. %%MIDI gchordoff
  leaves the chord notes out. A change of tempo inside the tune is said too:
  the file has one tempo, and the notes after it are longer or shorter instead.

\`frames\` writes SVG, exactly as \`render\` and \`tunebook\` do. Turning a frame
directory into a video is \`ffmpeg\`'s work, not this package's.

Reading back (measure, verify):
  \`measure\` and \`verify\` dispatch on the file's CONTENT, not its extension:
  MThd is Standard MIDI, RIFF/WAVE is a wave file, one JSON object per line
  carrying "t" and "values" is a movement capture. A name that disagrees with
  the bytes is reported and the bytes win.

Claims (verify):
      --empty <LO-HI>    the register band that must hold no melodic note.
                         REQUIRED to check one — there is NO default band. A
                         void band measures a living person's voice; without
                         this flag no band is checked and \`verify\` says so.
      --mode <name>      e.g. ddorian, "e phrygian", or a list 2,4,6,7,9,11,1
      --min-purity <s>   share of sounding duration inside --mode. Default 1.
      --tempo <a,b,…>    the tempo events, in order, in bpm
      --tempo-tolerance <bpm>   how far a tempo event may sit. Default 0.5.
      --kick <0,2,4,6>   the eighth-note slots the kick lands on, within a bar
      --seconds <s>      total length
      --tolerance <s>    how far --seconds may be out. Default ${DEFAULT_SECONDS_TOLERANCE}.
      --source <f.mid>   the render this one claims to be the same material as
      --multiset         compare --source as the same notes in any order
      --keeps <f.mid>    the piece this one continues: every note of it is still
                         there, by moment (within ${midiMeasures.KEEPS_TOLERANCE_BEATS} of a quarter note) and
                         pitch. Says how many notes are new, and where one is missing.
      --notes <n>        how many notes there are
      --json             the whole verdict as JSON, and nothing else, on stdout

Acted voice (acted):
  The record is the JSON the render engine wrote beside the wav (clip.wav and
  clip.json). Four claims come from it and are always checked: every tag in the
  script reached the engine, the tagless text carries no bracket, the wav is as
  long as the record states, and the consent names the person whose voice it is.
      --record <f.json>  the record, when it is not beside the wav
      --tags <a,b|none>  the tags the engine acts out. NO default list: which
                         tags a model consumes is a dated fact about one model.
                         \`none\` is an engine that takes no tags.
      --min-rms-db <dB>  the level a clip must reach, e.g. -50. NO default.
      --tolerance <s>    how far the length may be out. Default ${DEFAULT_ACTED_SECONDS_TOLERANCE}.
  Not checked by any flag: whether the engine acted a tag out or said it aloud.

Exit codes:
  0  every claim held, and there was at least one
  1  the artefact was read and a claim failed
  2  the command line was wrong, or no claim was made at all
  Nothing checked is not everything passed: \`verify\` with no claim exits 2.

A file argument of "-" reads stdin. Omitting -o writes stdout.
Validation failures exit non-zero with the reason on stderr.
An unknown flag is an error — nothing is accepted and discarded.
`

async function readStdin(): Promise<string> {
  return decodeText(await readStdinBytes())
}

/** `-` means stdin; anything else is a path. */
async function readAbcArgument(args: ParsedArgs, verb: string): Promise<string> {
  const target = args.positionals[0]
  if (target === undefined) {
    throw new CliUsageError(`${verb} needs a file argument (or "-" for stdin)`)
  }
  if (target === '-') return readStdin()

  try {
    return decodeText(await readFile(resolve(target)))
  } catch (error) {
    throw new CliError(`Cannot read ${target}: ${(error as Error).message}`)
  }
}

async function emit(args: ParsedArgs, data: string | Uint8Array): Promise<void> {
  const target = flagValue(args, 'o', 'out')
  if (target === undefined) {
    if (typeof data === 'string') out(data.endsWith('\n') ? data : `${data}\n`)
    else process.stdout.write(Buffer.from(data))
    return
  }

  const path = resolve(target)
  await writeFile(path, typeof data === 'string' ? data : Buffer.from(data))
  err(`Wrote ${path}\n`)
}

/** Refuse to work on ABC that core's structural validator rejects. */
function assertValidAbc(abc: string, label: string): void {
  const verdict = validateAbc(abc)
  if (verdict.valid) return
  throw new CliError(`${label} is not valid ABC:\n${verdict.errors.map((e) => `  - ${e}`).join('\n')}`)
}

/** How many of the places that were not read are written out. */
const MAX_WARNINGS = 10

/** Say which places of the score were not read: what they ask for is in no drawing and no MIDI file. */
async function sayWhatWasNotRead(abc: string, label: string, tuneIndex?: number): Promise<void> {
  const tunes = await abcReadingWarnings(abc)
  const lines = tunes.flatMap((warnings, index) =>
    tuneIndex === undefined || tuneIndex === index
      ? warnings.map((warning) => `${tunes.length > 1 ? `tune ${index + 1}, ` : ''}${warning}`)
      : [],
  )
  for (const line of lines.slice(0, MAX_WARNINGS)) err(`orpheus: ${label}, ${line}\n`)
  if (lines.length > MAX_WARNINGS) err(`orpheus: ${label}, and ${lines.length - MAX_WARNINGS} more places like these\n`)
}

/** `--tune-index`, refused past the last tune. Without it, the first tune. */
function tuneIndexFlag(args: ParsedArgs, tuneCount: number, label: string): number {
  const tuneIndex = integerFlag(args, 'tune-index') ?? 0
  if (tuneIndex >= tuneCount) {
    throw new CliUsageError(
      `--tune-index ${tuneIndex} is past the end: ${label} holds ${tuneCount} tune${tuneCount === 1 ? '' : 's'}, so the last index is ${tuneCount - 1}`,
    )
  }
  return tuneIndex
}

/** A tempo as a person reads it: 120, or 62.5. */
const bpm = (tempo: number): string => String(Math.round(tempo * 100) / 100)

/** Say the tempo that is used when the score gives none. It was chosen by the engraver, not by the composer. */
function sayAssumedTempo(assumed: number | null | undefined, label: string): void {
  if (!assumed) return
  err(
    `orpheus: ${label} gives no number for its tempo, so ${bpm(assumed)} beats a minute are used. ` +
      'Write a Q: in the score, or use --tempo, to choose another.\n',
  )
}

/** `--tempo`, refused outside the limits: the library would change it and say nothing. */
function tempoFlag(args: ParsedArgs): number | undefined {
  const tempo = numberFlag(args, 'tempo')
  if (tempo !== undefined && (tempo < tempoLimits.min || tempo > tempoLimits.max)) {
    throw new CliUsageError(
      `--tempo takes ${tempoLimits.min} to ${tempoLimits.max} beats a minute, got ${tempo}. A score can ask for another one in its Q:`,
    )
  }
  return tempo
}

/** `--instrument`, refused when no instrument has that id: the library would play a piano. */
function instrumentFlag(args: ParsedArgs): string | undefined {
  const id = flagValue(args, 'instrument')
  if (id !== undefined && !instruments.some((instrument) => instrument.id === id)) {
    throw new CliUsageError(
      `there is no instrument ${JSON.stringify(id)}. The instruments are ${instruments.map((instrument) => instrument.id).join(', ')}`,
    )
  }
  return id
}

/**
 * Honour `--music-data` / `MUSIC_DATA_PATH` before any verb reads the cosmology.
 *
 * This is `chaosophia.js`'s `MUSIC_DATA_PATH` (which it set only for `next
 * start`) reaching every verb, and the CLI form of `loadMusicData()`.
 */
async function applyMusicData(args: ParsedArgs, env: NodeJS.ProcessEnv): Promise<void> {
  const path = flagValue(args, 'music-data') ?? env['MUSIC_DATA_PATH']
  if (!path) return

  let raw: string
  try {
    raw = await readFile(resolve(path), 'utf8')
  } catch (error) {
    throw new CliError(`Cannot read music data ${path}: ${(error as Error).message}`)
  }

  try {
    loadMusicData(JSON.parse(raw) as Ava8MusicData)
  } catch (error) {
    throw new CliError(`${path} is not usable music data: ${(error as Error).message}`)
  }
}

async function verbGlyphs(args: ParsedArgs): Promise<number> {
  const cosmology = glyphs()

  if (flagPresent(args, 'json')) {
    await emit(args, JSON.stringify(cosmology, null, 2))
    return 0
  }

  const rows = Object.values(cosmology).map((glyph) => {
    const headers = parseAbcHeaders(glyph.abcNotation)
    return `${glyph.id.padEnd(10)} ${glyph.emoji}  ${glyph.name.padEnd(24)} ${String(glyph.notes.length).padStart(2)} notes  ${headers.key ?? '?'}`
  })
  await emit(args, `${rows.join('\n')}\n${Object.keys(cosmology).length} glyphs`)
  return 0
}

/**
 * The display flags, threaded into the one options object the library reads.
 *
 * Every key is omitted unless the user set it, so `@miadi/orpheus-abcjs` applies its
 * own default rather than this CLI restating a second one. 0.1.0 called
 * `renderScoreToSvgString(abc)` with no options at all: `--scale`,
 * `--staff-width` and `--responsive` parsed and then vanished, and the output
 * was byte-identical whatever you passed.
 */
function svgOptions(args: ParsedArgs): SvgExportOptions {
  const responsive = booleanFlag(args, 'responsive')
  const standalone = booleanFlag(args, 'standalone')
  const print = booleanFlag(args, 'print')
  const scale = numberFlag(args, 'scale')
  const staffWidth = numberFlag(args, 'staff-width')
  const padding = numberFlag(args, 'padding')
  const selectionColor = flagValue(args, 'selection-color')

  return {
    ...(responsive === undefined ? {} : { responsive }),
    ...(standalone === undefined ? {} : { standalone }),
    ...(print === undefined ? {} : { print }),
    ...(scale === undefined ? {} : { scale }),
    ...(staffWidth === undefined ? {} : { staffWidth }),
    ...(padding === undefined ? {} : { padding }),
    ...(selectionColor === undefined ? {} : { selectionColor }),
  }
}

/** What to call the input in a message: a path, or `stdin`. */
function sourceLabel(args: ParsedArgs): string {
  return args.positionals[0] === '-' ? 'stdin' : String(args.positionals[0])
}

/**
 * One SVG file per tune, into a directory.
 *
 * `symphonyToAbc` emits multi-tune ABC by design and the 0.1.0 renderer painted
 * tune 1 and dropped the rest without a word. This is where the rest go.
 */
async function writeTunebook(args: ParsedArgs, abc: string, label: string): Promise<number> {
  const target = flagValue(args, 'o', 'out')
  if (target === undefined) {
    throw new CliUsageError('one SVG per tune is more than one file — give a directory with -o <dir>')
  }

  await sayWhatWasNotRead(abc, label)
  const svgs = await renderTunebookToSvgStrings(abc, svgOptions(args))
  const dir = resolve(target)
  await mkdir(dir, { recursive: true })

  const width = String(svgs.length).length
  const written: string[] = []
  for (const [index, svg] of svgs.entries()) {
    const path = resolve(dir, `tune-${String(index + 1).padStart(width, '0')}.svg`)
    await writeFile(path, svg, 'utf8')
    written.push(path)
  }

  err(`Wrote ${written.length} tune${written.length === 1 ? '' : 's'} from ${label} to ${dir}\n`)
  out(`${written.join('\n')}\n`)
  return 0
}

async function verbRender(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'render')
  const label = sourceLabel(args)
  assertValidAbc(abc, label)

  if (flagPresent(args, 'all-tunes')) return writeTunebook(args, abc, label)

  const tunes = splitAbcTunes(abc)
  const tuneIndex = tuneIndexFlag(args, tunes.length, label)

  await sayWhatWasNotRead(abc, label, tuneIndex)
  const svg = await renderScoreToSvgString(abc, { ...svgOptions(args), tuneIndex })

  // Truncation, said out loud. The renderer paints one tune; this is the only
  // place that knows how many it was handed.
  if (tunes.length > 1) {
    err(
      `orpheus: ${label} holds ${tunes.length} tunes; engraved tune ${tuneIndex + 1} only. ` +
        'Use `orpheus tunebook` (or --all-tunes) for one SVG per tune, or --tune-index to choose another.\n',
    )
  }

  await emit(args, svg)
  return 0
}

async function verbTunebook(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'tunebook')
  const label = sourceLabel(args)
  assertValidAbc(abc, label)
  return writeTunebook(args, abc, label)
}

/** `--fps`, or the default — a whole number of frames inside one second. */
function framesPerSecond(args: ParsedArgs): number {
  const fps = numberFlag(args, 'fps') ?? DEFAULT_FPS
  if (!Number.isInteger(fps) || fps <= 0 || fps > MAX_FPS) {
    throw new CliUsageError(
      `--fps expects a whole number from 1 to ${MAX_FPS}, got ${fps}`,
    )
  }
  return fps
}

/**
 * One SVG file per frame, into a directory — the temporal sibling of
 * `writeTunebook`.
 *
 * `tunebook` splits one ABC file across **space**: one tune, one file. This
 * splits the same file across **time**: one moment, one file, with the note
 * sounding at that moment carrying `--cursor-class`. Everything the two share is
 * shared on purpose — `-o <dir>` required because more than one file is more
 * than stdout can carry, `mkdir -p`, zero-padding to the digit width of the
 * count, the engraving flags, and the standalone SVG `render` writes.
 *
 * It writes SVG and stops there. No rasteriser, no encoder, no headless browser:
 * turning a frame directory into a video is `ffmpeg`'s work and belongs to
 * whoever is making a film, not to a music package.
 */
async function verbFrames(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'frames')
  const label = sourceLabel(args)
  assertValidAbc(abc, label)

  const target = flagValue(args, 'o', 'out')
  if (target === undefined) {
    throw new CliUsageError('one SVG per frame is many files — give a directory with -o <dir>')
  }

  const fps = framesPerSecond(args)
  const tempo = tempoFlag(args)
  const tempoOption: { tempo?: number } = tempo === undefined ? {} : { tempo }
  const cursorClassName = flagValue(args, 'cursor-class') ?? DEFAULT_CURSOR_CLASS

  const tuneCount = splitAbcTunes(abc).length
  const tuneIndex = tuneIndexFlag(args, tuneCount, label)
  if (tuneCount > 1) {
    err(`orpheus: ${label} holds ${tuneCount} tunes; the frames are of tune ${tuneIndex + 1} only. Use --tune-index to choose another.\n`)
  }
  const heard = (await abcTempos(abc))[tuneIndex]
  if (tempo === undefined) sayAssumedTempo(heard?.assumed, label)
  else if (heard && heard.changes.length > 0) {
    err(
      'orpheus: the music changes its tempo, and here --tempo sets the speed of the whole tune, the changes too. ' +
        'The MIDI of this score takes --tempo only before the first change, so the two do not last the same.\n',
    )
  }
  await sayWhatWasNotRead(abc, label, tuneIndex)
  // How long the tune is, asked of the tune. `scoreTimings` is the same
  // arithmetic the cursor lands on, so the last frame of a default run is the
  // last moment the score has — not a duration this CLI guessed.
  const timeline = await scoreTimings(abc, { ...tempoOption, tuneIndex })
  const last = timeline[timeline.length - 1]
  const tuneEndMs = last ? last.startMs + last.durationMs : 0

  const from = numberFlag(args, 'from') ?? 0
  const toFlag = numberFlag(args, 'to')
  const to = toFlag ?? tuneEndMs
  if (!(from < to)) {
    throw new CliUsageError(
      toFlag === undefined
        ? `--from ${from} is not inside ${label}, whose timeline ends at ${tuneEndMs} ms. Pass --to <ms> to render past the end of the tune.`
        : `--from ${from} is not before --to ${to} — a frame window runs forward`,
    )
  }

  // Ceil, so a window that does not divide evenly by the frame interval ends
  // inside itself rather than one frame short. `[from, to)` is half-open: the
  // frame at `to` is the first frame of whatever comes next.
  const count = Math.ceil(((to - from) * fps) / 1000)

  const dir = resolve(target)
  await mkdir(dir, { recursive: true })

  const width = String(count).length
  for (let index = 0; index < count; index += 1) {
    // Each moment is computed from its own index, never from a running total.
    // `atMs += 1000 / fps` accumulates one rounding per frame — 1000/30 is not
    // representable — and by frame 2700 the drift is large enough to put the
    // cursor on the wrong note near the end of a long tune. `index * 1000` is
    // exact for every integer index, so one division is the whole error.
    const atMs = from + (index * 1000) / fps
    const svg = await renderScoreFrameToSvgString(abc, {
      ...svgOptions(args),
      ...tempoOption,
      tuneIndex,
      atMs,
      cursorClassName,
    })
    await writeFile(resolve(dir, `frame-${String(index + 1).padStart(width, '0')}.svg`), svg, 'utf8')
  }

  // The count and the directory, on stderr, exactly as `tunebook` reports its
  // own. The paths are deliberately *not* listed on stdout the way `tunebook`
  // lists tunes: a tunebook is a handful of files a person wrote, a frame run is
  // `fps × duration` of them, and 2700 lines is not a summary. The zero-padded
  // names are the ordering, so `frame-%04d.svg` and a glob both already work.
  err(`Wrote ${count} frame${count === 1 ? '' : 's'} to ${dir}\n`)
  return 0
}

async function verbMidi(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'midi')
  const label = sourceLabel(args)
  assertValidAbc(abc, label)

  const tempo = tempoFlag(args)
  const instrumentId = instrumentFlag(args)
  const made = await abcToMidi(abc, {
    ...(tempo === undefined ? {} : { tempo }),
    ...(instrumentId === undefined ? {} : { instrumentId }),
  })

  await sayWhatWasNotRead(abc, label, 0)
  // What the file holds beyond the score, and what the score asks for that the
  // file does not hold. A person who only has the file cannot find out alone.
  if (made.tuneCount > 1) {
    err(`orpheus: ${label} holds ${made.tuneCount} tunes; the MIDI is of tune 1 only.\n`)
  }
  const [heard] = await abcTempos(abc)
  if (tempo === undefined) sayAssumedTempo(heard?.assumed, label)
  if (heard && heard.changes.length > 0) {
    err(
      `orpheus: the music changes its tempo, to ${heard.changes.map(bpm).join(', then ')} beats a minute. The MIDI has one tempo, and the notes after a change ` +
        'are written longer or shorter instead. It sounds as the score says, and a score made from it shows other note values.' +
        `${tempo === undefined ? '' : ' --tempo is for the music before the first change.'}\n`,
    )
  }
  if (made.chordNotes > 0) {
    err(
      `orpheus: ${made.chordNotes} note${made.chordNotes === 1 ? ' was' : 's were'} added for the names of the chords. ` +
        'Write %%MIDI gchordoff in the score to leave them out.\n',
    )
  }
  if (made.unhandled.length > 0) {
    err(`orpheus: not handled, so not in the MIDI: ${made.unhandled.join(', ')}\n`)
  }
  for (const message of made.messages) err(`orpheus: abcjs said: ${message}\n`)

  await emit(args, made.bytes)
  return 0
}

async function verbExport(args: ParsedArgs): Promise<number> {
  const id = args.positionals[0]
  if (id === undefined) throw new CliUsageError('export needs a glyph id — try `orpheus glyphs`')

  const glyph = getGlyph(id)
  const tempo = tempoFlag(args) ?? 120
  const instrumentId = instrumentFlag(args)
  // `notesToMidiBytes` is async as of `@miadi/ava8-core@0.2.0` — midi-writer-js
  // is pure CommonJS and now arrives through a dynamic `import()`.
  const bytes = await notesToMidiBytes(glyph.notes, {
    tempo,
    ...(instrumentId === undefined ? {} : { program: instrumentMidiProgram(instrumentId) }),
  })
  await emit(args, bytes)
  return 0
}

async function verbSymphony(args: ParsedArgs): Promise<number> {
  const list = flagValue(args, 'glyphs')
  const ids = list ? list.split(',').map((s) => s.trim()).filter(Boolean) : undefined
  const tempo = tempoFlag(args)
  const title = flagValue(args, 'title')
  const instrumentId = instrumentFlag(args)

  const symphony = buildSymphony({
    ...(ids ? { glyphs: ids } : {}),
    ...(tempo === undefined ? {} : { tempo }),
    ...(title === undefined ? {} : { title }),
    ...(instrumentId === undefined ? {} : { instrumentId }),
  })

  if (flagPresent(args, 'json')) {
    await emit(args, JSON.stringify(symphony, null, 2))
    return 0
  }

  const abc = symphonyToAbc(symphony)
  err(`${symphony.movements.length} movements, ${symphonyDurationBeats(symphony)} beats\n`)
  await emit(args, abc)
  return 0
}

async function verbServe(args: ParsedArgs, env: NodeJS.ProcessEnv): Promise<number> {
  const port = numberFlag(args, 'port') ?? defaultAva8Port
  const dataDir = flagValue(args, 'data')
  const host = flagValue(args, 'host')

  const server = createAva8Server({
    ...(dataDir === undefined ? {} : { dataDir }),
    ...(host === undefined ? {} : { host }),
    env,
    logger: (message) => out(`${message}\n`),
  })

  try {
    await server.listen(port)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error
    throw new CliError(
      `port ${port} is already in use on ${server.host}. Stop the program that has it, or choose another port with --port <n>.`,
    )
  }

  await new Promise<void>((resolvePromise) => {
    const shutdown = (): void => {
      err('\nstopping…\n')
      void server.close().then(resolvePromise, resolvePromise)
    }
    process.once('SIGINT', shutdown)
    process.once('SIGTERM', shutdown)
  })

  return 0
}

async function verbInit(args: ParsedArgs): Promise<number> {
  const dir = resolve(args.positionals[0] ?? process.cwd())
  const dest = resolve(dir, 'music-data.json')

  // `chaosophia.js prepare` copied into a directory that had to exist already.
  await mkdir(dir, { recursive: true })

  if (!flagPresent(args, 'force')) {
    const exists = await access(dest).then(
      () => true,
      () => false,
    )
    if (exists) throw new CliError(`${dest} already exists — pass --force to overwrite`)
  }

  await writeFile(dest, `${JSON.stringify(defaultMusicData(), null, 2)}\n`, 'utf8')
  out(`Music data written to ${dest}\n`)
  return 0
}

async function verbInfo(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'info')
  const headers = parseAbcHeaders(abc)
  const verdict = validateAbc(abc)
  const tunes = splitAbcTunes(abc)

  if (flagPresent(args, 'json')) {
    await emit(args, JSON.stringify({ headers, tunes: tunes.length, ...verdict }, null, 2))
  } else {
    const lines = [
      `Index:            ${headers.index ?? '—'}`,
      `Title:            ${headers.title ?? '—'}`,
      `Composer:         ${headers.composer ?? '—'}`,
      `Rhythm:           ${headers.rhythm ?? '—'}`,
      `Meter:            ${headers.meter ?? '—'}`,
      `Unit note length: ${headers.unitNoteLength ?? '—'}`,
      `Key:              ${headers.key ?? '—'}`,
      `Tempo:            ${headers.tempo === undefined ? '—' : `${headers.tempo} (${tempoName(headers.tempo)})`}`,
      `Tunes:            ${tunes.length}`,
      `Valid:            ${verdict.valid ? 'yes' : 'no'}`,
      ...verdict.errors.map((e) => `  error:   ${e}`),
      ...verdict.warnings.map((w) => `  warning: ${w}`),
    ]
    await emit(args, lines.join('\n'))
  }

  return verdict.valid ? 0 : 1
}

/** Flags every verb accepts. */
const GLOBAL_FLAGS = ['help', 'h', 'version', 'v', 'music-data'] as const

/** The engraving flags, shared by `render` and `tunebook`. */
const SVG_FLAGS = [
  'scale',
  'staff-width',
  'responsive',
  'padding',
  'print',
  'standalone',
  'selection-color',
] as const

interface VerbSpec {
  /** Beyond `GLOBAL_FLAGS`. Anything else is an error, never a silent no-op. */
  flags: readonly string[]
  /** How many positionals this verb reads; a further one is a typo, not input. */
  positionals: number
  run: (args: ParsedArgs, env: NodeJS.ProcessEnv) => Promise<number>
}

const VERBS: Record<string, VerbSpec> = {
  glyphs: { flags: ['json', 'o', 'out'], positionals: 0, run: verbGlyphs },
  render: {
    flags: ['o', 'out', 'tune-index', 'all-tunes', ...SVG_FLAGS],
    positionals: 1,
    run: verbRender,
  },
  tunebook: { flags: ['o', 'out', ...SVG_FLAGS], positionals: 1, run: verbTunebook },
  frames: {
    flags: ['o', 'out', 'fps', 'from', 'to', 'cursor-class', 'tempo', 'tune-index', ...SVG_FLAGS],
    positionals: 1,
    run: verbFrames,
  },
  midi: { flags: ['o', 'out', 'tempo', 'instrument'], positionals: 1, run: verbMidi },
  export: { flags: ['o', 'out', 'tempo', 'instrument'], positionals: 1, run: verbExport },
  symphony: {
    flags: ['o', 'out', 'json', 'glyphs', 'tempo', 'title', 'instrument'],
    positionals: 0,
    run: verbSymphony,
  },
  measure: { flags: [...MEASURE_FLAGS], positionals: 1, run: verbMeasure },
  verify: { flags: [...VERIFY_FLAGS], positionals: 1, run: verbVerify },
  acted: { flags: [...ACTED_FLAGS], positionals: 1, run: verbActed },
  serve: { flags: ['port', 'host', 'data'], positionals: 0, run: verbServe },
  init: { flags: ['force'], positionals: 1, run: verbInit },
  info: { flags: ['json', 'o', 'out'], positionals: 1, run: verbInfo },
}

/**
 * Run one command line.
 *
 * @returns the process exit code. Every failure path returns non-zero with its
 * reason already written to stderr.
 */
export async function runCli(argv: string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  let args: ParsedArgs
  try {
    args = parseArgs(argv)
  } catch (error) {
    err(`orpheus: ${(error as Error).message}\n`)
    return 2
  }

  if (flagPresent(args, 'version', 'v') && args.verb === undefined) {
    out(`${cliVersion()}\n`)
    return 0
  }

  // Parity with `chaosophia.js`: a bare invocation and `--help` both print the
  // usage and succeed. Only an *unknown* verb is an error.
  if (args.verb === undefined || flagPresent(args, 'help', 'h')) {
    out(HELP)
    return 0
  }

  const spec = VERBS[args.verb]
  if (spec === undefined) {
    err(`orpheus: unknown verb ${JSON.stringify(args.verb)}\n\n${HELP}`)
    return 2
  }

  try {
    assertKnownFlags(args, args.verb, [...GLOBAL_FLAGS, ...spec.flags])
    assertPositionals(args, args.verb, spec.positionals)

    await applyMusicData(args, env)
    return await spec.run(args, env)
  } catch (error) {
    if (error instanceof CliError) {
      err(`orpheus: ${error.message}\n`)
      return error.code
    }
    if (error instanceof CliUsageError) {
      err(`orpheus: ${error.message}\n`)
      return 2
    }
    err(`orpheus: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`)
    return 1
  }
}
