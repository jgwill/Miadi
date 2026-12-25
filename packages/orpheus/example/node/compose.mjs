#!/usr/bin/env node
/**
 * `@miadi/orpheus` composing a piece that has nothing to do with Chaosophia.
 *
 * This is the proof the library is not hard-wired to the four Ava8 glyphs. The
 * cosmology below — The Harbour Cycle — is invented here, in this file: its own
 * ids, names, note sequences, ABC tunes and instruments. `loadMusicData()`
 * installs it, and from that moment every accessor in the package reads it
 * instead of spiral/puzzle/feather/crystal.
 *
 * Run:  node example/node/compose.mjs [outdir]
 * Exit: 0 when the ABC, the MIDI and the SVG were all written and the MIDI is a
 *       real Standard MIDI File; non-zero, loudly, otherwise.
 */

import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'

import {
  abcBodyToNotes,
  buildSymphony,
  getGlyph,
  glyphIds,
  instrumentMidiProgram,
  loadMusicData,
  notesToMidiBytes,
  parseAbcHeaders,
  renderScoreToSvgString,
  symphonyDurationBeats,
  symphonyToAbc,
  validateAbc,
} from '@miadi/orpheus'

/**
 * One melody, written once.
 *
 * A glyph carries the tune twice: as ABC text for the score and as a `notes`
 * array for MIDI. Before `abcBodyToNotes` (core 0.2.0) nothing checked that the
 * two agreed — you could transpose the ABC and the exported MIDI would keep
 * playing the old pitches, silently, forever. Here the ABC is the source and
 * `notes` is derived from it, so they cannot drift.
 */
function glyphFromAbc(glyph) {
  const specs = abcBodyToNotes(glyph.abcNotation)
  return {
    ...glyph,
    notes: specs.filter((spec) => !spec.rest).map((spec) => (Array.isArray(spec.pitch) ? spec.pitch[0] : spec.pitch)),
  }
}

/** An original cosmology: three glyphs, two instruments, no Ava8 anywhere. */
const harbourCycle = {
  glyphs: {
    lantern: glyphFromAbc({
      id: 'lantern',
      name: 'The Lantern Keeps Watch',
      emoji: '🏮',
      color: '#e8a33d',
      description: 'A held light on a wet pier, counting the hours in threes.',
      abcNotation: 'X:1\nT:The Lantern Keeps Watch\nM:3/4\nL:1/8\nK:F\nF2A2c2|A2F2C4|',
    }),
    tideline: glyphFromAbc({
      id: 'tideline',
      name: 'The Tideline Answers',
      emoji: '🌊',
      color: '#2f7f96',
      description: 'The water writes a line, erases it, writes it again.',
      abcNotation: 'X:1\nT:The Tideline Answers\nM:4/4\nL:1/8\nK:Bb\nB,2D2F2B2|F2D2B,4|',
    }),
    kestrel: glyphFromAbc({
      id: 'kestrel',
      name: 'The Kestrel Circles',
      emoji: '🪁',
      color: '#6b4f9e',
      description: 'Six beats to a turn, and the turn never quite closes.',
      abcNotation: 'X:1\nT:The Kestrel Circles\nM:6/8\nL:1/8\nK:Em\nE2G2B2e2|B2G2E4|',
    }),
  },
  instruments: {
    glass: {
      id: 'glass',
      name: 'Harbour Glass',
      icon: '🫙',
      description: 'A rim-struck tone with a long tail.',
      oscillatorType: 'sine',
      envelope: { attack: 0.02, decay: 0.4, sustain: 0.3, release: 1.6 },
    },
    reed: {
      id: 'reed',
      name: 'Salt Reed',
      icon: '🎋',
      description: 'Thin and buzzing, the way a reed is when it is damp.',
      oscillatorType: 'sawtooth',
      envelope: { attack: 0.08, decay: 0.2, sustain: 0.6, release: 0.5 },
      effects: { filter: { type: 'lowpass', frequency: 1400, Q: 3 } },
    },
  },
  glyphInstrumentSettings: {
    lantern: { oscillatorType: 'sine', envelope: { attack: 0.02, decay: 0.4, sustain: 0.3, release: 1.6 } },
    tideline: { oscillatorType: 'triangle' },
    kestrel: { oscillatorType: 'sawtooth', effects: { filter: { type: 'lowpass', frequency: 1400, Q: 3 } } },
  },
}

function fail(message) {
  process.stderr.write(`compose: ${message}\n`)
  process.exit(1)
}

const outDir = resolve(process.argv[2] ?? fileURLToPath(new URL('./out', import.meta.url)))

// 1. Swap the cosmology. Everything below reads the new one.
loadMusicData(harbourCycle)

const ids = glyphIds()
if (ids.join(',') !== 'lantern,tideline,kestrel') {
  fail(`loadMusicData did not take: glyphIds() is ${JSON.stringify(ids)}`)
}
if (ids.includes('spiral')) fail('a Chaosophia glyph survived the swap')

// 2. Compose. `buildSymphony` with no glyph list uses every glyph it can see.
const symphony = buildSymphony({ title: 'The Harbour Cycle', tempo: 96, instrumentId: 'glass' })
const abc = symphonyToAbc(symphony)

const verdict = validateAbc(abc)
if (!verdict.valid) fail(`the composed ABC is invalid: ${verdict.errors.join('; ')}`)

const headers = parseAbcHeaders(abc)
if (headers.title !== 'The Harbour Cycle — The Lantern Keeps Watch') {
  fail(`unexpected first movement title: ${headers.title}`)
}

// 3. Render the whole cycle as one MIDI track, movement after movement.
//
// The note specs are transcribed from the same ABC the score is engraved from,
// so the MIDI carries the tune's real rhythm — `C2` is a quarter note, `C4` a
// half — instead of flattening every pitch to one global duration.
//
// `notesToMidiBytes` is async as of `@miadi/ava8-core@0.2.0`: `midi-writer-js`
// is pure CommonJS and now arrives through a dynamic `import()` inside this one
// function, which is what lets a browser import the package at all.
const notes = symphony.movements.flatMap((movement) => abcBodyToNotes(getGlyph(movement.glyph).abcNotation))
const midi = await notesToMidiBytes(notes, { tempo: 96, program: instrumentMidiProgram('sawtooth') })

// 4. Engrave the opening movement. This is the abcjs layer, headless, under node.
const svg = await renderScoreToSvgString(getGlyph('lantern').abcNotation)

await mkdir(outDir, { recursive: true })
const abcPath = resolve(outDir, 'harbour-cycle.abc')
const midiPath = resolve(outDir, 'harbour-cycle.mid')
const svgPath = resolve(outDir, 'harbour-cycle.svg')

await writeFile(abcPath, abc, 'utf8')
await writeFile(midiPath, midi)
await writeFile(svgPath, svg, 'utf8')

// 5. Verify what actually landed on disk, not what we meant to write.
const magic = Buffer.from(midi.subarray(0, 4)).toString('latin1')
if (magic !== 'MThd') {
  fail(`${midiPath} does not start with MThd — it is not a MIDI file (got ${JSON.stringify(magic)})`)
}
if (midi.byteLength < 32) fail(`${midiPath} is only ${midi.byteLength} bytes; that cannot hold ${notes.length} notes`)
if (!svg.startsWith('<svg')) fail(`${svgPath} is not an SVG`)

process.stdout.write(
  [
    `cosmology  ${ids.join(', ')}`,
    `symphony   ${symphony.movements.length} movements, ${symphonyDurationBeats(symphony)} beats`,
    `abc        ${abcPath} (${abc.length} chars)`,
    `midi       ${midiPath} (${midi.byteLength} bytes, MThd)`,
    `svg        ${svgPath} (${svg.length} chars)`,
    '',
  ].join('\n'),
)
