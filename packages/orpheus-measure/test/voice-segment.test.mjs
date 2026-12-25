// Moved from miadisabelle/gmtermux tests/nyro-segment.test.js (b9a8a4a) with the code, unchanged but for the import.
import test from 'node:test'
import assert from 'node:assert/strict'
import { segmentNotes } from '../dist/voice.js'

// The offline pipeline analyses one frame every `hopSize` samples, so consecutive
// frame times are one hop apart. These tests use a clean 46 ms hop — close to the
// real 2048 @ 44100 (46.44 ms) — so every expected duration is a plain multiple of it.
// One test at the bottom uses the true spacing to pin the real-world numbers.
const HOP = 0.046;
const MIN_DURATION = 0.05; // segmentNotes default

function at(i) {
  return Math.round(i * HOP * 1000) / 1000;
}

// A voiced frame at index `i` on the hop grid
function voiced(i, midi, hz, noteName) {
  return { time: at(i), hz: hz, midi: midi, noteName: noteName || 'X' };
}

// A silent frame — what analyzePitch() pushes when RMS is below the threshold
function silent(i) {
  return { time: at(i), hz: -1 };
}

// `n` voiced frames of the same pitch, starting at index `from`
function held(from, n, midi, hz) {
  const frames = [];
  for (let i = 0; i < n; i++) frames.push(voiced(from + i, midi, hz || 220));
  return frames;
}

test('a held pitch becomes one note spanning every frame it occupied', () => {
  // 6 frames of A3 — the note sounded for 6 hops, not 5
  const notes = segmentNotes(held(0, 6, 57));

  assert.equal(notes.length, 1, 'one note');
  assert.equal(notes[0].midi, 57, 'midi');
  assert.equal(notes[0].start, 0, 'start');
  assert.equal(notes[0].duration, 0.276, '6 frames x 46 ms = 276 ms, not 230 ms');
  assert.equal(notes[0].end, 0.276, 'end is start + duration');
});

test('consecutive notes tile the timeline without a gap', () => {
  const notes = segmentNotes(held(0, 4, 60).concat(held(4, 4, 62)));

  assert.equal(notes.length, 2, 'two notes');
  assert.equal(notes[0].duration, 0.184, 'first note: 4 frames x 46 ms');
  assert.equal(notes[1].duration, 0.184, 'second note: 4 frames x 46 ms');
  assert.equal(notes[0].end, notes[1].start, 'the first note ends where the second begins');
  assert.equal(notes[1].end, 0.368, 'the pair covers the whole 8-frame span');
});

test('a one-frame blip is dropped, and does not eat its neighbours', () => {
  // A single stray frame of a different pitch between two sustained notes.
  // One frame is 46 ms, under the 50 ms minDuration.
  const frames = held(0, 4, 60).concat([voiced(4, 71, 990)], held(5, 4, 60));
  const notes = segmentNotes(frames);

  assert.equal(notes.length, 2, 'the blip is dropped, the two neighbours survive');
  assert.deepEqual(notes.map((n) => n.midi), [60, 60], 'no note carries the blip pitch');
  assert.equal(notes[0].duration, 0.184, 'the note before the blip keeps its own length');
  assert.equal(notes[1].start, 0.23, 'the note after the blip starts on its own first frame');
  assert.equal(notes[1].duration, 0.184, 'the note after the blip keeps its own length');
});

test('two frames is the shortest note that survives minDuration', () => {
  const oneFrame = segmentNotes([voiced(0, 60, 262)]);
  assert.equal(oneFrame.length, 0, '46 ms is under the 50 ms floor');

  const twoFrames = segmentNotes(held(0, 2, 60));
  assert.equal(twoFrames.length, 1, '92 ms clears the floor');
  assert.equal(twoFrames[0].duration, 0.092, 'the effective minimum note is two hops');
});

test('minDuration is honoured against the true duration, not a truncated one', () => {
  // 3 frames = 138 ms. A 150 ms floor must drop it; a 130 ms floor must keep it.
  assert.equal(segmentNotes(held(0, 3, 60), { minDuration: 0.15 }).length, 0, 'dropped under a 150 ms floor');

  const kept = segmentNotes(held(0, 3, 60), { minDuration: 0.13 });
  assert.equal(kept.length, 1, 'kept under a 130 ms floor');
  assert.equal(kept[0].duration, 0.138, 'duration');
});

test('silence between two identical pitches yields two notes, not one', () => {
  // The spec case: singing the same note twice with a breath between them.
  const frames = held(0, 3, 60).concat([silent(3)], held(4, 3, 60));
  const notes = segmentNotes(frames);

  assert.equal(notes.length, 2, 'the breath separates them');
  assert.deepEqual(notes.map((n) => n.midi), [60, 60], 'both are the same pitch');
  assert.equal(notes[0].duration, 0.138, 'first note: 3 frames');
  assert.equal(notes[1].duration, 0.138, 'second note: 3 frames');
});

test('a note ends where the silence starts, and does not stretch across it', () => {
  const frames = held(0, 3, 60).concat([silent(3), silent(4), silent(5)], held(6, 3, 60));
  const notes = segmentNotes(frames);

  assert.equal(notes.length, 2, 'two notes');
  assert.equal(notes[0].end, 0.138, 'the first note ends at the first silent frame');
  assert.equal(notes[1].start, 0.276, 'the second note starts at its own first voiced frame');
  assert.equal(
    Math.round((notes[1].start - notes[0].end) * 1000) / 1000,
    0.138,
    'the 3 silent frames are left as a gap, not absorbed'
  );
});

test('hzMean averages only the frames inside the note', () => {
  const frames = [
    voiced(0, 69, 438),
    voiced(1, 69, 440),
    voiced(2, 69, 442),
    voiced(3, 71, 990) // a different pitch: must not pull the mean
  ];
  const notes = segmentNotes(frames, { minDuration: 0.04 });

  assert.equal(notes.length, 2, 'two notes');
  assert.equal(notes[0].hzMean, 440, 'mean of 438, 440, 442');
  assert.equal(notes[1].hzMean, 990, 'the single-frame note keeps its own hz');
});

test('noteName travels with the note', () => {
  const frames = [voiced(0, 69, 440, 'A4'), voiced(1, 69, 441, 'A4')];
  const notes = segmentNotes(frames);

  assert.equal(notes[0].noteName, 'A4', 'name of the frame that started the note');
});

test('real pipeline spacing (2048 @ 44100) gives the true span', () => {
  // analyzePitch rounds frame times to the millisecond, so the spacing jitters
  // between 46 and 47 ms; the hop is derived from the whole span, not one gap.
  const sr = 44100;
  const hopSize = 2048;
  const frames = [];
  for (let i = 0; i < 11; i++) {
    frames.push({ time: Math.round((i * hopSize / sr) * 1000) / 1000, hz: 220, midi: 57, noteName: 'A3' });
  }
  assert.deepEqual(
    frames.map((f) => f.time),
    [0, 0.046, 0.093, 0.139, 0.186, 0.232, 0.279, 0.325, 0.372, 0.418, 0.464],
    'sanity: the frame grid the pipeline actually produces'
  );

  const notes = segmentNotes(frames);
  assert.equal(notes.length, 1, 'one note');
  assert.equal(notes[0].duration, 0.51, '11 frames x 46.44 ms = 511 ms (the old code said 464 ms)');

  // The same grid, but only the first three frames are voiced — the shortest note
  // the handoff worked through by hand.
  const shortNote = frames.map((f, i) => (i < 3 ? f : { time: f.time, hz: -1 }));
  const three = segmentNotes(shortNote);
  assert.equal(three.length, 1, 'one short note');
  assert.equal(three[0].duration, 0.139, '3 frames = 139 ms (the old code said 93 ms)');
});

test('frameDuration overrides the spacing derived from the frames', () => {
  const notes = segmentNotes(held(0, 4, 60), { frameDuration: 0.01 });

  assert.equal(notes[0].duration, 0.148, '3 gaps of 46 ms plus one 10 ms hop');
});

test('an empty or single-frame list yields no notes', () => {
  assert.deepEqual(segmentNotes([]), [], 'no frames');
  assert.deepEqual(segmentNotes([silent(0), silent(1)]), [], 'only silence');
  assert.deepEqual(segmentNotes([voiced(0, 60, 262)]), [], 'one frame gives no spacing to measure');
});
