// Ported from miadisabelle/gmtermux tests/midi-file-writer.test.js (b9a8a4a). The writer is
// eventsToMidiBytes; the last test reads the file back with @miadi/orpheus-measure instead of midi-file.
import test from 'node:test'
import assert from 'node:assert/strict'
import { read } from '@miadi/orpheus-measure/midi'
import { eventsToMidiBytes as buildMidiFile, notesToMidiEvents } from '../dist/index.js'

// Writer constants, mirrored here so the test fails loudly if the writer drifts.
const TPQ = 480;
const BPM = 120;
const MS_PER_TICK = (60000 / BPM) / TPQ; // 1.041666... ms
const HEADER_LEN = 14; // MThd + 4-byte length + 6 bytes of header data
const TRACK_HEADER_LEN = 8; // MTrk + 4-byte length
const TRACK_START = HEADER_LEN + TRACK_HEADER_LEN; // 22

function build(events) {
  return Array.from(buildMidiFile(events));
}

function trackOf(out) {
  return out.slice(TRACK_START);
}

function hex(arr) {
  return arr.map((b) => b.toString(16).padStart(2, '0')).join(' ');
}

function readU32(out, at) {
  return ((out[at] << 24) | (out[at + 1] << 16) | (out[at + 2] << 8) | out[at + 3]) >>> 0;
}

function readU16(out, at) {
  return (out[at] << 8) | out[at + 1];
}

const SAMPLE = [
  { type: 'noteOn', note: 60, velocity: 100, time: 0 },
  { type: 'cc', controller: 64, value: 127, time: 1000 },
  { type: 'noteOff', note: 60, velocity: 0, time: 1000 }
];

test('buildMidiFile returns a Uint8Array', () => {
  const out = buildMidiFile(SAMPLE);
  assert.ok(out instanceof Uint8Array, 'expected Uint8Array, got ' + Object.prototype.toString.call(out));
});

test('header chunk is MThd, length 6, format 0, 1 track, division 480', () => {
  const out = build(SAMPLE);

  assert.deepEqual(out.slice(0, 4), [0x4d, 0x54, 0x68, 0x64], 'MThd magic, got ' + hex(out.slice(0, 4)));
  assert.equal(readU32(out, 4), 6, 'header length must be 6');
  assert.equal(readU16(out, 8), 0, 'format must be 0');
  assert.equal(readU16(out, 10), 1, 'track count must be 1');
  assert.equal(readU16(out, 12), TPQ, 'division must be 480 ticks per quarter');
  assert.deepEqual(out.slice(12, 14), [0x01, 0xe0], 'division bytes must be 01 e0');
});

test('MTrk length field equals the actual track byte count', () => {
  const out = build(SAMPLE);

  assert.deepEqual(
    out.slice(HEADER_LEN, HEADER_LEN + 4),
    [0x4d, 0x54, 0x72, 0x6b],
    'MTrk magic, got ' + hex(out.slice(HEADER_LEN, HEADER_LEN + 4))
  );

  const declared = readU32(out, HEADER_LEN + 4);
  const actual = out.length - TRACK_START;
  assert.equal(declared, actual, 'declared track length ' + declared + ' != actual ' + actual);
});

test('tempo meta event FF 51 03 carries 500000 us/beat (120 BPM) at delta 0', () => {
  const track = trackOf(build(SAMPLE));

  assert.deepEqual(
    track.slice(0, 7),
    [0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20],
    'tempo meta, got ' + hex(track.slice(0, 7))
  );

  const usPerBeat = (track[4] << 16) | (track[5] << 8) | track[6];
  assert.equal(usPerBeat, 500000, 'us per beat');
  assert.equal(60000000 / usPerBeat, BPM, 'derived BPM');
});

test('delta times use variable-length encoding across the 127-tick boundary', () => {
  // 1000 ms at 120 BPM = 960 ticks -> needs 2 varlen bytes: 87 40
  const twoByte = trackOf(build([
    { type: 'noteOn', note: 60, velocity: 100, time: 0 },
    { type: 'noteOff', note: 60, velocity: 0, time: 1000 }
  ]));
  const deltaAt = 7 + 4; // after tempo meta (7) and the first event (1 delta + 3 status)
  const encoded = twoByte.slice(deltaAt, deltaAt + 2);

  assert.equal(Math.round(1000 / MS_PER_TICK), 960, 'sanity: 1000 ms is 960 ticks');
  assert.deepEqual(encoded, [0x87, 0x40], 'varlen for delta 960, got ' + hex(encoded));
  assert.ok(encoded[0] & 0x80, 'first varlen byte must set the continuation bit');
  assert.ok(!(encoded[1] & 0x80), 'last varlen byte must clear the continuation bit');
  assert.equal(((encoded[0] & 0x7f) << 7) | encoded[1], 960, 'decoded delta');

  // 100 ms = 96 ticks -> still a single byte, no continuation bit
  const oneByte = trackOf(build([
    { type: 'noteOn', note: 60, velocity: 100, time: 0 },
    { type: 'noteOff', note: 60, velocity: 0, time: 100 }
  ]));
  assert.equal(Math.round(100 / MS_PER_TICK), 96, 'sanity: 100 ms is 96 ticks');
  assert.deepEqual(oneByte.slice(deltaAt, deltaAt + 1), [0x60], 'varlen for delta 96');

  // A delta needing 3 bytes: 20000 ms = 19200 ticks
  const threeByte = trackOf(build([
    { type: 'noteOn', note: 60, velocity: 100, time: 0 },
    { type: 'noteOff', note: 60, velocity: 0, time: 20000 }
  ]));
  const wide = threeByte.slice(deltaAt, deltaAt + 3);
  assert.equal(Math.round(20000 / MS_PER_TICK), 19200, 'sanity: 20000 ms is 19200 ticks');
  assert.deepEqual(wide, [0x81, 0x96, 0x00], 'varlen for delta 19200, got ' + hex(wide));
  assert.equal(
    ((wide[0] & 0x7f) << 14) | ((wide[1] & 0x7f) << 7) | wide[2],
    19200,
    'decoded wide delta'
  );
});

test('CC#64 events are emitted as B0 40 <value>', () => {
  const track = trackOf(build([
    { type: 'cc', controller: 64, value: 127, time: 0 },
    { type: 'cc', controller: 64, value: 0, time: 0 }
  ]));

  assert.deepEqual(track.slice(7, 11), [0x00, 0xb0, 0x40, 0x7f], 'pedal down, got ' + hex(track.slice(7, 11)));
  assert.deepEqual(track.slice(11, 15), [0x00, 0xb0, 0x40, 0x00], 'pedal up, got ' + hex(track.slice(11, 15)));
});

test('note events use 90 for noteOn and 80 ... 00 for noteOff', () => {
  const track = trackOf(build([
    { type: 'noteOn', note: 60, velocity: 100, time: 0 },
    { type: 'noteOff', note: 60, velocity: 0, time: 0 }
  ]));

  assert.deepEqual(track.slice(7, 11), [0x00, 0x90, 0x3c, 0x64], 'noteOn, got ' + hex(track.slice(7, 11)));
  assert.deepEqual(track.slice(11, 15), [0x00, 0x80, 0x3c, 0x00], 'noteOff, got ' + hex(track.slice(11, 15)));
});

test('track ends with the FF 2F 00 end-of-track meta at delta 0', () => {
  const out = build(SAMPLE);
  const tail = out.slice(-4);
  assert.deepEqual(tail, [0x00, 0xff, 0x2f, 0x00], 'end of track, got ' + hex(tail));
});

test('byte-for-byte golden output matches the inline writer it was lifted from', () => {
  const expected = [
    // MThd
    0x4d, 0x54, 0x68, 0x64,
    0x00, 0x00, 0x00, 0x06, // header length 6
    0x00, 0x00,             // format 0
    0x00, 0x01,             // 1 track
    0x01, 0xe0,             // 480 ticks per quarter
    // MTrk, 24 bytes of track data
    0x4d, 0x54, 0x72, 0x6b,
    0x00, 0x00, 0x00, 0x18,
    // delta 0, tempo 500000 us/beat
    0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20,
    // delta 0, noteOn ch0 note 60 vel 100
    0x00, 0x90, 0x3c, 0x64,
    // delta 960, CC#64 value 127
    0x87, 0x40, 0xb0, 0x40, 0x7f,
    // delta 0, noteOff ch0 note 60
    0x00, 0x80, 0x3c, 0x00,
    // delta 0, end of track
    0x00, 0xff, 0x2f, 0x00
  ];

  const actual = build(SAMPLE);
  assert.equal(actual.length, expected.length, 'byte length\n  expected ' + expected.length + '\n  actual   ' + actual.length);
  assert.deepEqual(actual, expected, 'golden bytes\n  expected ' + hex(expected) + '\n  actual   ' + hex(actual));
});

test('empty event list still produces a valid single-track file', () => {
  const out = build([]);
  assert.deepEqual(out.slice(0, 4), [0x4d, 0x54, 0x68, 0x64]);
  assert.equal(readU32(out, HEADER_LEN + 4), out.length - TRACK_START, 'MTrk length');
  assert.deepEqual(trackOf(out), [0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, 0x00, 0xff, 0x2f, 0x00]);
});

test('round trip: a Standard MIDI reader recovers note numbers, velocities, placement and tempo', () => {
  const events = [
    { type: 'noteOn', note: 60, velocity: 100, time: 0 },
    { type: 'noteOn', note: 64, velocity: 90, time: 250 },
    { type: 'cc', controller: 64, value: 127, time: 500 },
    { type: 'noteOff', note: 60, velocity: 0, time: 500 },
    { type: 'noteOn', note: 67, velocity: 80, time: 750 },
    { type: 'noteOff', note: 64, velocity: 0, time: 1000 },
    { type: 'cc', controller: 64, value: 0, time: 1250 },
    { type: 'noteOff', note: 67, velocity: 0, time: 1500 }
  ];

  const parsed = read(buildMidiFile(events), 'round-trip.mid');

  assert.equal(parsed.format, 0, 'format type');
  assert.equal(parsed.nTracks, 1, 'track count');
  assert.equal(parsed.division, TPQ, 'ticks per beat');
  assert.equal(parsed.unclosed, 0, 'every note was closed');
  assert.deepEqual(
    parsed.notes.map((n) => ({ pitch: n.pitch, velocity: n.velocity, startTick: n.startTick, endTick: n.endTick })),
    [
      { pitch: 60, velocity: 100, startTick: 0, endTick: 480 },
      { pitch: 64, velocity: 90, startTick: 240, endTick: 960 },
      { pitch: 67, velocity: 80, startTick: 720, endTick: 1440 }
    ],
    'note ordering and placement survived the round trip'
  );
  assert.deepEqual(parsed.tempos.map((t) => [t.tick, t.usecPerQuarter]), [[0, 500000]], 'tempo at tick 0');
});

// ── options, and the bridge from transcribed notes (gmtermux tests/songbird-capture.test.js) ──

function sung(midi, start, duration) {
  return { midi, start, duration };
}

test('another tempo or resolution changes the header and the ticks, nothing else', () => {
  const out = Array.from(buildMidiFile([{ type: 'noteOn', note: 60, velocity: 100, time: 1000 }], { tpq: 96, bpm: 60 }));
  assert.equal(readU16(out, 12), 96, 'division');
  assert.deepEqual(trackOf(out).slice(0, 7), [0x00, 0xff, 0x51, 0x03, 0x0f, 0x42, 0x40], '1,000,000 us per beat');
  assert.deepEqual(trackOf(out).slice(7, 11), [0x60, 0x90, 60, 100], '1 s at 60 BPM and 96 TPQ is 96 ticks');
  assert.deepEqual(Array.from(buildMidiFile(SAMPLE, { tpq: 0, bpm: -1 })), build(SAMPLE), 'unusable options fall back to the defaults');
});

test('an event earlier than the one before it is written at the same tick', () => {
  const out = trackOf(build([
    { type: 'noteOn', note: 60, velocity: 100, time: 500 },
    { type: 'noteOff', note: 60, velocity: 0, time: 100 }
  ]));
  assert.deepEqual(out.slice(7, 11), [0x83, 0x60, 0x90, 60]);
  assert.deepEqual(out.slice(12, 16), [0x00, 0x80, 60, 0]);
});

test('notesToMidiEvents pairs every note and keeps time order', () => {
  const events = notesToMidiEvents([sung(60, 0, 0.4), sung(64, 0.5, 0.4)]);
  assert.equal(events.length, 4);
  assert.deepEqual(events.map(e => e.type), ['noteOn', 'noteOff', 'noteOn', 'noteOff']);
  assert.deepEqual(events.map(e => e.time), [0, 400, 500, 900]);
  assert.equal(events[0].velocity, 100);
  assert.equal(events[1].velocity, 0);
});

test('notesToMidiEvents releases before the next note begins on a tie', () => {
  const events = notesToMidiEvents([sung(60, 0, 0.5), sung(62, 0.5, 0.3)]);
  const atHalfSecond = events.filter(e => e.time === 500);
  assert.deepEqual(atHalfSecond.map(e => e.type), ['noteOff', 'noteOn']);
});

test('notesToMidiEvents floors a duration at 20 ms and skips unusable pitches', () => {
  const events = notesToMidiEvents([
    sung(60, 0, 0),
    { midi: 200, start: 1, duration: 0.4 },
    { midi: NaN, start: 2, duration: 0.4 }
  ]);
  assert.equal(events.length, 2);
  assert.equal(events[1].time - events[0].time, 20);
});

// Review of c7fb2a38, F3: a tempo or a gap a file cannot hold is refused, never written unreadable.
test('a tempo or a gap a MIDI file cannot hold is a RangeError', () => {
  const off = (time) => [{ type: 'noteOn', note: 60, velocity: 100, time: 0 }, { type: 'noteOff', note: 60, time }]
  assert.throws(() => buildMidiFile(off(10000), { bpm: 2 }), RangeError)
  assert.throws(() => buildMidiFile(off(10000), { bpm: 1e9 }), RangeError)
  assert.throws(() => buildMidiFile(off(30 * 60 * 1000), { tpq: 32767, bpm: 300 }), RangeError)
  assert.doesNotThrow(() => buildMidiFile(off(30 * 60 * 1000)))
})

test('every event reads back at its time at a tempo whose beat is not a whole microsecond', () => {
  const parsed = read(buildMidiFile([{ type: 'noteOn', note: 60, velocity: 100, time: 0 }, { type: 'noteOff', note: 60, time: 10000 }], { bpm: 92 }))
  const usPerBeat = parsed.tempos[0].usecPerQuarter
  const seconds = (parsed.notes[0].endTick * usPerBeat) / 1e6 / parsed.division
  assert.ok(Math.abs(seconds - 10) < 0.001, `the note-off reads at ${seconds} s`)
})
