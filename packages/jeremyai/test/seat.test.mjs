/**
 * The seat, and the diff that widened it.
 *
 * `./render` refused to re-admit an external ABC→MIDI without "a diff showing
 * abcjs drops directives". The diff was produced on 2026-08-17 and is recorded
 * as `IN_PROCESS_LOSS`. These tests hold the shape of that record so a later
 * edit cannot quietly soften it back into prose.
 *
 * The renderer tests SKIP with a message when a binary is absent.
 */

import assert from 'node:assert/strict'
import { rm, stat } from 'node:fs/promises'
import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  ABC_TO_MIDI_PROVIDERS,
  ALTERNATIVE_EDGES,
  BINARIES,
  BinaryAudioRenderer,
  CAPABILITY_BINARIES,
  CAPABILITY_EDGES,
  IN_PROCESS,
  IN_PROCESS_LOSS,
  MissingBinaryError,
  probeBinary,
} from '../dist/index.js'

// ── the diff, as a record ─────────────────────────────────────────────────

test('the measured loss names both implementations, the tool that read it, and the date', () => {
  assert.equal(IN_PROCESS_LOSS.measuredOn, '2026-08-17')
  assert.match(IN_PROCESS_LOSS.inProcess, /ava8-abcjs/)
  assert.match(IN_PROCESS_LOSS.external, /abc2midi/)
  assert.match(IN_PROCESS_LOSS.verifiedWith, /atelier_midi\.py/)
  assert.ok(IN_PROCESS_LOSS.subjects.length >= 2, 'one file is an anecdote')
})

test('the tempo-event count and the channel-10 note list are the numbers, not adjectives', () => {
  assert.equal(IN_PROCESS_LOSS.tempoEvents.abc2midi, 2)
  assert.equal(IN_PROCESS_LOSS.tempoEvents.abcjs, 1)
  assert.deepEqual([...IN_PROCESS_LOSS.channelTenNotes.abc2midi], [36, 42])
  assert.deepEqual([...IN_PROCESS_LOSS.channelTenNotes.abcjs], [60, 65])
  assert.equal(IN_PROCESS_LOSS.channelTenNotes.hits, 230)
})

test('what was checked and did NOT fail is recorded too — a claim that overshoots is worth less', () => {
  assert.ok(IN_PROCESS_LOSS.notLost.includes('written dynamics'))
  assert.ok(IN_PROCESS_LOSS.notLost.includes('%%MIDI channel 10'))
})

test('the record is frozen, so a later edit is an edit and not a mutation', () => {
  for (const frozen of [IN_PROCESS_LOSS, ALTERNATIVE_EDGES, ABC_TO_MIDI_PROVIDERS]) {
    assert.ok(Object.isFrozen(frozen))
  }
})

// ── the shape of the widening ─────────────────────────────────────────────

test('abc-to-midi is an EDGE WITH A SECOND PROVIDER, never an absence', () => {
  // It is not in the "capabilities a host may lack" record — Miadi HAS it.
  assert.ok(!Object.keys(CAPABILITY_EDGES).includes('abc-to-midi'))
  assert.equal(IN_PROCESS['abc-to-midi'], '@miadi/orpheus-abcjs#abcToMidiBytes')
  // It IS an edge, out of the source, with two providers.
  assert.deepEqual(ALTERNATIVE_EDGES['abc-to-midi'], { from: 'abc', to: 'midi' })
  assert.equal(ABC_TO_MIDI_PROVIDERS.length, 2)
})

test('exactly one provider is in-process and one is a binary, and each says when to prefer it', () => {
  const kinds = ABC_TO_MIDI_PROVIDERS.map((provider) => provider.kind).sort()
  assert.deepEqual(kinds, ['external-binary', 'in-process'])
  for (const provider of ABC_TO_MIDI_PROVIDERS) {
    assert.ok(provider.preferWhen.length > 10, `${provider.id} does not say when to prefer it`)
    assert.ok(Array.isArray(provider.holds) && provider.holds.length > 0)
  }
})

test('every directive the in-process provider drops is one the binary holds', () => {
  const inProcess = ABC_TO_MIDI_PROVIDERS.find((provider) => provider.kind === 'in-process')
  const binary = ABC_TO_MIDI_PROVIDERS.find((provider) => provider.kind === 'external-binary')
  assert.equal(binary.drops.length, 0, 'the binary was measured to drop nothing')
  assert.ok(inProcess.drops.length >= 4)
  for (const dropped of inProcess.drops) {
    assert.ok(
      binary.holds.includes(dropped),
      `nothing holds "${dropped}", so reaching for the binary would not help`,
    )
  }
})

// ── the seat itself ───────────────────────────────────────────────────────

test('every capability names the binaries that serve it', () => {
  assert.deepEqual(Object.keys(CAPABILITY_BINARIES).sort(), Object.keys(CAPABILITY_EDGES).sort())
  for (const [capability, specs] of Object.entries(CAPABILITY_BINARIES)) {
    assert.ok(specs.length > 0, `${capability} names no binary`)
  }
})

test('capabilities() probes the host and never throws, even where nothing is installed', async () => {
  const renderer = new BinaryAudioRenderer()
  const able = await renderer.capabilities()
  assert.ok(Array.isArray(able))
  for (const capability of able) assert.ok(capability in CAPABILITY_EDGES)
  // and it agrees with a direct probe
  assert.equal(able.includes('midi-to-audio'), probeBinary(BINARIES.fluidsynth.bin))
  assert.equal(able.includes('audio-encode'), probeBinary(BINARIES.ffmpeg.bin))
})

test('the renderer has an id, because Lineage.renderedBy records which toolchain made the sound', () => {
  assert.match(new BinaryAudioRenderer().id, /^jeremyai\//)
})

test('a zero-byte MIDI in is refused before anything is spawned', async (t) => {
  if (!probeBinary(BINARIES.fluidsynth.bin)) {
    t.skip(`${BINARIES.fluidsynth.bin} is not installed — ${BINARIES.fluidsynth.install}`)
    return
  }
  await assert.rejects(
    new BinaryAudioRenderer().render({ midi: new Uint8Array(0), want: ['midi-to-audio'] }),
    /nothing to sound/,
  )
})

test('asking for a capability whose binary is absent refuses BY NAME', async () => {
  const renderer = new BinaryAudioRenderer()
  const original = process.env.PATH
  process.env.PATH = ''
  try {
    await assert.rejects(
      renderer.render({ midi: new Uint8Array([1, 2, 3]), want: ['midi-to-audio'] }),
      (error) => {
        assert.ok(error instanceof MissingBinaryError)
        assert.equal(error.binary, 'fluidsynth')
        assert.match(error.message, /MIDI → audio/)
        return true
      },
    )
  } finally {
    process.env.PATH = original
  }
})

test('the whole chain, on a real MIDI: fluidsynth then ffmpeg, both non-empty', async (t) => {
  const missing = [BINARIES.abc2midi, BINARIES.fluidsynth, BINARIES.ffmpeg].filter(
    (spec) => !probeBinary(spec.bin),
  )
  if (missing.length > 0) {
    t.skip(missing.map((spec) => `${spec.bin} is not installed — ${spec.install}`).join('; '))
    return
  }
  const { abcToMidiFile, findSoundfont, SoundfontNotFoundError } = await import('../dist/index.js')
  let soundfont
  try {
    soundfont = findSoundfont()
  } catch (error) {
    assert.ok(error instanceof SoundfontNotFoundError)
    t.skip('no soundfont on this host — apt install fluid-soundfont-gm')
    return
  }

  const dir = await mkdtemp(join(tmpdir(), 'jeremyai-chain-'))
  try {
    const { writeFile } = await import('node:fs/promises')
    const abc = join(dir, 'two-bars.abc')
    await writeFile(abc, 'X:1\nT:two bars\nM:4/4\nL:1/8\nQ:1/4=100\nK:C\nCDEF GABc | c2 G2 E2 C2 |]\n')
    const midi = await abcToMidiFile({ abcPath: abc, midiPath: join(dir, 'two-bars.mid'), logDir: join(dir, 'logs') })
    assert.ok(midi.bytes > 0)

    const { readFile } = await import('node:fs/promises')
    const renderer = new BinaryAudioRenderer({ soundfontPath: soundfont, workRoot: dir })
    const result = await renderer.render({
      midi: new Uint8Array(await readFile(midi.path)),
      want: ['midi-to-audio', 'audio-encode'],
    })
    assert.deepEqual(result.unmet, [])
    assert.deepEqual(
      result.renditions.map((rendition) => rendition.format),
      ['audio-pcm', 'audio-compressed'],
    )
    for (const rendition of result.renditions) {
      assert.ok(rendition.bytes.byteLength > 0, `${rendition.format} came back empty`)
      assert.match(rendition.digest, /^[0-9a-f]{64}$/)
    }
    assert.ok(result.report.durationSeconds > 0, 'the audio has no duration')
    assert.equal(result.report.soundfont, soundfont)
    // the working directory is cleaned up unless asked to be kept
    await assert.rejects(stat(result.report.workDir), /ENOENT/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
