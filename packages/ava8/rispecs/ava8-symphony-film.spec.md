# RISE Spec: *The Harbour Cycle* — a 90-second film of the symphony in motion

Governing contract: [`ABSORPTION-CONTRACT.md`](./ABSORPTION-CONTRACT.md) (frozen API surface).
Sibling specs — the four layers this film puts into motion, in dependency order:

| Layer | Spec | What it holds |
| --- | --- | --- |
| `@miadi/ava8-core` | [`ava8-core.spec.md`](../../ava8-core/rispecs/ava8-core.spec.md) | the music knowledge, headless |
| `@miadi/ava8-abcjs` | [`ava8-abcjs.spec.md`](../../ava8-abcjs/rispecs/ava8-abcjs.spec.md) | engraving and playback |
| `@miadi/ava8-react` | [`ava8-react.spec.md`](../../ava8-react/rispecs/ava8-react.spec.md) | the lifecycle |
| `@miadi/ava8` | [`ava8-umbrella.spec.md`](./ava8-umbrella.spec.md) | distribution |

Status: **specification.** Writing it found three things the film requires that
`0.2.0` did not have; all three shipped in `0.3.0` and are recorded, with
evidence, in *Capability boundary* below. The film itself is not yet produced.

This spec covers what the other four do not: **witness**. Not what the packages
are, and not how they reach somebody — what they *look like in someone's hands.*

---

## Reverse Engineering — current reality of what can be seen

The four packages are published, installable, and proven. A person deciding
whether to reach for them meets, today, exactly this:

**Four README files and a test count.** `npm i @miadi/ava8` is followed by prose.
The strongest evidence any of it works is `338 passing tests`, which is a number
about the packages' correctness and says nothing about what a person makes with
them. A test count is an argument. Nobody was ever moved by an argument about a
melody.

**Three example consumers that run and cannot be watched.**
`example/node/compose.mjs` builds *The Harbour Cycle* — three movements over a
cosmology the Ava8 glyphs have never heard of — and writes real `MThd` bytes to
disk. `example/vanilla/index.html` engraves in a browser with no build step.
`example/react/App.tsx` mounts a player. All three execute. None of them is
visible to somebody who has not already installed the packages, which is
precisely the population that has not yet decided to.

**The one thing the packages are best at is the one thing text cannot carry.**
`0.2.0`'s revision was *display* — `770×469` instead of a clipped `740×439`, a
composer line clear of the right edge, the `xmlns` that makes an SVG openable,
the cursor landing on the score the reader is actually looking at rather than on
a detached second copy. Every one of those is a fact about what a person sees.
Every one of them currently reaches them as a sentence.

**The cosmology swap is the deepest capability and the least legible.**
`loadMusicData()` is what separates a library from a fork — it is why a composer
writing something that is not Chaosophia has a seat. In the repository it appears
as a passing test over three glyphs named `ebb`, `slack`, `flood`. That test is
load-bearing and it is invisible.

The reach is the same shape it was before the packaging, one level up. The
prototype's knowledge worked and could not leave the building. The packages'
knowledge leaves the building and cannot be *seen* leaving it.

---

## Intent

**What the film enables the viewer to create: their own first tune, within the
hour.**

Not comprehension of an architecture. Not trust in a test count. A specific,
small, finishable result — an ABC string of their own, engraved, sounding, on a
URL they can send — held clearly enough in mind that the viewer knows what their
next twenty minutes look like before the film ends.

Three commitments follow from that.

1. **Every frame is a real artifact.** Every command in the film runs. Every SVG
   in the film is engraved by the packages. Every number on screen is a number
   the packages produced. Nothing is a mock-up of what the output would look
   like. A film that fakes its own subject teaches the viewer to distrust the
   thing it is selling — and this particular repository has already paid once for
   a demo that looked like it worked and did not.

2. **The four packages appear in dependency order, because that is also the order
   a person meets them.** Core before abcjs before React before distribution is
   not a diagram of the build graph. It is the order in which a melody becomes
   text, text becomes a score, a score becomes an instrument, and an instrument
   becomes something somebody else can open. The architecture and the human
   sequence are the same sequence. The film shows one thing and the viewer
   receives both.

3. **The subject is a person's melody, never the API.** The camera stays on what
   Wren is making. The package names appear where a hand actually types them and
   nowhere else.

---

## Desired state

A **90-second** film, silent-capable and sound-complete, that a person can watch
on a phone in a queue and arrive at the end wanting to open a terminal.

It exists in three forms from one source: an SVG frame sequence (the archival
master), an MP4 with the score's own audio, and a looping muted GIF under 5 MB
for a README. Its soundtrack is *The Harbour Cycle* itself, played from the MIDI
the film shows being written — so the music the viewer hears is the output of the
step they are watching.

---

## The character and the piece

**Wren** builds tools and has never shipped a note. They have a melody: a harbour
at dawn, the water changing three times — *ebb*, *slack*, *flood*. It has lived
for two years as a 12-second voice memo. It cannot be read by anyone, played by
anyone, or sent to anyone.

Wren is not a stand-in for the viewer and not a beginner prop. They are competent
at the thing they are competent at and have no route from a hum to a score. That
is the whole of their current reality, and it is a structural condition rather
than a deficiency: no amount of effort applied to a voice memo turns it into
notation.

*The Harbour Cycle* and the cosmology `ebb` / `slack` / `flood` are not invented
for this film. `example/node/compose.mjs` builds the piece and asserts its MIDI is
real; `packages/ava8-react/test/glyphs.test.mjs` walks that three-glyph ring in
both directions. **The film's cast is the repository's own fixtures, and every
shot below is therefore reproducible by running something that already exists.**

---

## Structural tension

**Current reality:** a melody exists in one person's head and in a phone
recording. Its reach is one listener — the person who hummed it.

**Desired state:** the same melody as a score another musician can read, a sound
another person can play, and a link another person can open.

The tension resolves along one seam, and it is the same seam the four packages
were split on: **the distance between having the music and its being usable by
somebody else.** Each package closes one span of that distance, in order, and the
film is that order at 1× speed.

| Wren's current reality | The advancing move | Wren's desired state | Layer |
| --- | --- | --- | --- |
| a hum nobody can read | ABC text, transcribed and validated | a melody in notation | `ava8-core` |
| notation nobody can see | one engraving call | a score on screen and on disk | `ava8-abcjs` |
| a score nobody can play | a player bound to the visible score | a tune that sounds, with the cursor on the note | `ava8-react` |
| an instrument nobody else can reach | a symphony and a served URL | a link a friend opens and hears | `ava8` |

Each row's tension stays alive after its move, which is why the film can keep
advancing: the engraving raises the question of sound, the sound raises the
question of who else hears it. No beat resolves the beat before it. **This is the
advancing pattern the film has to carry — if any scene could be reordered without
loss, the film has become a feature tour.**

---

## Scenes

SpecLang structure. Timings are targets at 30 fps; the sum is 90 s with 4 s of
slack distributed across scene transitions.

### Scene 1 — The hum

**Duration:** 0:00 – 0:11

**Behavior:** Black. A waveform of a real 12-second voice memo draws left to
right in one continuous stroke, and the hum is audible — unaccompanied, slightly
off-mic, obviously a person in a room. At 0:07 the waveform reaches the right
edge and stops. Two seconds of the stroke sitting there, going nowhere. One line
of type fades up beneath it: `two years, one listener`. At 0:10 the waveform
collapses to a flat line and the audio cuts mid-phrase.

**Styling:** Monochrome. The waveform is the only element. The type is the film's
single serif, small, low-contrast. No UI, no window chrome, no logo.

**Layout:** Full-bleed waveform on the horizontal centre line; caption below it.

**Why it opens here:** the film's first ten seconds establish the current reality
and nothing else. A viewer who has ever had an unfinished thing recognises the
flat line before they know what the film is about. **The cut must land mid-phrase
— an unfinished melody that finishes politely is not the same structure.**

---

### Scene 2 — The melody becomes text

**Duration:** 0:11 – 0:31 · Layer: **`@miadi/ava8-core`**

**Behavior:** Cut to a terminal, dark, one pane. Wren types — real keystroke
cadence, not a typewriter effect — a first ABC line:

```
X:1
T:Ebb
M:4/4
L:1/8
K:Dmin
D2F2A2d2|F2d2A2F2|
```

As the last barline is typed, a second pane opens beside it and runs:

```
$ node -e "import('@miadi/ava8-core').then(async c => {
    const notes = c.abcBodyToNotes(abc)
    const bytes = await c.notesToMidiBytes(notes, { tempo: 84 })
    console.log(notes.length, bytes.length, String.fromCharCode(...bytes.slice(0,4)))
  })"
8 96 MThd
```

The three values land one at a time, weighted. `MThd` holds a beat alone.

Then the cosmology. Wren opens `harbour.json` and the camera reads three keys —
`ebb`, `slack`, `flood` — over a `loadMusicData()` call. The glyph list on screen
changes from four names to three. **Chaosophia's four glyphs leave the frame and
do not return for the rest of the film.**

**Styling:** Terminal only. No browser, no editor chrome, no cursor blinking in a
fake IDE. The point of this scene is that nothing visual is required yet.

**Layout:** Two panes, ABC on the left, output on the right. The `harbour.json`
beat replaces the right pane, then both panes hold.

**What it enables the viewer to understand, without being told:** that this
layer runs in bare node, that a melody written once becomes both a score and MIDI
without being written twice, and that the cosmology is theirs. Three claims, no
narration.

**Grounded in:** `abcBodyToNotes`, `notesToMidiBytes` (async — the dynamic
`import()` is what makes the browser scene later possible), `loadMusicData`.
The ABC body is the `crystal` glyph's, retitled — a tune the packages already
engrave to eight noteheads under test.

---

### Scene 3 — The text becomes a score

**Duration:** 0:31 – 0:50 · Layer: **`@miadi/ava8-abcjs`**

**Behavior:** One command:

```
$ npx ava8 render harbour.abc -o harbour.svg
Wrote /home/wren/harbour/harbour.svg
```

The SVG opens and fills the frame — engraved, not drawn: staff, treble clef, the
one flat of D minor, eight noteheads, two barlines, the title centred, the
composer line clear of the right edge. It arrives at its real proportions,
`770 × 195`, and the camera holds long enough to read it.

A thin measure line sweeps the frame's width and settles at `770` with the
margins visibly inside it. For six frames only, a ghost of the clipped `740`
engraving is laid under it — the score `0.1.0` produced, with the composer name
touching the edge — and then it is gone. **No caption explains this. A musician
sees it; nobody else needs to.**

Then sound. The tune plays, and the cursor moves note by note across *this*
score — the one on screen, not a second copy — each notehead lifting as it
sounds.

**Styling:** The SVG on the film's paper-white, at rest, with real margins. This
is the film's only bright frame and it is the one the whole thing is for.

**Layout:** Command at the top, engraving centred, cursor moving within it.

**Grounded in:** `ava8 render` (verified clean-room: `xmlns: 1`,
`width="770"`, `height="195.737"`, `position:absolute count: 0`, 30 notehead
classes), and the `visualObj` handed to the player so the cursor addresses the
visible engraving — the specific defect `0.2.0` closed.

---

### Scene 4 — The score becomes an instrument

**Duration:** 0:50 – 1:08 · Layer: **`@miadi/ava8-react`**

**Behavior:** The terminal slides away. Wren's own application — their colours,
their type, nothing that looks like a library's idea of a player. Fourteen lines
of JSX are typed into it:

```tsx
<AbcPlayer
  abc={harbour}
  tempo={84}
  volume={0.7}
  highlightClassName="tide"
>
  {(p) => (
    <Transport
      playing={p.isPlaying}
      at={p.currentMs}
      of={p.durationSeconds}
      onToggle={p.toggle}
      onSeek={p.seek}
    />
  )}
</AbcPlayer>
```

The app renders. Wren's transport — their control, built from the render prop —
drives the tune. They drag the seek bar and the cursor jumps with it. They pull
volume down mid-phrase and the sound follows without the tune restarting. The
highlight is `tide`, a class from *their* stylesheet, and it is the colour of
their app rather than the colour of ours.

**Styling:** Deliberately unlike scenes 2 and 3. Wren's design system. The film
should be momentarily unsure it is still watching the same tool — that
uncertainty *is* the point being made.

**Layout:** Application full-frame; the JSX appears as an overlay on the left
third and dissolves once the app is live.

**Grounded in:** `AbcPlayer`'s `children` render prop receiving the whole
`UseAbcPlayerResult`; `highlightClassName`; live `setVolume` through the spliced
`GainNode` (no synth rebuild); `seek`. The package ships no CSS — the frame is
Wren's because the library has no opinion to overrule.

---

### Scene 5 — The instrument leaves the building

**Duration:** 1:08 – 1:26 · Layer: **`@miadi/ava8`**

**Behavior:** Back to the terminal, and the three movements become one piece:

```
$ npx ava8 symphony --glyphs ebb,slack,flood --title "The Harbour Cycle" -o harbour-cycle.abc
3 movements, 22 beats
Wrote /home/wren/harbour/harbour-cycle.abc
$ npx ava8 serve --port 8480
Ava8 listening on http://127.0.0.1:8480
```

A browser opens on that URL. Three tunes, engraved, in order. Wren presses play
and the cursor runs the whole cycle. They click **Copy link**.

Cut — the film's only cut to another place. A different room, a different screen,
a phone this time. The link arrives. A thumb taps it. The harbour plays.

The second listener is never shown as a face. Only the tap, and the score moving
under it.

**Styling:** The served page exactly as it ships — no restyling for the camera.
The second room is warmer and slightly out of focus; it is somebody else's.

**Layout:** Terminal → browser → a hard cut to a phone in a hand.

**Grounded in:** `ava8 symphony` (`symphonyToAbc` emits multi-tune ABC; the
movement/beat line goes to stderr), `ava8 serve` on plain node `http` answering
on the first request with memory storage and no configuration, the served page's
`?abc=` deep link and Copy-link control.

---

### Scene 6 — The film is made of the thing it is about

**Duration:** 1:26 – 1:30

**Behavior:** The harbour score returns, alone on the paper-white. It shrinks
until it is one frame among many, and the frames fan out into a strip — the
actual frame sequence of the film that has just played. Under the strip, one
command completes:

```
$ npx ava8 frames harbour-cycle.abc -o frames/ --fps 30
Wrote 2700 frames to /home/wren/harbour/frames
```

Type, held for three seconds, then black:

```
npm i @miadi/ava8
```

**Styling:** No logo, no URL card, no music sting. The last sound is the harbour
finishing its phrase — the phrase Scene 1 cut off, now completed.

**Why it closes here:** the film's own frames are output of the package the film
is about, so the last claim it makes is the only one it can make without
asserting anything: *this was made with it.* Scene 1's unfinished phrase
resolving on the final frame is the structural tension closing in the register
the viewer felt it open in — sound, not argument.

---

## Creative Advancement Scenarios

**Creative Advancement Scenario**: A melody becomes readable

**User Intent**: Wren wants their harbour melody to exist as something another
musician can read.
**Current Reality**: The melody exists as a 12-second recording and in memory. Its
reach is one person.
**Natural Progression Steps**:
  1. Writing the tune once as ABC text is enough — `abcBodyToNotes` derives the
     note sequence from that same text, so the melody has one source rather than
     two that can disagree.
  2. `notesToMidiBytes` returns real Standard MIDI File bytes with no browser
     present, so the first proof arrives in a terminal within a minute.
  3. `validateAbc` answers structurally — missing `K:`, body before the key — so
     a malformed tune says which line is wrong instead of engraving to silence.
**Achieved Outcome**: A `.abc` file and a `.mid` file. The melody is now readable
by any notation program on earth and playable by any sequencer.
**Supporting Features**: `abcBodyToNotes`, `notesToMidiBytes`, `validateAbc`,
`parseAbcHeaders`.

---

**Creative Advancement Scenario**: The piece becomes someone else's cosmology

**User Intent**: Wren wants the tool to hold *their* three tide states, not the
four glyphs it shipped with.
**Current Reality**: The package's own cosmology is Chaosophia — spiral, puzzle,
feather, crystal. Wren's piece has nothing to do with any of them.
**Natural Progression Steps**:
  1. `loadMusicData()` takes a whole `Ava8MusicData` object, so the swap is one
     call rather than a fork.
  2. Every glyph accessor reads through the store on each call, so the swap is
     visible immediately and everywhere — including the glyph ring, the symphony
     builder, the CLI and the server's seeded melody list.
  3. `nextGlyph` walks the loaded data rather than a hard-coded list, so a
     three-glyph cosmology cycles through three.
**Achieved Outcome**: `ava8 symphony` with no glyph argument builds *The Harbour
Cycle*, and `ava8 serve` seeds its melody library with ebb, slack and flood.
The tool is now about Wren's piece.
**Supporting Features**: `loadMusicData`, `glyphs()`, `nextGlyph`,
`buildSymphony`, `glyphSeedMelodies`, `ava8 init`, `--music-data`.

---

**Creative Advancement Scenario**: The score sounds where the reader is looking

**User Intent**: Wren wants to follow the music on the notation while it plays.
**Current Reality**: A score on screen and audio are two unrelated events; a
listener has no way to know which note is sounding.
**Natural Progression Steps**:
  1. The engraved tune's `visualObj` is handed to the player, so the score the
     reader sees and the score the timing addresses are one object.
  2. Timing events carry the engraved `<g>` elements, so the highlight lands on
     the note in front of the reader rather than on a detached copy.
  3. The highlight is a class name the consumer chooses, so it belongs to their
     design system.
**Achieved Outcome**: The cursor moves along the visible staff, note by note, in
Wren's colours.
**Supporting Features**: `PlayerOptions.visualObj`, `useAbcCursor`,
`highlightClassName`, `AbcPlayer`.

---

**Creative Advancement Scenario**: The piece reaches a second listener

**User Intent**: Wren wants to send the harbour to a friend and have them hear it
without installing anything.
**Current Reality**: The piece plays on Wren's machine, inside Wren's
application.
**Natural Progression Steps**:
  1. `symphonyToAbc` gathers the three movements into one multi-tune ABC file,
     renumbering `X:` so the tunes can coexist.
  2. `ava8 serve` answers on the first request with in-memory storage, so
     publishing needs no database, no account and no build.
  3. The served page carries the tune in a `?abc=` deep link, so the URL *is* the
     piece.
**Achieved Outcome**: A link. Somebody else's thumb, somebody else's room, the
harbour playing.
**Supporting Features**: `buildSymphony`, `symphonyToAbc`, `ava8 symphony`,
`ava8 serve`, `playerPage`, `memoryStore`.

---

## Data

### FilmFrame

One rendered moment of the film.

- `index: number` — 0-based frame number.
- `timeMs: number` — offset from film start, `index / fps * 1000`.
- `scene: 1 | 2 | 3 | 4 | 5 | 6`.
- `layer: 'none' | 'core' | 'abcjs' | 'react' | 'umbrella'` — which package this
  frame is witnessing; `none` only in scenes 1 and 6.
- `svg: string` — the frame's markup, standalone and `xmlns`-carrying.
- `provenance: string` — the command or call that produced the frame's content.
  Every frame carries one. A frame that cannot name what made it does not ship.

### FilmScore

The soundtrack, which is the subject.

- `abc: string` — *The Harbour Cycle*, multi-tune, as `ava8 symphony` emits it.
- `midi: Uint8Array` — `notesToMidiBytes` output over the loaded cosmology.
- `tempo: 84` — `ava8Config.defaults.tempo`, unchanged.
- `durationMs: number` — derived from the note timeline, not measured by hand.

---

## Capability boundary — what this specification surfaced

Writing the film against the shipped `0.2.0` surface found the boundary in one
place, three times. It is stated plainly here because a specification that
quietly assumes a capability is how the vanilla example came to claim it was
exercising a package it was not.

**Scenes 3 and 6 cannot currently be produced by these packages.**

Verified against the source, not inferred:

1. **No per-note onset timeline, headless.** Nothing in `@miadi/ava8-core`
   returns a time. `abcBodyToNotes` computes exact durations in ticks
   (512 per whole note) and then discards the integer in `ticksToDuration`,
   returning a midi-writer-js token string. `symphonyDurationBeats` returns one
   scalar for the whole piece, counted from `notes.length` rather than from the
   ABC rhythm. There is no `noteAtMs`, no onset array, no duration in
   milliseconds anywhere below abcjs.

2. **No headless score-at-time-T.** `renderScoreToSvgString` takes `(abc, opts)`
   and `SvgExportOptions` has no time member. It also discards its container in a
   `finally`, so the `visualObj` that carries `noteTimings` is unreachable
   through it. `renderScore` returns both, but only into a DOM element the caller
   supplies.

3. **No headless playback clock.** `TimingCallbacks` is constructed only inside
   the player's private `startTiming`, reached only from `play()` after
   `synth.start()` — i.e. only with live audio. Without it, `currentMs` falls
   back to a wall clock unrelated to the score. `AbcjsTimingCallbacks` is
   exported as a **type only**.

So the cursor exists in a browser, driven by sound, and cannot be asked where it
would be at 8400 ms. **The film's central image — a score with the sounding note
lit — is exactly the image the packages cannot render to a file.**

### The structure that resolves it

Not "add a frames feature". The three findings are one seam seen from three
sides: **time is knowledge these packages compute and refuse to return.** Core
computes ticks and returns tokens. abcjs holds `noteTimings` and never reads
them. The player owns a clock and only starts it when audio does.

The resolving move is the same one `0.2.0` made for display — *hand the caller
the thing itself* — applied to time instead of to markup. Each layer returns what
it already knows, at its own seam:

| Layer | `0.3.0` addition | Why it belongs to this layer |
| --- | --- | --- |
| `ava8-core` | `noteTimeline(abc, opts?): NoteOnset[]` — `{ index, startMs, durationMs, pitch, rest }`, from the tick arithmetic that already exists, at a given tempo | Pure music knowledge. No abcjs, no DOM. It is the number `ticksToDuration` throws away. |
| `ava8-abcjs` | `renderScoreFrameToSvgString(abc, { atMs \| noteIndex, cursorClassName, ...SvgExportOptions }): Promise<string>` | Needs `visualObj` + engraved elements; that is exactly what this layer owns and currently destroys before returning. |
| `ava8` | `ava8 frames <file.abc> -o <dir> --fps <n> [--from --to --cursor-class]` — one standalone SVG per frame, zero-padded | The temporal sibling of `tunebook`'s structural split. Same verb shape, same `-o <dir>` contract, same padding rule. |

The symmetry with `tunebook` is the tell that `frames` belongs to the umbrella
rather than being invented for a film: `tunebook` splits one ABC file across
space, `frames` splits it across time, and both write a numbered directory of
standalone SVGs. The verb was implied by the existing shape before the film
asked for it.

**What advances once this resolves**, beyond the film: a score in a static site
generator can carry its own playback cursor with no JavaScript; a test can assert
where the cursor is at a given millisecond instead of asserting that a callback
fired; a practice tool can render a click track aligned to the notation; and any
consumer can produce a shareable animation of their own piece — which is the same
distribution question `@miadi/ava8` was created to answer, asked about motion.

**What is deliberately *not* proposed:** no video encoding, no rasterisation, no
`ffmpeg`, no headless browser. `frames` writes SVG, exactly as `render` and
`tunebook` do. Turning frames into MP4 is `ffmpeg`'s work and belongs to whoever
is making a film, not to a music library. A package that starts shelling out to
encoders has stopped being the thing these four specs describe.

### Resolved — `0.3.0`

All three shipped. Each was verified by execution, not by review.

**The two layers agree, and nothing arranged that.** `noteTimeline` and
`scoreTimings` were implemented independently, in separate packages, by workers
that never saw each other's code. Core derives onsets from tick arithmetic over
the ABC text; abcjs derives them from `setTiming`/`noteTimings` on the engraved
object. Over `harbour.abc` at `Q:1/4=84` both return, to the millisecond:

```
0  714  1429  2143  2857  3571  4286  5000
```

That agreement between the music model and the engraver is a property this
repository previously had no way to even ask about. It is now the strongest
single check on either implementation, and it is worth a test that asserts it
across both packages rather than leaving it as an observation in a document.

**abcjs behaved as its own types declared** — the one thing the specification
could not assume. Under jsdom, `visualObj.noteTimings` is `undefined` before
`setTiming` and an array afterwards, each entry carrying a connected
`SVGGElement`; `setTiming(60, 0)` rescales the whole timeline, so tempo is real
rather than decorative. Had it not, the instruction was to stop and report rather
than ship a frame that quietly came back uncursored.

**The reach that was missing was one line in the wrong place.** The old `finally`
in `renderScoreToSvgString` swept the container away before the `visualObj` could
be asked anything. Teardown now happens after the answer, and
`renderScoreToSvgString`, `renderTunebookToSvgStrings`,
`renderScoreFrameToSvgString` and `scoreTimings` share one engraving path and one
serialiser. Likewise in core: `abcBodyToNotes`'s body became `transcribeAbc`, and
both the token form and the timeline read that one rhythm reader. **Neither layer
gained a second implementation of something it already knew** — which is the
defect class both sibling specs were written to close.

**Held closed by** 379 passing tests, up from 338. The three that carry the most
weight:

- *core* — 240 eighth notes at `Q:84`, where a tick is `5.580357142857143` ms
  with no exact binary form. The test asserts the **wrong-note failure**, not the
  arithmetic: an accumulated running sum reaches `85357.14285714262` against the
  correct `...287`, and `noteAtMs` at the drifted value returns note 238 where
  the exact value returns 239. A test that merely described float error would
  have passed either way.
- *abcjs* — seven frames, seven distinct highlighted elements, engraved notehead
  x strictly increasing `111.19 → 378.09`, the barline crossed at the right
  index. A frozen cursor cannot pass it.
- *ava8* — window frames compared **byte for byte** against the full run's frames
  at the same milliseconds.

**Measured end to end**, as a consumer: `ava8 frames harbour.abc -o frames --fps 12`
wrote 69 standalone SVGs — `ceil(5714 ms × 12 ÷ 1000)`, so the last frame lands
where the music stops rather than where a program guessed — with the lit notehead
advancing `97.4 → 139.8 → 182.3 → 214.9 → 278.1 → 310.7 → 363.0 → 405.4` and the
widest step at the barline. Encoding those to a GIF took one `ffmpeg` invocation
outside the package, which is the boundary this section drew before the code
existed.

**Still open:** the film is specified and its capabilities exist; it has not been
produced. Scenes 1, 2 and 4 need capture that is not a package concern (a voice
memo, terminal sessions at real cadence, an application that is Wren's). Scene 5
needs a second room. Those are a filmmaker's work, and this document is now
sufficient to brief one.

---

## Exportation

### Production

The film renders from one source of truth — a scene manifest naming, per scene,
the commands to run and the frames to keep. Production is:

1. Run every command in the manifest for real, in a clean directory, capturing
   stdout, stderr and every written artifact. **A command that fails stops the
   render.** The film cannot contain a shot the packages did not produce.
2. `ava8 frames` for the score-in-motion passages (scenes 3, 5, 6).
3. Terminal passages captured as real sessions at real typing cadence.
4. Compose to a frame sequence; encode with `ffmpeg` outside the packages.
5. The soundtrack is `harbour-cycle.mid` rendered through a soundfont — the same
   bytes the film shows being written.

### Formats

| Form | Use | Constraint |
| --- | --- | --- |
| SVG frame sequence + `manifest.json` | archival master, re-encodable at any size | every frame carries its `provenance` |
| MP4 1920×1080 30 fps, score audio | README embed, social, conference | ≤ 12 MB |
| GIF 960×540, muted, looping | npm README, where video does not autoplay | ≤ 5 MB |
| Scene 3 alone, 8 s | the single image that carries the packages | ≤ 2 MB |

### Audiences

- **A developer who has not heard of this** meets scenes 1 and 3 and learns that
  a melody becomes an engraved, sounding score in two commands.
- **A composer** meets scene 2's cosmology swap and scene 5's link, and learns
  the tool is not about somebody else's four glyphs.
- **A reviewer of these packages** meets scene 4 and learns the React layer ships
  no CSS and hands over its whole state.
- **A future maintainer** meets this document and learns that the film's own
  frames were produced by the package under test, so a regression in engraving
  breaks the film — which makes the film a test with an audience.

### Held closed by

The film is not a marketing artifact that drifts from the code. Its production
pipeline runs the CLI, so:

- if `render` regresses to the clipped `740`, scene 3's held frame changes size
  and the diff is visible;
- if `symphony` stops emitting three movements for a three-glyph cosmology,
  scene 5's stderr line stops reading `3 movements, 22 beats` and the render
  fails on its own assertion;
- if `frames` drifts from `render`'s standalone SVG contract, scene 6 stops
  being a frame of itself.

A film whose frames are the output of the thing it documents cannot go stale
quietly. That is the same property the tests have, pointed at an audience that
does not read tests.
