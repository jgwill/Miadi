import { clampTempo, instrumentMidiProgram, splitAbcTunes } from '@miadi/orpheus-core'

import { runWithDom } from './env.js'
import { Ava8AbcjsError } from './errors.js'
import { loadAbcjs } from './loader.js'
import { readAbcjsMessage, readInstructionFields, silenceChordsFromHead, unhandledInstructions } from './midi-instructions.js'
import type { PlayerOptions } from './player.js'
import { tuneQpm, writeMidiTempo } from './tempo.js'
import type { AbcjsVisualObj } from './types.js'

/** abcjs hands `midiOutputType: 'binary'` back as an array of files — one per tune. */
function toUint8Array(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value
  if (value instanceof ArrayBuffer) return new Uint8Array(value)

  if (Array.isArray(value)) {
    if (value.length === 0) {
      throw new Ava8AbcjsError('abcjs produced no MIDI file for this tune.')
    }
    const first = value[0]
    if (typeof first === 'number') return Uint8Array.from(value as number[])
    return toUint8Array(first)
  }

  if (typeof value === 'string') {
    // The `encoded` shape: `data:audio/midi,` followed by percent-encoded bytes.
    const comma = value.indexOf(',')
    const body = value.startsWith('data:') && comma >= 0 ? value.slice(comma + 1) : value
    const binary = decodeURIComponent(body)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i) & 0xff
    return bytes
  }

  throw new Ava8AbcjsError('abcjs returned a MIDI file in an unrecognised shape.')
}

/** A MIDI file, and what a person should know about how it was made. */
export interface AbcMidi {
  bytes: Uint8Array
  /** How many tunes the ABC holds. `bytes` is the first one. */
  tuneCount: number
  /** How many notes come from the names of the chords (`"C"`), and not from the staff. */
  chordNotes: number
  /** The `%%MIDI` instructions of the tune that abcjs did not handle, as they are written. */
  unhandled: string[]
  /** Anything else abcjs printed while it worked. */
  messages: string[]
}

/**
 * Run a synchronous abcjs call and keep what it prints.
 *
 * abcjs reports through `console.log`, which node writes on standard output:
 * the same place `orpheus midi` writes the file.
 */
function hearing<T>(heard: unknown[][], fn: () => T): T {
  const log = console.log
  console.log = (...args: unknown[]) => {
    heard.push(args)
  }
  try {
    return fn()
  } finally {
    console.log = log
  }
}

/** How many notes a tune starts, as abcjs plays it. */
function countNotes(tune: AbcjsVisualObj, params: Record<string, unknown>): number {
  const tracks = tune.setUpAudio?.(params)?.tracks ?? []
  return tracks.flat().filter((event) => event.cmd === 'note').length
}

/** ABC in, MIDI bytes out, with what was added and what was left out. */
export async function abcToMidi(abc: string, opts: PlayerOptions = {}): Promise<AbcMidi> {
  const abcjs = await loadAbcjs(opts.source)
  const namespace = abcjs.synth
  const getMidiFile = namespace?.getMidiFile
  if (typeof getMidiFile !== 'function') {
    throw new Ava8AbcjsError('This abcjs build has no `synth.getMidiFile`.')
  }

  const params: Record<string, unknown> = {
    midiOutputType: 'binary',
    program: typeof opts.program === 'number' ? opts.program : instrumentMidiProgram(opts.instrumentId ?? ''),
  }
  const text = readInstructionFields(abc)
  return runWithDom(() => {
    const heard: unknown[][] = []
    // A build with no `parseOnly` is handed the text, and nothing is known of its tune.
    const tune = hearing(heard, () => abcjs.parseOnly?.(text)?.[0])
    if (tune) silenceChordsFromHead(tune)
    const asked = typeof opts.tempo === 'number' ? clampTempo(opts.tempo) : undefined
    const qpm = asked ?? tuneQpm(tune, abc)
    if (qpm !== undefined) params['qpm'] = qpm
    const bytes = toUint8Array(hearing(heard, () => getMidiFile.call(namespace, tune ?? text, params)))
    if (tune) writeMidiTempo(bytes, tune, asked)

    const read = heard.map(readAbcjsMessage)
    const refused = new Set(read.flatMap((entry) => ('refused' in entry ? [entry.refused] : [])))
    return {
      bytes,
      tuneCount: Math.max(splitAbcTunes(abc).length, 1),
      chordNotes: tune
        ? hearing([], () => countNotes(tune, params) - countNotes(tune, { ...params, chordsOff: true }))
        : 0,
      unhandled: tune ? unhandledInstructions(text, tune, refused) : [...refused].map((cmd) => `%%MIDI ${cmd}`),
      messages: read.flatMap((entry) => ('message' in entry ? [entry.message] : [])),
    }
  })
}

/**
 * ABC in, MIDI bytes out.
 *
 * `Uint8Array`, never a `Blob`, so node and the browser get the same value —
 * `fs.writeFile(path, bytes)` on one side, `abcToMidiBlob` on the other.
 * What was left out is said on `console.warn`; {@link abcToMidi} returns it.
 */
export async function abcToMidiBytes(abc: string, opts: PlayerOptions = {}): Promise<Uint8Array> {
  const { bytes, unhandled, messages } = await abcToMidi(abc, opts)
  if (unhandled.length > 0) console.warn(`@miadi/orpheus-abcjs: not handled, so not in the MIDI: ${unhandled.join(', ')}`)
  for (const message of messages) console.warn(`@miadi/orpheus-abcjs: abcjs said: ${message}`)
  return bytes
}

/**
 * The browser-side convenience wrapper.
 *
 * Additive to the absorption contract: `abcToMidiBytes` is the parity-preserving
 * export, this one exists so a download button does not have to re-wrap the
 * bytes itself. Node 18+ has a global `Blob`, so it works there too.
 */
export async function abcToMidiBlob(abc: string, opts: PlayerOptions = {}): Promise<Blob> {
  const bytes = await abcToMidiBytes(abc, opts)
  const BlobCtor = (globalThis as unknown as { Blob?: typeof Blob }).Blob
  if (typeof BlobCtor !== 'function') {
    throw new Ava8AbcjsError('`Blob` is unavailable in this runtime; use abcToMidiBytes.')
  }
  return new BlobCtor([bytes as unknown as BlobPart], { type: 'audio/midi' })
}
