# RISE Spec: Ava8's music layer → `@miadi/ava8-core`

Governing contract: `packages/ava8/rispecs/ABSORPTION-CONTRACT.md` (frozen API surface).
Source prototype: `jgwill/Ava8@3cf080a`, branch `main` — read only.

Status: **implemented in v0.1.0, revised in v0.2.0** — every name the contract
freezes for `@miadi/ava8-core` is reachable from the package root and covered by
`node --test`. v0.2.0 changes one frozen signature and adds to the surface; see
*Revision — v0.2.0* below.

---

## Reverse Engineering (current reality of the prototype's music layer)

Ava8 is a Next.js application called CHAOSOPHIA. Its musical knowledge is real
and it works — four glyph melodies, five synthesised instruments, ABC
transcriptions, MIDI export, tempo naming, a swipe-driven glyph cycle. What
follows is where that knowledge actually sits.

**The knowledge is distributed across three incompatible homes.**

1. **`lib/` modules that import JSON at module load.** `lib/music-data.ts`
   imports `./music-data.json` and immediately evaluates six parallel
   `Record<string, …>` maps — `abcNotations`, `glyphNotes`, `glyphDescriptions`,
   `glyphColors`, `glyphEmojis`, `glyphNames` — each with the literal keys
   `spiral`, `puzzle`, `feather`, `crystal` written out by hand. Adding a fifth
   glyph to the JSON changes nothing until six source files are edited.
   `lib/instruments.ts` does the same for instruments: `Object.values(...)`
   executed once, at import, producing a frozen array.

2. **A UI component holding data.** `components/echo-composer.tsx` defines
   `formatTempo` (lines 176-185) and `getInstrumentMidiProgram` (lines 251-266)
   as closures inside a React component. Neither reads props, neither reads
   state, neither touches the DOM. The instrument→General-MIDI table is a
   `switch` of six constants and it can only be reached by mounting a component.

3. **Browser globals fused to pure computation.** `lib/midi-export.ts` has three
   functions: `createMidiFile` (pure, except it wraps its result in a `Blob`),
   `downloadMidi` (`document.createElement`, `URL.createObjectURL`), and
   `exportGlyphAsMidi` which composes them. There is no way to obtain MIDI bytes
   without a `Blob`, and no way to call any of it under node.

**Two defects follow structurally from that arrangement.**

- `noteToMidiNumber` looks a note name up in a 12-entry map keyed by natural
  names and sharps. `"Bb3"` is not a key, so `notes[noteName]` is `undefined`,
  `undefined + (3 - 4) * 12` is `NaN`, and the `NaN` travels into
  `MidiWriter.NoteEvent` unremarked. A caller cannot distinguish a bad note name
  from a good one; the file simply comes out wrong.
- `formatTempo` compares with strict `<` against each tempo range's `max`, while
  `lib/config.json` declares ranges as inclusive spans (`largo: {min:40,max:59}`,
  `adagio: {min:60,max:75}`). Every boundary bpm is named one range too high: 59
  reads "Adagio", 75 reads "Andante", 199 reads "Presto".

**The cosmology is not swappable.** Nothing accepts a different music dataset.
The CLI exploration branch reached for `MUSIC_DATA_PATH` as an environment
variable, which is a signal that the need was felt — but a library consumer has
no seat at all. A user who wants to write a piece that is not Chaosophia must
fork.

**There is no ABC text layer.** ABC strings are string literals in JSON, passed
whole into abcjs inside a React component. Nothing reads a header, sets a
header, validates a tune, or knows that a file may hold more than one tune.
Every one of the four shipped tunes declares `X:1`, so they cannot be
concatenated into a single score without collision.

---

## Intent

Make the musical knowledge of Ava8 **usable without Ava8** — by a node script, a
CLI, a browser page, a test harness, or a composition that has nothing to do
with glyphs — while keeping the working behaviour byte-identical where it was
already right.

---

## Specifications (desired state this package holds)

**One module per concern, each importable in bare node.**

| Module | Holds |
| --- | --- |
| `src/abc.ts` | header read/write, normalization, structural validation, multi-tune split/join |
| `src/notes.ts` | note names ↔ MIDI numbers ↔ frequencies, transposition |
| `src/midi.ts` | note sequence → Standard MIDI File bytes |
| `src/instruments.ts` | the instrument registry + the GM program table |
| `src/tempo.ts` | tempo naming and clamping |
| `src/glyphs.ts` | cosmology accessors and the glyph cycle |
| `src/config.ts` | `ava8Config` + the cosmology swap |
| `src/timeline.ts` | per-note onsets in milliseconds at a tempo (v0.3.0) |
| `src/symphony.ts` | many glyphs → one multi-movement score |
| `src/errors.ts` | `Ava8Error` and its five subclasses |

**The cosmology is data the caller may replace.** `loadMusicData(data)` swaps it;
`resetMusicData()` restores what ships. Every derived value reads through:
accessor functions for the glyph surface, an ESM live binding for `instruments`.
Nothing is frozen at module load — that is the specific structure the prototype
had, and the specific structure this package must not have.

**Failure is typed and loud.** `noteToMidiNumber` throws `InvalidNoteError`
carrying the offending string. `getGlyph` throws `UnknownGlyphError` carrying the
ids that do exist. `loadMusicData` throws `InvalidMusicDataError` and leaves the
previous cosmology standing. `notesToMidiBytes` throws
`MidiWriterUnavailableError` when its deferred `import('midi-writer-js')` cannot
be satisfied — the dynamic import is what keeps a CommonJS module out of this
package's ESM graph, and its price is that the failure arrives at call time,
where the browser's own `Failed to resolve module specifier` names neither this
package nor the import-map line that fixes it. The error names both, and carries
the original failure as `cause`. Nothing returns `NaN`, nothing returns silently.

**Bytes, not browser objects.** `notesToMidiBytes` returns `Uint8Array` (as of
v0.2.0, a `Promise<Uint8Array>`). The package contains no `document`, no
`window`, no `Blob`, no `URL.createObjectURL` — asserted by a test that walks the
built output. Wrapping bytes for download is the caller's decision, made where
the caller knows whether a DOM exists.

**Validation without a renderer.** `validateAbc` is structural: missing `X:`,
missing `K:`, body before `K:`, empty body block; unknown header letters and
missing `T:`/`M:` warn. No abcjs — a package that must run in node cannot make
its correctness depend on a rendering library.

**The tempo boundary is corrected, not preserved.** Each configured range owns
its own `max`. This is the one place where absorbed behaviour deliberately
changes, because the prototype's code and the prototype's own configuration
disagreed with each other, and the configuration is the authority.

---

## Structural tension the extraction resolves

The prototype's music layer is held between two states it cannot occupy at once.

**Current reality:** the knowledge is correct but *situated* — it exists only
inside a Next.js render tree. A tempo name requires a mounted component. MIDI
bytes require a browser `Blob`. A glyph list requires the four names hard-coded
in six places. The knowledge is real and the reach is zero.

**Desired state:** the same knowledge, callable from anywhere, over any
cosmology, with failures that announce themselves.

The tension resolves by moving one seam: **data out of behaviour, behaviour out
of the DOM.** Every item above is one instance of that single move —
`getInstrumentMidiProgram` leaving a component, `createMidiFile` leaving `Blob`,
`glyphNotes` leaving its literal keys, `noteToMidiNumber` leaving `NaN`. None of
them is a separate decision; they are one structure expressing itself in seven
places.

What advances once the tension resolves: `@miadi/ava8-abcjs` can bind abcjs
without owning the note model, `@miadi/ava8-react` can render without owning
either, the `ava8` CLI can export MIDI with no browser present, and a composition
that is not Chaosophia becomes a `loadMusicData()` call rather than a fork.

---

## Exportation

- Package: `@miadi/ava8-core@0.2.0`, `"type": "module"`, `"sideEffects": false`,
  `engines.node >= 18.17`, tsc → `dist`, published with `dist`, `README.md`,
  `rispecs`. ESM only — no CommonJS build, and the README says so before a
  consumer meets `ERR_PACKAGE_PATH_NOT_EXPORTED`.
- Runtime dependency: `midi-writer-js@^3.2.1` — the prototype's `"latest"`
  resolved to a real pin.
- Downstream: `@miadi/ava8-abcjs`, `@miadi/ava8-react` and `@miadi/ava8` take it
  as `workspace:*`. It takes nothing from them; the dependency runs one way.
- Provenance: `README.md` § *Absorbed from* names the prototype file behind every
  module, so a reader can walk back to `jgwill/Ava8@3cf080a` for any line.

---

## Revision — v0.2.0

Three things the v0.1.0 specification did not see.

**The one dependency is CommonJS, and a static import of it is load-bearing.**
`midi-writer-js@3.2.1` ends in `module.exports = main` and declares no ESM
export, though its `exports` map serves that file under the `import` condition.
`src/index.ts` re-exported `./midi.js`, which imported it statically, so the
whole package failed to *link* in a browser and in an ESM-first bundler — before
any code ran, taking every unrelated export down with it, and `@miadi/ava8-abcjs`
with them. v0.1.0's README claim that it "imports cleanly … in a browser" was
false.

The import now lives inside `notesToMidiBytes` as a dynamic `import()`, which
makes that function async:

```ts
notesToMidiBytes(notes: NoteSpec[], opts?: MidiRenderOptions): Promise<Uint8Array>
```

This is a **breaking change to a frozen name** and the governing
`ABSORPTION-CONTRACT.md`, which declares the synchronous signature, has to follow
it. There is no synchronous variant: one would need either the top-level import
(the defect) or `node:module`'s `createRequire` (a node-only import in a package
that must run in a browser). A test registers a resolve hook that makes
`midi-writer-js` unreachable, imports the package anyway, and fails if
evaluating the module graph needed it.

**A melody had to be written twice.** A consumer wrote each tune once as ABC text
for the score and once as `string[]` for MIDI, with nothing checking the two
agreed — and in the shipped cosmology, three of the four glyphs disagree with
themselves. `abcBodyToNotes(abc, opts?): NoteSpec[]` derives the second from the
first: key signature, unit note length, octave marks, accidentals with
measure-long persistence, lengths, rests, chords, ties, barlines as separators.
Anything it cannot transcribe raises `UnsupportedAbcError` naming the construct
rather than being dropped — a silently discarded grace note is a changed melody
that never announced itself, which is the same defect as the prototype's `NaN`.

**One note, one global duration.** `notesToMidiBytes` wrote every pitch as a
single-note event at one length for the whole sequence: no chords, no rests, no
rhythm. `NoteSpec` adds all three per event, and a bare `string` still means what
it meant, byte for byte.

Added to the frozen surface: `abcBodyToNotes`, `abcKeyAccidentals`,
`UnsupportedAbcError`, and the types `NoteSpec` and `AbcNotesOptions`.

---

## Revision — v0.3.0

One thing the v0.2.0 specification did not see.

**The rhythm was computed and then discarded.** `abcBodyToNotes` reads every
length exactly — 512 ticks to a whole note, a tie adding its ticks to the event
before it, a chord taking one count for all its pitches — and the last thing it
does is hand each integer to `ticksToDuration`, which returns `'4'`, `'d8'` or
`'T137'`. The token is what a MIDI writer needs, and it is the only thing that
leaves the function. The tick count is never exported, so a consumer who wants to
know *when* a note begins can only re-parse the token it was collapsed into. The
one other number about time this package returned, `symphonyDurationBeats`, is a
single scalar for a whole piece counted from `notes.length` rather than from the
ABC rhythm. Below abcjs there was no way to ask when a note sounds.

That is the same shape as the defects the two earlier revisions resolved:
knowledge this layer holds and does not hand back. `noteToMidiNumber` held a
failure and returned `NaN`; `createMidiFile` held bytes and returned a `Blob`;
the transcriber holds time and returned a token.

`src/timeline.ts` returns it:

```ts
noteTimeline(abc, opts?): NoteOnset[]      // { index, startMs, durationMs, pitch, rest }
timelineDurationMs(timeline): number
noteAtMs(timeline, ms): NoteOnset | null
```

`noteTimeline` and `abcBodyToNotes` read the tune through one internal parse,
`transcribeAbc`, which returns pitches and ticks; the first times them, the
second names them. Their results have the same length, in the same order, at the
same index, for every input. Two readings of one rhythm are free to disagree, and
removing that from consumers is the whole reason `abcBodyToNotes` exists — it may
not be reintroduced inside the package.

Tempo resolves `opts.tempo`, then the tune's own `Q:`, then
`ava8Config.defaults.tempo`, clamped to `tempoLimits`, so a timeline can never
carry a `NaN` millisecond. Onsets are computed from each event's cumulative tick
offset rather than a running sum of milliseconds: ticks are exact, milliseconds
at an arbitrary tempo are not, and a sum carries every rounding forward until the
error is large enough to select the wrong note at the end of a long piece — the
suite asserts that difference over 240 notes rather than describing it. A rest is
an entry with real time and no pitch, so "nothing is sounding" is an answer the
package gives rather than a hole a caller has to interpret. `noteAtMs` is a
binary search over the half-open interval `[startMs, startMs + durationMs)`,
because a caller animating a score asks it once per frame.

What advances: a score can carry a playback cursor with no audio and no browser.
`@miadi/ava8-abcjs` can engrave the frame at a given millisecond because
something below it can say which note that is; a test can assert where the cursor
sits instead of asserting that a callback fired; a practice tool can align a
click track to notation without a renderer present.

Added to the frozen surface: `noteTimeline`, `timelineDurationMs`, `noteAtMs`,
and the types `NoteOnset` and `NoteTimelineOptions`.

---

## Revision — v0.4.0

The atelier's ABC-construction guards, absorbed as an **additive** surface:
`src/abc-craft.ts`. Source of truth,
`miadi-orchestration-kit/claude-code/atelier-jerry/scripts/atelier_abc.py` — 886
lines, standard library only, no I/O at all, which is why it could cross into a
package that must evaluate in a browser without a single line changing meaning.

**What the v0.3.0 specification did not see: this package knew how to READ ABC and
not how to WRITE it.** `parseAbcHeaders`, `abcBodyToNotes`, `noteTimeline` and
`validateAbc` all take a tune that already exists and tell you what is in it.
Nothing here emitted one. So every generator built on top of `@miadi/ava8-core`
wrote its own ABC by string concatenation, and each one re-learned the same six
refusals from the same two binaries — one wrong render at a time, on somebody
else's music. Six of those refusals were measured on 2026-08-16 and paid for in
real work. They are now facts of the package rather than knowledge in a person.

### The six traps, and where each one is encoded

| # | The trap | Encoded in | The measurement |
|---|---|---|---|
| 1 | An accidental holds to the bar line **for every later note of the same letter** | `pitch` — an explicit `=` or `^` on every note, naturals included | `^F,, =G,, F,, =G,,` renders **42 43 42 43**; `^F,, =G,, =F,, =G,,` renders **42 43 41 43** |
| 2 | A bare `Q:` line in the body of a **multi-voice** tune is silently ignored | `tempoInline` — `[Q:1/4=136]`, pasted inside the voice | two voices: bare → tempo events `[96.0]`, inline → `[96.0, 136.0]`, **both exit 0**. One voice: bare works |
| 3 | `z5` is not a rest, it is an error | `rest` / `splitLength` / `tiedNote`, greedy longest-first | abcm2ps: 5, 9, 10, 11 → "Note too much dotted", **exit 1**; 1, 2, 3, 4, 6, 7, 8, 12, 14, 16 pass |
| 4 | A span narrower than an octave leaves pitch classes with no representative | `inWindow` → `WindowTooNarrow`, whose message names the fix | 59-67 has no A; 69-79 has no G♯. **Two of six harmonic stations** went silently unplayable |
| 5 | Drums are a voice on channel 10, and never a program | `drumBar` + `header`, which **refuses** channel 10 plus a program | kick 36 `=C,,`, snare 38 `=D,,`, clap 39 `^D,,`, closed hat 42 `^F,,`, open hat 46 `^A,,`; simultaneous hits → `[=C,,^F,,]` |
| 6 | `clef=treble-8` sounds an octave **below** what is written | `header` emits a `%` warning under any `clef=…-8` | a register check passes while the render is an octave off |

And one measurement that is not a trap but the reason `dynamics` is written
rather than sent: **`%%MIDI beat` does not reach voice 1** — the rendered MIDI
carried velocities 80-105 where 40-112 had been asked for. A written `!pp!` …
`!fff!` arrives twice instead, as velocity in the MIDI and as an engraved mark in
the score, so a decision a human must be able to undo is visible to the eye.
`dynamicsIfChanged` returns `''` on a repeat, because a mark re-emitted every bar
clutters the score and adds nothing at all to the MIDI.

### What was deliberately left out

`RegisterPlan` and `provenance` stayed in `@miadi/ava8-atelier`. That package
depends on this one and **the edge runs one way**: a register plan names bands on
a living person's voice, which is a fact about him and not about ABC. So
`inWindow` takes `lo` / `hi` as arguments rather than a band name, and a plan
composes it from above.

`BandsOverlap` is the exception, and on purpose: the class lives here while the
only thing that raises it lives one layer up. An error class defined **above** the
layer everybody imports makes `instanceof` stop working across the seam, and a
consumer that catches `Ava8Error` has to catch this one too.

### Verified against the real tools, not against itself

`node --test` asserts the emitted **text**, because a suite that shells out to two
binaries stops running the day one is missing — which is the day the guard is
needed. The render was verified out-of-band on 2026-08-17, abc2midi 4.88 and
abcm2ps-8.14.14, by writing the ABC with these functions and reading the result
back out of the artifact:

- **Trap 1** — naive bar: registers `F#2-G2`, MIDI 42-43, pitch classes F♯ 50 % /
  G 50 %. Guarded bar from `pitch`: `F2-G2`, MIDI **41**-43, F 25 % / F♯ 25 % /
  G 50 %. Note-for-note: `first_divergence {index: 2, a: 42, b: 41}`,
  `multiset_delta {41: +2, 42: -2}`.
- **Trap 2** — two voices, change asked at bar 3: bare `Q:1/4=136` → **1** tempo
  event; inline `[Q:1/4=136]` → **2** (`tick 0 = 96.00 bpm · tick 3840 = 136.00
  bpm`). Same change in a **single-voice** tune, bare form → 2 events. It works
  while you prototype and stops the moment the piece grows a second voice.
- **Trap 3** — `z5` → `error: Note too much dotted`, **exit 1** (and abcm2ps still
  writes a PostScript file, so only the exit code tells you). `rest(5)` → `z4 z`,
  exit 0, one page written.
- **Trap 5** — the drum voice lands on channel index **9**, which is channel 10;
  the reader's percussion pass finds `kick midi 36 → 0×2 2×2 4×2 6×2`,
  `hat closed midi 42 → 1×2 3×2 5×2 7×2`, `clap midi 39 → 4×1`,
  `hat open midi 46 → 7×1`, and *kick four-on-the-floor: yes — 0 2 4 6 and
  nothing else*. The pitch-class histogram no longer counts them as notes.

That last run also demonstrates the warning `drumBar` carries: an emptiness check
on MIDI 45-53 **fails on exactly one note, pitch 46** — the open hi-hat. On
channel 10 a 46 is not a B♭2. Filter the channel before verifying a band, or a
perfectly placed kit raises a false alarm on the one band that had to stay empty.

### Two measurements taken during this absorption, recorded and not enforced

**The legal-length table is sound, not complete.** Re-measured under `L:1/8`: 15
and 30 (triple-dotted, 15·2^k) are *accepted* by abcm2ps and refused here — the
cost is one extra sign, and the cost of the other direction is a score that does
not exist, so the table stays conservative. Conversely 56, 64 and 96 are *listed*
here yet answer "Bad length" under `L:1/8`, while all three pass under `L:1/32`:
the ceiling is on the **absolute** duration and the table cannot see `L:`, which a
caller sets in a header somewhere else. Nothing below 56 units was refused at any
`L:` measured, and 56 eighths is seven bars of 4/4 held on one sign.

**A gap in voice ids silently moves a voice — and its channel.** A header whose
voices are `V:1` and `V:3` renders with `Warning … V:3 out of sequence, treating
as V:1` on stderr and **exit status 0**. The second voice is renumbered to 2 and
takes MIDI channel 2 with it, so a drum voice that correctly declared
`channel: 10` came back on channel index 1 and every kick sounded as a pitched
bass note. This was hit while verifying trap 5 and is the same shape as trap 5
itself, arriving from the other side. `header` does **not** renumber: silently
disagreeing with a hand-written `%%score` would trade one quiet corruption for
another. The rule is stated in its docstring — voice ids run 1..n with no gap —
and enforcing it is left to a later revision that can also reconcile `%%score`.

Added to the frozen surface: `pitch`, `tiedNote`, `isLegalLength`, `splitLength`,
`rest`, `inWindow`, `dynamics`, `dynamicsFromValue`, `dynamicsIfChanged`,
`tempoInline`, `drumBar`, `fourOnTheFloor`, `offbeatHat`, `header`; the constants
`NOTE_LETTER`, `LEGAL_LENGTHS`, `DYNAMIC_MARKS`, `DEFAULT_DYNAMIC_LADDER`,
`GM_DRUMS`, `DRUM_CHANNEL`; the errors `IllegalLength`, `WindowTooNarrow`,
`BandsOverlap`; and the types `DynamicMark`, `DynamicLadder`, `DrumHits`,
`DrumPattern`, `AbcVoiceSpec`, `AbcHeaderOptions`.

Nothing existing changed. The package still has one runtime dependency, still
imports no `node:*` module in `src/`, and `test/purity.test.mjs` and
`test/browser-safety.test.mjs` still pass — the single edit to either was the
version pin, `0.3.1` → `0.4.0`.
