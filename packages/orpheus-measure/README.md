# `@miadi/orpheus-measure`

> This package was `@miadi/ava8-measure` until 0.2.0. It is the same code under a new name: change the name in your
> imports.

First contributed to Miadi in August 2026.

**Read a rendered artefact and hold it to a claim.**

Every other package in the orpheus family writes. `@miadi/orpheus-core` writes MIDI;
`@miadi/movement-conductor` records and summarises a take; `@miadi/capture` stores one.
Nothing read a rendered artefact back and asked whether it is what it said it was.

That is this package.

ESM only. Zero runtime dependencies beyond `@miadi/orpheus-atelier`. No DOM, no filesystem —
bytes in, numbers out — so it runs in a browser, in a test, and on a capture device.

```bash
npm install @miadi/orpheus-measure
```

In the Miadi stack, the orpheus packages are the music layer of the studio: they write ABC
notation, render and play scores, and check a rendered piece against what it claimed. They are
groundwork for the musical composition side of Miadi's relational productions (film and
performance), which is not built yet.

## The rule that defines it

**Read the rendered artefact, never the source.** A generator's header states an intention.
Three tools sit between that intention and the file, and each has silently changed something
at least once: an accidental contaminated its bar and moved a note a semitone; a bare `Q:`
line was ignored so a tempo change existed only in a comment; a container refused a codec and
wrote zero bytes while reporting success.

**A count that comes out right is not proof.** The right number of drum hits can land off the
beat. Read placement, not totals.

## Six surfaces

| subpath | reads | answers |
|---|---|---|
| `./midi` | Standard MIDI bytes | registers per track and their overlap, band occupancy, duration-weighted pitch classes, mode purity, drum position within the bar, note-for-note and multiset identity between two files, and whether the notes of one are still in the other |
| `./audio` | PCM WAV bytes | spectral share in a named band, stridence, f0 by autocorrelation with octave folding, held notes, motif versus drone, recurring interval cells, crossfade seams |
| `./movement` | OSC capture text | held-value ratio and the real new-value rate, per-second magnitudes, onsets, unwrapped heading, compass sextants, stillness spans |
| `./voice` | mono samples, pitch-class counts | YIN pitch per window, notes of a sung phrase, the key of a histogram |
| `./recording` | mono samples of a whole recording | which parts are speech, singing, mouth drums or silence, and in each musical part its sounds, notes, hits, tempos and bars, with what is in doubt |
| `./acted` | a WAV and the JSON record its engine wrote beside it | whether every tag in the script reached the engine, the tagless text is clean, the length is the one stated, and the consent names the person whose voice it is |

## A piece someone continued — `keeps` (0.2.2)

```js
import { midi, verify, formatVerdict } from "@miadi/orpheus-measure"

const verdict = verify(continued, { keeps: old })
console.log(formatVerdict(verdict))
//   ok   keeps  all 8 notes of the source are still there, and 12 are new

midi.keepsNotes(old, continued) // { source: 8, kept: 8, missing: [], added: 12 }
```

`source` compares two files in order and stops at the first difference, so a piece played again
with small delays reads as another piece. `keeps` looks for each old note at the same moment
(within 0.05 of a quarter note, or `keepsTolerance`) and the same pitch. A missing note comes with
its bar and beat. Track, channel, length and loudness are not compared.

## A sung phrase — `@miadi/orpheus-measure/voice`

The reading Songbird transcribes with, moved here from gmtermux's Nyro Forge with its tests, numbers kept:

```js
import { pitchFrames, segmentNotes, keyOf, yinPitch, hzToNote } from "@miadi/orpheus-measure/voice"

const frames = pitchFrames(samples, 44100)     // YIN, 4096-sample windows, 2048 hop, RMS floor 0.01, 50-2000 Hz
const notes = segmentNotes(frames)             // [{ start, end, duration, hzMean, midi, noteName }], 50 ms floor
keyOf(histogram)                               // { key: "A minor", tonic, mode, confidence } or null under 5 counts
```

- `yinPitch(buffer, sampleRate)` gives the frequency of one buffer, or -1.
- `hzToNote(hz)` gives the nearest note with its octave and how many cents off it is.
- `frameDurationOf(frames)` is the spacing of the frames, which `segmentNotes` adds to a
  note's last frame.

It is not `./audio`'s `f0Track` and `heldNotes`. Those read a rendered piece for the
atelier: autocorrelation, median smoothing, 20 ms hops, notes of 200 ms or more. This
reads a voice as Songbird does. The two give different notes for the same take. The
module imports nothing, so the live lane runs `yinPitch` in a browser.

## A whole recording — `@miadi/orpheus-measure/recording` (0.3.0)

```js
import { readRecording, beatsOf } from "@miadi/orpheus-measure/recording"

const { seconds, parts } = readRecording(samples, 22050)   // mono samples, a Float32Array
// [{ kind: "speech", from, to },
//  { kind: "sung with mouth drums", from, to, tempo: { said: "sure", readings: [...] }, sounds: [...] }]

const beat = beatsOf(parts[1])                             // { bpm: 138, beats: [6.4, 6.835, ...] }
```

- A part is `speech`, `sung`, `mouth drums`, `sung with mouth drums` or `silence`.
- A sound is a note, with how many cents off it is, or a hit with no pitch: `low`, `click`, `bright short`, `bright long`.
- `tempo.readings` lists the tempos the part can be read at, the best first, each with its bars and the sixteenth every sound
  falls on. `said` is `"sure"` or `"unsure"`.
- `unsure`, on a part or a sound, says what is in doubt.
- `{ spoken }` takes the timed pieces of a transcript, which lean the choice between speech and music and never make it.
  `{ asMusic: true }` reads everything as one musical part, and `{ offset }` is added to every time.

`beatsOf(part)` gives even beats at the first tempo, in the form
[jamai-core](https://github.com/gmusic1007/jamai-core) reads. Write it to a file as JSON and pass its path to
`jamai_chords_audio` as `beats_path`: Orpheus brings the beat, jamai-core brings the chords. It is null when the part has no tempo.

The numbers were chosen at 22,050 samples a second (`RATE`). It follows one pitch at a time, so under chords the notes it lists
are not all that was played. It gives one tempo to a part whose tempo changes. Words sung low and quickly between two
stretches of speech can be read as speech.

## An acted voice clip — `@miadi/orpheus-measure/acted` (0.2.0)

[`assembly-emotion-render`](https://github.com/Gerico1007/assembly-emotion-render) writes a
wav and, beside it, a JSON record of how the wav was made. The record is the engine's claim
about its own output. `verifyActed` reads both and reports where they agree.

```js
import { verifyActed, formatActedVerdict } from "@miadi/orpheus-measure"

const verdict = verifyActed(wavBytes, record, {
  allowedTags: ["laugh", "chuckle", "sigh"],   // the engine's set: no default
  minRmsDb: -50,                               // a loudness floor: no default
})
console.log(formatActedVerdict(verdict))
if (!verdict.ok) process.exit(1)
```

| claim | from | holds when |
|---|---|---|
| `tags` | the record | every tag in the script is in the record's list, in order, and the text handed to the engine is the script's |
| `cleanText` | the record | the tagless text carries no bracket and is the script with its tags removed |
| `seconds` | the wav | its length is the record's `audio_seconds`, within 0.02 s by default |
| `consent` | the record | the consent carries `person`, `given`, `scope`, and names the person whose voice it is |
| `allowedTags` | the caller | every tag is one the named engine acts out. Checked only when given |
| `audible` | the caller | the clip's RMS reaches the floor. Checked only when given |

`verdict.checked` lists the claims that ran, so a claim nobody made cannot read as one that
passed.

**What is not checked.** Nothing here listens to the words. A record can state
`tags: ["sigh"]` over a clip in which a voice says "sigh". Settling that takes a transcript
of the clip. Until one is passed in, `tags` means "handed to the engine", and the detail
line says so.

**Float wav.** `decodeWav(bytes, { float: true })` reads IEEE float, 32 or 64 bits, because
`torchaudio.save` writes one for a float tensor on some backends. The default is unchanged:
`decodeWav(bytes)` still refuses anything that is not linear PCM, as the numpy original does.

**A WAV that was cut.** What is there is decoded, and `announcedSeconds` says how long the file was
meant to be. It is absent on a whole file, and on one written to a pipe, whose length was never known.

## The first act on a movement capture is always dedupe

A capture requested at 100 Hz delivered 1627 packets in 16.6 s — 98 Hz of packets, of which
**1232 were repeats of their predecessor**. 395 new values: 23.8 Hz, median gap 41 ms.

Onsets computed on the raw stream returned 28 attacks spaced 120–133 ms: regular, credible,
and entirely false. That was the staircase of the held values, not a body. On the deduped
stream: 15 attacks, spaced 153 to 1481 ms.

So `dedupe` is not an option and it is not a filter you may skip. `onsets` deduplicates by
default and reports whether it did.

## What the numbers mean, and what they do not

`stridence` is **comparable to itself**. It does not reproduce two figures published by the
session that invented the method — it reads 15–25 % low against them — because the spectral
code was never committed and the candidate renders are gone. Re-measure every candidate
rather than quoting a figure from that day. The doc comment says so at the call site, where
it is harder to ignore.

`onsets` reproduces the count and the shape of a published list; 11 of 15 timestamps land
within 30 ms and four do not, because that session's peak-picking was never written down.

Movement captures carry **no declared units**. The capture's own field ledger says the
channel semantic map is absent. Numbers are reported without units, and the music is built
from ratios, so nothing is lost — but a unit invented here would be a claim nobody can
support.

## The conformance harness

This package is a port of three Python programs (`atelier_midi.py`, `atelier_audio.py`,
`atelier_movement.py`). The port was checked against them — and the checking happened in a
scratch directory that is gone, leaving a paragraph in a commit message. **A claim nobody can
re-run is a claim, not a proof**, which is the exact failure this package exists to name, so
the check now lives in the repository:

| | |
|---|---|
| `test/fixtures/` | 19 committed fixtures, 195 KB — 8 MIDI, 6 WAV, 5 OSC captures |
| `test/fixtures/expected-*.json` | 356 measurements (276 structural, 80 numeric), all written by the Python |
| `test/conformance.test.mjs` | mirrors every one of them in TypeScript and compares |
| `scripts/regenerate-fixtures.mjs` | rebuilds the corpus **and** the expected values, end to end |

Those 356 measurements expand to 1741 structural values and 454 numeric ones, because a
measurement is often a list: every note of a rendered file as a six-tuple, every voiced frame
of an f0 track, every sextant of a walked circle.

**Synthetic fixtures only.** Every byte of the corpus comes out of a counter or a table in
`regenerate-fixtures.mjs`. No recording, no movement capture, and nothing out of a composition
folder is committed, read, or compared against here — consent forbids a person's voice or
recordings leaving the device they were made on, and "just to compare" is not an exception.
The harness prints `synthetic fixtures only` on every run.

`node --test test/conformance.test.mjs` needs **no Python and no numpy**. It reads the
committed JSON. Only regeneration needs the oracle, which is what makes the suite runnable on
a host where numpy cannot be imported at all.

### Two tiers, and they are not the same claim

**Structural results are compared for exact equality**: note counts, per-track registers and
their overlaps, band occupancy, drum slots and their bar numbers, dedupe counts, onset counts
and their rounded times, sextant sequences, heading wraps, stillness spans, held-note
boundaries, and the formatted verdict strings. Both programs reach these by integer arithmetic
or by a single division of two counts, so a difference is a defect and never a rounding.

**Spectral and other accumulated results are compared within a published tolerance** — a mean
power spectrum, an autocorrelation, a compensated mean, anything summed over many
floating-point operations, where the two languages accumulate in a different order:

| | |
|---|---|
| relative tolerance | **1e-9** |
| absolute floor, for values near zero where a ratio says nothing | **1e-12** |

Both numbers live in `test/fixtures/tolerances.json` and the suite asserts that this table
still states them, so the two cannot drift apart.

**How they were chosen.** The worst relative divergence this corpus actually produces is
1.6e-12 (a spectrum bin), and the worst absolute divergence is 1.4e-14 (an f0 frame in MIDI
floats). 1e-9 leaves roughly three orders of magnitude of headroom over that, which absorbs a
different libm on a different host without absorbing anything that could change a musical
verdict: the stridence thresholds are 0.03 apart, seven orders of magnitude coarser. The run
prints the worst divergence it observed, so the headroom is visible rather than asserted.

### What the harness deliberately does not encode

The two figures named above under *What the numbers mean* are **absent from the corpus on
purpose**, and `test/conformance.test.mjs` records them under `NOT_REPRODUCED` with the reason
rather than leaving a silent hole that would read as coverage:

- **stridence** against the session's published 7.60 % and 11.30 % — the spectral code that
  produced them was never committed and the renders are gone, so a fixture asserting 7.60 %
  would assert a number no program on this machine can produce. The corpus pins stridence
  against the Python oracle only: that proves the port agrees with `atelier_audio.py`, and
  proves nothing about that day's figures.
- **onsets** against the session's fifteen timestamps — its peak-picking was never written
  down, and the take is a person's movement capture, which may not leave the device it was
  made on. The corpus pins `onsets` on a synthetic staircase instead, where the raw stream's
  three ghost attacks and the deduped stream's three real ones are both committed.

### Regenerating

```bash
ATELIER_SCRIPTS=/path/to/atelier-jerry/scripts node scripts/regenerate-fixtures.mjs
node --test test/conformance.test.mjs
```

The first command writes the corpus, then hands it to `scripts/oracle.py`, which imports the
three Python modules and writes the expected values. The TypeScript is never consulted during
regeneration — a harness that generated its own expectations would be comparing the port
against itself and would prove nothing.

## The FFT is hand-written on purpose

About 120 lines of iterative radix-2 Cooley–Tukey over `Float64Array`. Every call site uses a
power-of-two length, so radix-2 covers all of it.

The house builds with `tsc` and no bundler. A hand-written transform is smaller than the
argument about which npm FFT package to trust, and it can be audited in one sitting.

Two details that would silently change every number if they were wrong, and are asserted in
the tests: the Hann window is the **symmetric** one (`n-1` in the denominator, as numpy
writes it, not the periodic form every tutorial gives), and a band share sums **magnitude**,
not power — power puts every piece under one percent and makes a 13.12 % threshold
unreachable by any sound.

## What it does not own

| | |
|---|---|
| the thresholds, the register plan, provenance, consent | `@miadi/orpheus-atelier` |
| writing ABC or MIDI | `@miadi/orpheus-core` |
| rendering or playing a score | `@miadi/orpheus-abcjs`, `@miadi/orpheus-react` |
| recording a take, conducting movement into frames | `@miadi/capture`, `@miadi/movement-conductor` |
| turning a MIDI into audio | `@miadi/jeremyai` |

This package measures. It does not decide what the measurement means — that judgement lives
in `@miadi/orpheus-atelier`, and the decision itself belongs to a person.
