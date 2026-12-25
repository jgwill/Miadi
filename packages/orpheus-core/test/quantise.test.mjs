// Ported from miadisabelle/gmtermux tests/note-quantiser.test.js (b9a8a4a), unchanged but for the import.
import test from 'node:test'
import assert from 'node:assert/strict'
import { quantiseNotes, gridSeconds } from '../dist/index.js'

// 120 BPM makes the arithmetic visible: a beat is 0.5 s, so a sixteenth is 0.125 s
// and an eighth is 0.25 s. One test below uses 167 BPM — the tempo of `freedom` —
// because that is where the grid stops being a round number.
const BPM = 120;
const SIXTEENTH = 0.125;

function note(start, duration, midi) {
  return {
    start: start,
    end: Math.round((start + duration) * 1000) / 1000,
    duration: duration,
    midi: midi === undefined ? 60 : midi,
    noteName: 'C4',
    hzMean: 261.63
  };
}

test('gridSeconds turns a tempo and a subdivision into one grid step', () => {
  assert.equal(gridSeconds(120, 4), 0.5, 'a quarter at 120 BPM is half a second');
  assert.equal(gridSeconds(120, 8), 0.25, 'an eighth');
  assert.equal(gridSeconds(120, 16), 0.125, 'a sixteenth');
  assert.equal(gridSeconds(60, 4), 1, 'a quarter at 60 BPM is a second');
  assert.equal(Math.round(gridSeconds(167, 16) * 100000) / 100000, 0.08982, 'a sixteenth at 167 BPM');
  assert.equal(Math.round(gridSeconds(167, 8) * 100000) / 100000, 0.17964, 'an eighth at 167 BPM');
});

test('a note sung slightly late is pulled back onto the grid', () => {
  const out = quantiseNotes([note(0.14, 0.26)], { bpm: BPM });

  assert.equal(out.length, 1, 'one note');
  assert.equal(out[0].start, 0.125, 'start snapped to the nearest sixteenth');
  assert.equal(out[0].end, 0.375, 'end snapped to the nearest sixteenth');
  assert.equal(out[0].duration, 0.25, 'duration follows from the snapped ends');
});

test('a note sung slightly early is pushed forward onto the grid', () => {
  const out = quantiseNotes([note(0.11, 0.24)], { bpm: BPM });

  assert.equal(out[0].start, 0.125, 'start');
  assert.equal(out[0].end, 0.375, 'end');
});

test('sixteenths are the default subdivision', () => {
  const defaulted = quantiseNotes([note(0.14, 0.26)], { bpm: BPM });
  const explicit = quantiseNotes([note(0.14, 0.26)], { bpm: BPM, subdivision: 16 });

  assert.deepEqual(defaulted, explicit, 'no subdivision means sixteenths');
});

test('a coarser subdivision moves the same phrase further', () => {
  const source = [note(0.14, 0.26)];

  const eighths = quantiseNotes(source, { bpm: BPM, subdivision: 8 });
  assert.equal(eighths[0].start, 0.25, 'nearest eighth');
  assert.equal(eighths[0].duration, 0.25, 'one eighth long');

  const quarters = quantiseNotes(source, { bpm: BPM, subdivision: 4 });
  assert.equal(quarters[0].start, 0, 'nearest quarter');
  assert.equal(quarters[0].duration, 0.5, 'one quarter long');
});

test('a phrase keeps its shape: four notes on the beat stay on the beat', () => {
  const sung = [
    note(0.02, 0.23, 60),
    note(0.26, 0.24, 62),
    note(0.52, 0.22, 64),
    note(0.73, 0.26, 65)
  ];

  const out = quantiseNotes(sung, { bpm: BPM, subdivision: 8 });

  assert.deepEqual(out.map((n) => n.start), [0, 0.25, 0.5, 0.75], 'starts land on the eighths');
  assert.deepEqual(out.map((n) => n.duration), [0.25, 0.25, 0.25, 0.25], 'each is one eighth');
  assert.deepEqual(out.map((n) => n.midi), [60, 62, 64, 65], 'pitches untouched');
});

test('a note shorter than the grid keeps one grid step, never zero', () => {
  // The segmenter's floor is about 93 ms; at 167 BPM an eighth is 180 ms, so a
  // real sung note can be shorter than one grid step. It must still sound.
  const out = quantiseNotes([note(0.0, 0.093)], { bpm: 167, subdivision: 8 });

  assert.equal(out[0].start, 0, 'start');
  assert.equal(out[0].duration, 0.18, 'clamped up to one eighth at 167 BPM');
  assert.ok(out[0].duration > 0, 'a quantised note is never silent');
});

test('notes never overlap after quantising, even when they collide on one step', () => {
  // Two short notes inside a single eighth would both snap to the same step.
  const out = quantiseNotes([note(0.0, 0.095, 60), note(0.095, 0.095, 62)], { bpm: 167, subdivision: 8 });

  assert.equal(out.length, 2, 'both notes survive');
  assert.equal(out[0].start, 0, 'the first keeps its step');
  assert.equal(out[1].start, 0.18, 'the second is pushed to the next step rather than doubled up');
  assert.ok(out[1].start >= out[0].end, 'no overlap');
});

test('a pushed note does not drag the rest of the phrase with it', () => {
  // Only the collision moves; the note after it returns to its own snapped step.
  const out = quantiseNotes(
    [note(0.0, 0.095, 60), note(0.095, 0.095, 62), note(0.72, 0.18, 64)],
    { bpm: 167, subdivision: 8 }
  );

  assert.equal(out[2].start, 0.719, 'the later note sits on its own step (4 eighths at 167 BPM)');
});

test('quantising twice is the same as quantising once', () => {
  const sung = [
    note(0.02, 0.23, 60),
    note(0.26, 0.11, 62),
    note(0.4, 0.34, 64),
    note(0.77, 0.19, 65)
  ];

  [4, 8, 16].forEach((subdivision) => {
    const once = quantiseNotes(sung, { bpm: 167, subdivision: subdivision });
    const twice = quantiseNotes(once, { bpm: 167, subdivision: subdivision });
    assert.deepEqual(twice, once, 'idempotent at 1/' + subdivision);
  });
});

test('the notes handed in are not modified', () => {
  const original = note(0.14, 0.26);
  const copy = Object.assign({}, original);

  quantiseNotes([original], { bpm: BPM });

  assert.deepEqual(original, copy, 'the caller still holds what it had');
});

test('every other field on a note travels through untouched', () => {
  const out = quantiseNotes([note(0.14, 0.26, 67)], { bpm: BPM });

  assert.equal(out[0].midi, 67, 'midi');
  assert.equal(out[0].noteName, 'C4', 'noteName');
  assert.equal(out[0].hzMean, 261.63, 'hzMean');
});

test('without a usable tempo the phrase is returned as it was sung', () => {
  const sung = [note(0.14, 0.26)];

  [undefined, null, 0, -120, NaN, 'fast'].forEach((bpm) => {
    const out = quantiseNotes(sung, { bpm: bpm });
    assert.deepEqual(out, sung, 'bpm ' + String(bpm) + ' leaves the notes alone');
    assert.notEqual(out[0], sung[0], 'and still returns copies');
  });
});

test('an unusable subdivision falls back to sixteenths', () => {
  const sung = [note(0.14, 0.26)];
  const sixteenths = quantiseNotes(sung, { bpm: BPM, subdivision: 16 });

  [0, -8, NaN, 'eighth'].forEach((subdivision) => {
    assert.deepEqual(quantiseNotes(sung, { bpm: BPM, subdivision: subdivision }), sixteenths, String(subdivision));
  });
});

test('an empty phrase quantises to an empty phrase', () => {
  assert.deepEqual(quantiseNotes([], { bpm: BPM }), [], 'no notes');
  assert.deepEqual(quantiseNotes(null, { bpm: BPM }), [], 'no list at all');
});

test('a note carrying only start and duration still quantises', () => {
  // What the browser hands over is whatever /api/nyro/analyze returned; the end
  // field is derived rather than required.
  const out = quantiseNotes([{ start: 0.14, duration: 0.26, midi: 60 }], { bpm: BPM });

  assert.equal(out[0].start, 0.125, 'start');
  assert.equal(out[0].duration, 0.25, 'duration');
  assert.equal(out[0].end, 0.375, 'end is filled in');
});

test('the first sung note can be pulled all the way back to zero', () => {
  // Singing starts a beat late only because the recorder was already running.
  const out = quantiseNotes([note(0.04, 0.3)], { bpm: BPM });

  assert.equal(out[0].start, 0, 'nothing before the first grid step');
  assert.ok(out[0].start >= 0, 'never negative');
});
