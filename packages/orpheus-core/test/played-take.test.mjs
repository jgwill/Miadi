// What a person plays becomes a take and a MIDI file, with invented notes. The rules come from the Playground page of
// miadisabelle/gmtermux (web/pixel/views/playground.js). The file is read back with @miadi/orpheus-measure.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { read, tickToSeconds } from '@miadi/orpheus-measure/midi'
import { PLAYED_FREELY, chordName, createPlaying, eventsToMidiBytes, parseChordSymbol, readMidiMessage, startTake, takeToMidiBytes } from '../dist/index.js'
import * as alone from '../dist/played-take.js'

const on = (note, velocity = 100) => ({ type: 'noteOn', note, velocity })
const off = (note) => ({ type: 'noteOff', note })
const pedal = (value) => ({ type: 'pedal', value })

// ── what comes from the cable ──

test('a MIDI message is what the person did', () => {
  assert.deepEqual(readMidiMessage([0x90, 60, 87]), on(60, 87))
  assert.deepEqual(readMidiMessage(Uint8Array.of(0x93, 61, 1)), on(61, 1), 'on any channel')
  assert.deepEqual(readMidiMessage([0x80, 60, 64]), off(60))
  assert.deepEqual(readMidiMessage([0x90, 60, 0]), off(60), 'many keyboards release a key with a press of velocity 0')
  assert.deepEqual(readMidiMessage([0xb0, 64, 127]), pedal(127))
})

test('what a take does not keep is null', () => {
  for (const [what, data] of Object.entries({
    clock: [0xf8], 'active sensing': [0xfe], 'system exclusive': [0xf0, 0x7e, 0x7f, 0xf7], 'pitch bend': [0xe0, 0, 64], 'modulation wheel': [0xb0, 1, 90],
    'program change': [0xc0, 5], 'cut short': [0x90, 60], nothing: [],
  })) assert.equal(readMidiMessage(data), null, what)
})

// ── what sounds ──

test('a released note stops, and with the pedal down it goes on until the pedal is raised', () => {
  const playing = createPlaying()
  assert.deepEqual(playing.take(on(60)), { start: { note: 60, velocity: 100 }, stop: [] })
  assert.deepEqual(playing.take(off(60)), { start: null, stop: [60] })
  playing.take(pedal(127)); playing.take(on(64)); playing.take(on(60))
  assert.deepEqual(playing.take(off(64)).stop, [])
  assert.deepEqual([playing.held, playing.sounding, playing.pedal], [[60], [60, 64], true])
  assert.deepEqual(playing.take(pedal(0)).stop, [64], 'a key that is still down keeps its note')
  assert.deepEqual(playing.sounding, [60])
})

test('a note pressed again while it sounds is ended first, and a release nobody pressed changes nothing', () => {
  const playing = createPlaying()
  playing.take(pedal(64)); playing.take(on(60)); playing.take(off(60))
  assert.deepEqual(playing.take(on(60, 40)), { start: { note: 60, velocity: 40 }, stop: [60] })
  assert.deepEqual(playing.take(off(72)), { start: null, stop: [] })
})

test('silence ends everything, the pedal too', () => {
  const playing = createPlaying()
  playing.take(pedal(127)); playing.take(on(67)); playing.take(on(60)); playing.take(off(60))
  assert.deepEqual(playing.silence(), [60, 67])
  assert.deepEqual([playing.held, playing.sounding, playing.pedal], [[], [], false])
})

// ── the take ──

test('a take begins with its first note, whatever the clock says', () => {
  const take = startTake()
  assert.equal(take.msAt(99_000), 0, 'nothing was played yet')
  take.add(on(60, 80), 100_000); take.add(off(60), 100_500); take.add(on(62, 90), 100_500)
  assert.deepEqual([take.notes, take.msAt(100_750)], [2, 750])
  take.add(off(62), 101_000)
  assert.deepEqual(take.end(140_000), {
    events: [
      { type: 'noteOn', note: 60, velocity: 80, time: 0 }, { type: 'noteOff', note: 60, velocity: 0, time: 500 },
      { type: 'noteOn', note: 62, velocity: 90, time: 500 }, { type: 'noteOff', note: 62, velocity: 0, time: 1000 },
    ], notes: 2, ms: 1000,
  }, 'the silence before the touch that ended it is not in it')
})

test('a note still held when the take ends is ended there, and the pedal is raised', () => {
  const take = startTake()
  take.add(on(60), 0); take.add(pedal(100), 100); take.add(on(64), 200)
  const { events, ms } = take.end(900)
  assert.deepEqual(events.slice(3), [
    { type: 'noteOff', note: 60, velocity: 0, time: 900 }, { type: 'noteOff', note: 64, velocity: 0, time: 900 }, { type: 'cc', controller: 64, value: 0, time: 900 },
  ])
  assert.equal(ms, 900)
})

test('a pedal that was down before the first note is in the file from its start', () => {
  const given = startTake(127), moved = startTake()
  moved.add(pedal(127), 40)
  for (const take of [given, moved]) {
    take.add(on(60), 50)
    assert.deepEqual(take.end(60).events[0], { type: 'cc', controller: 64, value: 127, time: 0 })
  }
  const raised = startTake(127)
  raised.add(pedal(0), 10); raised.add(on(60), 20); raised.add(off(60), 30)
  assert.equal(raised.end(40).events.some((event) => event.type === 'cc'), false, 'raised again before the first note')
})

test('a key pressed before the take leaves no release in it', () => {
  const take = startTake()
  take.add(off(48), 0); take.add(on(60), 10); take.add(off(48), 20); take.add(off(60), 30)
  assert.deepEqual(take.end(40).events.map((event) => event.note), [60, 60])
})

test('the same note from the screen and from the cable is two notes, one after the other', () => {
  const take = startTake()
  take.add(on(60), 0); take.add(on(60), 300); take.add(off(60), 600)
  assert.deepEqual(take.end(700).events.map(({ type, time }) => `${type} ${time}`), ['noteOn 0', 'noteOff 300', 'noteOn 300', 'noteOff 600'])
})

test('a clock that goes back or is no number never puts an event before the one that came first', () => {
  const take = startTake()
  take.add(on(60), 1000); take.add(off(60), 1400); take.add(on(62), 1390); take.add(off(62), Number.NaN)
  const times = take.end(1500).events.map((event) => event.time)
  assert.deepEqual(times, [0, 400, 400, 400])
})

test('a take with no note is none', () => {
  const take = startTake()
  take.add(pedal(127), 0); take.add(off(60), 10)
  assert.equal(take.end(20), null)
})

test('a take asked for twice is the same take', () => {
  const take = startTake()
  take.add(on(60), 0)
  assert.deepEqual(take.end(500), take.end(500))
})

// ── the file ──

test('the file read back holds the notes as they were played', () => {
  const take = startTake()
  for (const [event, at] of [[on(60, 64), 0], [on(64, 72), 12], [on(67, 99), 25], [off(60), 800], [off(64), 810], [off(67), 820], [on(72, 110), 1337], [off(72), 2000]]) take.add(event, at)
  const midi = read(takeToMidiBytes(take.end(2500), { name: 'Keyboard' }), 'take.mid')
  assert.deepEqual(midi.notes.map(({ pitch, velocity }) => [pitch, velocity]), [[60, 64], [64, 72], [67, 99], [72, 110]])
  const seconds = (tick) => tickToSeconds(tick, midi.division, midi.tempos)
  const last = midi.notes.at(-1)
  assert.ok(Math.abs(seconds(last.startTick) - 1.337) < 0.0011 && Math.abs(seconds(last.endTick) - 2) < 0.0011, 'within one tick of where they were played')
})

test('the file says that its tempo is nobody\'s, and its name', () => {
  const take = startTake()
  take.add(on(60), 0)
  const text = Buffer.from(takeToMidiBytes(take.end(100), { name: 'Ada at the piano' })).toString('latin1')
  assert.ok(text.includes(PLAYED_FREELY) && text.includes('Ada at the piano'))
})

test('a name and a text are written in UTF-8 on one line, and without them the bytes are the prototype\'s', () => {
  const events = [{ type: 'noteOn', note: 60, velocity: 100, time: 0 }, { type: 'noteOff', note: 60, time: 500 }]
  const bytes = Buffer.from(eventsToMidiBytes(events, { name: 'Été\n\u0000 100 %', text: '♪\ud800' }))
  const wanted = Buffer.from('Été 100 %', 'utf8')
  assert.deepEqual(bytes.subarray(22, 26 + wanted.length), Buffer.concat([Buffer.from([0, 0xff, 0x03, wanted.length]), wanted]))
  assert.ok(bytes.includes(Buffer.from('♪?', 'utf8')))
  assert.equal(read(new Uint8Array(bytes)).notes.length, 1)
  assert.deepEqual(eventsToMidiBytes(events, { name: ' \n', text: '' }), eventsToMidiBytes(events))
  const long = eventsToMidiBytes(events, { text: 'a'.repeat(300) })
  assert.equal(read(long).notes.length, 1, 'a text longer than one byte of length can say')
})

// ── the name of what is held ──

test('held notes have the name of their chord, its lowest note the root when it can be', () => {
  for (const [name, ...notes] of [
    ['C', 60, 64, 67], ['Am', 57, 60, 64], ['C/E', 52, 60, 67], ['C6', 48, 60, 64, 67, 69], ['Am7', 57, 60, 64, 67], ['D#m7b5', 63, 66, 69, 73],
    ['G7', 55, 59, 62, 65], ['C9', 48, 64, 67, 70, 74], ['Cadd9', 60, 64, 67, 74], ['Csus2', 60, 62, 67], ['Gsus4', 55, 60, 62], ['C5', 48, 55, 60], ['C#dim7', 61, 64, 67, 70],
  ]) assert.equal(chordName(notes), name, notes.join(' '))
})

test('no name is given when it would leave a note out', () => {
  for (const notes of [[], [60], [60, 72], [60, 61], [60, 64, 67, 71, 78], [60, 61, 62, 63]]) assert.equal(chordName(notes), null, notes.join(' '))
})

test('a name read back as pitches is the same chord, for every root and quality', () => {
  for (const root of ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']) {
    for (const quality of ['', 'm', 'dim', 'aug', 'sus2', 'sus4', '5', '7', '7sus2', '7sus4', 'maj7', 'm7', 'mMaj7', 'm7b5', 'dim7', '6', 'm6', 'add9', 'madd9', '9', 'm9', 'maj9']) {
      assert.equal(chordName(parseChordSymbol(root + quality).notes), root + quality)
    }
  }
})

// ── for a page with no bundler ──

test('the entry alone holds what a page needs, and each file it loads is one of this package\'s', () => {
  for (const name of ['readMidiMessage', 'createPlaying', 'startTake', 'takeToMidiBytes', 'chordName', 'midiNumberToNote']) assert.equal(typeof alone[name], 'function', name)
  const seen = new Set(), wanted = ['played-take.js']
  while (wanted.length) {
    const file = wanted.pop()
    if (seen.has(file)) continue
    seen.add(file)
    for (const [, from] of readFileSync(new URL(`../dist/${file}`, import.meta.url), 'utf8').matchAll(/^(?:import|export)[^'"]*?from ['"]([^'"]+)['"]/gm)) {
      assert.match(from, /^\.\/[a-z-]+\.js$/, `${file} loads ${from}`)
      wanted.push(from.slice(2))
    }
  }
  assert.deepEqual([...seen].sort(), ['abc-craft.js', 'chords.js', 'errors.js', 'midi-events.js', 'notes.js', 'played-take.js'])
})
