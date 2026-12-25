import { clampTempo, instrumentMidiProgram, parseAbcHeaders } from '@miadi/orpheus-core'

import { runWithDom } from './env.js'
import { Ava8AbcjsError } from './errors.js'
import { loadAbcjs } from './loader.js'
import type { PlayerOptions } from './player.js'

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

/**
 * ABC in, MIDI bytes out.
 *
 * `Uint8Array`, never a `Blob`, so node and the browser get the same value —
 * `fs.writeFile(path, bytes)` on one side, `abcToMidiBlob` on the other.
 */
export async function abcToMidiBytes(abc: string, opts: PlayerOptions = {}): Promise<Uint8Array> {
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
  const qpm = typeof opts.tempo === 'number' ? clampTempo(opts.tempo) : parseAbcHeaders(abc).tempo
  if (qpm !== undefined) params['qpm'] = qpm

  const result = await runWithDom(() => getMidiFile.call(namespace, abc, params))
  return toUint8Array(result)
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
