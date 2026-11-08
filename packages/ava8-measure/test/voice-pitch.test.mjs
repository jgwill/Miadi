// Moved from miadisabelle/gmtermux tests/nyro-pitch.test.js (b9a8a4a) with the code. detectPitch is
// yinPitch here; the bodies are unchanged. The last test replaces the browser-global check.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { yinPitch as detectPitch, hzToNote, NOTE_NAMES } from '../dist/voice.js'
import { voice } from '../dist/index.js'

// The pipeline's own defaults, mirrored here so the test fails loudly if they drift.
const SAMPLE_RATE = 44100;
const BUFFER_SIZE = 4096;

function sine(hz, opts) {
  const o = opts || {};
  const sampleRate = o.sampleRate || SAMPLE_RATE;
  const length = o.length || BUFFER_SIZE;
  const amplitude = o.amplitude === undefined ? 0.5 : o.amplitude;
  const phase = o.phase || 0;
  const buffer = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    buffer[i] = amplitude * Math.sin(2 * Math.PI * hz * (i / sampleRate) + phase);
  }
  return buffer;
}

function centsBetween(a, b) {
  return 1200 * Math.log2(a / b);
}

test('a pure sine is detected within a cent, across the sung range', () => {
  // Roughly the range a voice covers: low male through high female.
  [98, 130.81, 220, 261.63, 440, 587.33, 880].forEach((hz) => {
    const detected = detectPitch(sine(hz), SAMPLE_RATE);
    const error = Math.abs(centsBetween(detected, hz));
    assert.ok(
      error < 1,
      hz + ' Hz: detected ' + detected.toFixed(3) + ' Hz, off by ' + error.toFixed(3) + ' cents'
    );
  });
});

test('detection does not depend on where in the cycle the buffer starts', () => {
  const reference = detectPitch(sine(440), SAMPLE_RATE);
  const shifted = detectPitch(sine(440, { phase: Math.PI / 3 }), SAMPLE_RATE);

  assert.ok(
    Math.abs(centsBetween(shifted, reference)) < 1,
    'phase-shifted buffer gave ' + shifted.toFixed(3) + ' vs ' + reference.toFixed(3)
  );
});

test('a quiet signal is detected at the same pitch as a loud one', () => {
  // detectPitch has no level gate of its own — silence is filtered upstream by RMS.
  const loud = detectPitch(sine(220, { amplitude: 0.9 }), SAMPLE_RATE);
  const quiet = detectPitch(sine(220, { amplitude: 0.02 }), SAMPLE_RATE);

  assert.ok(Math.abs(centsBetween(quiet, loud)) < 1, 'quiet ' + quiet + ' vs loud ' + loud);
});

test('the fundamental wins over its harmonics', () => {
  // A sung vowel is not a sine — the second and third harmonics are often louder
  // than the fundamental, and YIN is chosen precisely because it survives that.
  const fundamental = 146.83; // D3
  const buffer = new Float32Array(BUFFER_SIZE);
  for (let i = 0; i < BUFFER_SIZE; i++) {
    const t = i / SAMPLE_RATE;
    buffer[i] =
      0.3 * Math.sin(2 * Math.PI * fundamental * t) +
      0.5 * Math.sin(2 * Math.PI * fundamental * 2 * t) +
      0.4 * Math.sin(2 * Math.PI * fundamental * 3 * t);
  }

  const detected = detectPitch(buffer, SAMPLE_RATE);
  const error = Math.abs(centsBetween(detected, fundamental));
  assert.ok(error < 5, 'detected ' + detected.toFixed(2) + ' Hz, off by ' + error.toFixed(2) + ' cents');
});

test('a silent buffer reports no pitch', () => {
  assert.equal(detectPitch(new Float32Array(BUFFER_SIZE), SAMPLE_RATE), -1, 'digital silence');
});

test('hzToNote names A440 as A4, midi 69, dead in tune', () => {
  assert.deepEqual(hzToNote(440), { midi: 69, noteIndex: 9, name: 'A4', octave: 4, cents: 0 });
});

test('hzToNote carries the octave in the name, unlike the live page display', () => {
  // segment.js copies this string straight into every note event, so the shape matters.
  assert.equal(hzToNote(261.6256).name, 'C4', 'middle C');
  assert.equal(hzToNote(16.3516).name, 'C0', 'the bottom of the octave numbering');
  assert.equal(hzToNote(8.1758).name, 'C-1', 'midi 0 is C-1');
});

test('hzToNote reports how far off the note the pitch is', () => {
  const flat = hzToNote(440 * Math.pow(2, -30 / 1200));
  assert.equal(flat.midi, 69, 'still A4');
  assert.equal(flat.cents, -30, '30 cents flat');

  const sharp = hzToNote(440 * Math.pow(2, 30 / 1200));
  assert.equal(sharp.midi, 69, 'still A4');
  assert.equal(sharp.cents, 30, '30 cents sharp');
});

test('hzToNote flips to the next semitone past the halfway point', () => {
  const justUnder = hzToNote(440 * Math.pow(2, 49 / 1200));
  assert.equal(justUnder.midi, 69, '49 cents sharp is still A4');
  assert.equal(justUnder.cents, 49, 'and says so');

  const justOver = hzToNote(440 * Math.pow(2, 51 / 1200));
  assert.equal(justOver.midi, 70, '51 cents sharp reads as A#4');
  assert.equal(justOver.name, 'A#4', 'named as the sharp');
  assert.equal(justOver.cents, -49, 'reported as flat of the note above');
});

test('hzToNote refuses a frequency that is not a frequency', () => {
  assert.equal(hzToNote(0), null, 'zero');
  assert.equal(hzToNote(-1), null, 'the -1 detectPitch returns when it finds nothing');
});

test('every semitone maps to its own name and back', () => {
  // Walk an octave from C4 and check each midi number, name and pitch class line up.
  for (let semitone = 0; semitone < 12; semitone++) {
    const hz = 440 * Math.pow(2, (60 + semitone - 69) / 12);
    const note = hzToNote(hz);
    assert.equal(note.midi, 60 + semitone, 'midi at semitone ' + semitone);
    assert.equal(note.noteIndex, semitone, 'pitch class at semitone ' + semitone);
    assert.equal(note.name, NOTE_NAMES[semitone] + '4', 'name at semitone ' + semitone);
    assert.equal(note.cents, 0, 'exactly in tune at semitone ' + semitone);
  }
});

test('detectPitch feeds hzToNote: a sung A3 arrives as A3', () => {
  const note = hzToNote(detectPitch(sine(220), SAMPLE_RATE));

  assert.equal(note.name, 'A3', 'name');
  assert.equal(note.midi, 57, 'midi');
  assert.ok(Math.abs(note.cents) <= 1, 'within a cent, got ' + note.cents);
});


test('the pitch detector imports nothing and touches no Node global, so a browser runs it', async () => {
  const source = await readFile(fileURLToPath(new URL('../dist/voice.js', import.meta.url)), 'utf8')
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
  assert.doesNotMatch(code, /^\s*import\s/m, 'no import at all')
  for (const name of ['process', 'require', 'Buffer', '__dirname']) {
    assert.doesNotMatch(code, new RegExp(`\\b${name}\\b`), name)
  }
  assert.equal(voice.yinPitch, detectPitch, 'the same function under the voice namespace')
  assert.deepEqual(Array.from(voice.NOTE_NAMES), NOTE_NAMES)
});

// Review of c7fb2a38, F2: a step that is not a positive whole number never ends, so it is refused.
test('pitchFrames refuses a window or a step that is not a whole positive number of samples', () => {
  const second = new Float32Array(44100)
  for (const hopSize of [-2048, 0.001, 1.5]) assert.throws(() => voice.pitchFrames(second, 44100, { hopSize }), RangeError, `hop ${hopSize}`)
  for (const bufferSize of [-4096, 1, 100.5]) assert.throws(() => voice.pitchFrames(second, 44100, { bufferSize }), RangeError, `buffer ${bufferSize}`)
  assert.equal(voice.pitchFrames(second, 44100, { hopSize: 0 }).length, voice.pitchFrames(second, 44100).length, '0 is the default, as in nyro')
})
