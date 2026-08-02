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
