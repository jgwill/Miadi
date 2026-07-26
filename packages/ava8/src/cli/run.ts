import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

import {
  buildSymphony,
  defaultMusicData,
  getGlyph,
  glyphs,
  instrumentMidiProgram,
  loadMusicData,
  notesToMidiBytes,
  parseAbcHeaders,
  splitAbcTunes,
  symphonyDurationBeats,
  symphonyToAbc,
  tempoName,
  validateAbc,
  type Ava8MusicData,
} from '@miadi/ava8-core'
import { abcToMidiBytes, renderScoreToSvgString } from '@miadi/ava8-abcjs'

import { createAva8Server, defaultAva8Port } from '../server/index.js'
import { CliUsageError, flagPresent, flagValue, numberFlag, parseArgs, type ParsedArgs } from './args.js'

/** Thrown to end a run with a message and an exit code. */
class CliError extends Error {
  readonly code: number

  constructor(message: string, code = 1) {
    super(message)
    this.name = 'CliError'
    this.code = code
  }
}

const require = createRequire(import.meta.url)

/** The version `--version` prints — read from the manifest, never restated. */
export function cliVersion(): string {
  const pkg = require('../../package.json') as { version?: string }
  return pkg.version ?? '0.0.0'
}

const HELP = `ava8 — the Ava8 symphony on the command line

Usage: ava8 <verb> [options]

Verbs:
  glyphs                                     list the loaded cosmology
  render <file.abc|-> [-o out.svg]           headless SVG via jsdom
  midi   <file.abc|-> [-o out.mid]           ABC -> MIDI
  export <glyph>      [-o out.mid]           glyph melody -> MIDI
  symphony [--glyphs a,b,c] [--tempo N] [--title T] [-o out.abc]
  serve  [--port ${defaultAva8Port}] [--data <dir>] [--host <addr>]
  init   [dir] [--force]                     write music-data.json
  info   <file.abc|->                        parsed headers + validation report

Options:
  -o, --out <file>     write to a file instead of stdout
      --json           machine-readable output (glyphs, info)
      --tempo <bpm>    tempo for export/symphony/midi
      --instrument <id> instrument id for export/symphony
      --music-data <f> load a cosmology from JSON (also: MUSIC_DATA_PATH)
      --help           this text
      --version        package version

A file argument of "-" reads stdin. Omitting -o writes stdout.
Validation failures exit non-zero with the reason on stderr.
`

function out(text: string): void {
  process.stdout.write(text)
}

function err(text: string): void {
  process.stderr.write(text)
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = []
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string))
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** `-` means stdin; anything else is a path. */
async function readAbcArgument(args: ParsedArgs, verb: string): Promise<string> {
  const target = args.positionals[0]
  if (target === undefined) {
    throw new CliUsageError(`${verb} needs a file argument (or "-" for stdin)`)
  }
  if (target === '-') return readStdin()

  try {
    return await readFile(resolve(target), 'utf8')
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

async function verbRender(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'render')
  assertValidAbc(abc, args.positionals[0] === '-' ? 'stdin' : String(args.positionals[0]))
  const svg = await renderScoreToSvgString(abc)
  await emit(args, svg)
  return 0
}

async function verbMidi(args: ParsedArgs): Promise<number> {
  const abc = await readAbcArgument(args, 'midi')
  assertValidAbc(abc, args.positionals[0] === '-' ? 'stdin' : String(args.positionals[0]))

  const tempo = numberFlag(args, 'tempo')
  const instrumentId = flagValue(args, 'instrument')
  const bytes = await abcToMidiBytes(abc, {
    ...(tempo === undefined ? {} : { tempo }),
    ...(instrumentId === undefined ? {} : { instrumentId }),
  })
  await emit(args, bytes)
  return 0
}

async function verbExport(args: ParsedArgs): Promise<number> {
  const id = args.positionals[0]
  if (id === undefined) throw new CliUsageError('export needs a glyph id — try `ava8 glyphs`')

  const glyph = getGlyph(id)
  const tempo = numberFlag(args, 'tempo') ?? 120
  const instrumentId = flagValue(args, 'instrument')
  const bytes = notesToMidiBytes(glyph.notes, {
    tempo,
    ...(instrumentId === undefined ? {} : { program: instrumentMidiProgram(instrumentId) }),
  })
  await emit(args, bytes)
  return 0
}

async function verbSymphony(args: ParsedArgs): Promise<number> {
  const list = flagValue(args, 'glyphs')
  const ids = list ? list.split(',').map((s) => s.trim()).filter(Boolean) : undefined
  const tempo = numberFlag(args, 'tempo')
  const title = flagValue(args, 'title')
  const instrumentId = flagValue(args, 'instrument')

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

  await server.listen(port)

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
    err(`ava8: ${(error as Error).message}\n`)
    return 1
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

  try {
    await applyMusicData(args, env)

    switch (args.verb) {
      case 'glyphs':
        return await verbGlyphs(args)
      case 'render':
        return await verbRender(args)
      case 'midi':
        return await verbMidi(args)
      case 'export':
        return await verbExport(args)
      case 'symphony':
        return await verbSymphony(args)
      case 'serve':
        return await verbServe(args, env)
      case 'init':
        return await verbInit(args)
      case 'info':
        return await verbInfo(args)
      default:
        err(`ava8: unknown verb ${JSON.stringify(args.verb)}\n\n${HELP}`)
        return 1
    }
  } catch (error) {
    if (error instanceof CliError) {
      err(`ava8: ${error.message}\n`)
      return error.code
    }
    if (error instanceof CliUsageError) {
      err(`ava8: ${error.message}\n`)
      return 2
    }
    err(`ava8: ${error instanceof Error ? `${error.name}: ${error.message}` : String(error)}\n`)
    return 1
  }
}
