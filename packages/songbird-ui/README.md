# @miadi/songbird-ui

React surface for a Songbird take, from `@miadi/songbird`.

| Export | What it is |
|---|---|
| `PianoRoll` | The roll of a sung take: a row per pitch sung, a block per note (green in tune, amber off by more than 15 cents, its cents in the tooltip), ghosts where alignment moved a note, beat lines when a grid applied, and an optional playhead. |
| `SongbirdTakeCard` | The whole take: its files and key, notes and length, the roll, ▶ Play take (triangle tones) and ♫ Voice, each turning to ■ Stop while it plays, where the take stands, the singer's written note, the host's actions (`expanded` for one that opens part of the card), and `unfold`, a host's plan drawn inside the card. |
| `clockOf`, `placementOf` | `75.4` → `1:15`; the sentence saying where a take stands. |
| `LiveNoteLane` | While a phrase is sung: a REC mark, the last notes that held (the newest brightest), the time sung. |
| `useLivePitch(stream, { keep })` | The notes heard on a microphone stream through `@miadi/songbird` `listenToPitch`, oldest first; empty while the stream is null. |
| `usePitchSession(stream, { keep })` | What a session of singing says, through `listenToPitch`'s `onRead`: the level, the pitch heard, the trail of notes that held, the twelve-class histogram, the probable key, notes, seconds, and `quiet`. It keeps its readings when the stream goes and adds a new stream's to them, until `clear()`. |
| `SongbirdPractice({ session, recording })` | gmtermux's Songbird page as one panel: `PitchTuner` (state line, signal bar with the take's gate, note, Hz, flat-to-sharp bar, quiet warning), `NoteTrail`, `KeyPanel`, `NoteHistogram`, `PitchStats`. Each is exported alone. |
| `@miadi/songbird-ui/styles.css` | The card, the roll and the lane dressed, 44 px controls. Import it once. |

```tsx
import { LiveNoteLane, SongbirdTakeCard, useLivePitch } from "@miadi/songbird-ui"
import "@miadi/songbird-ui/styles.css"

const heard = useLivePitch(singing ? stream : null)   // while the phrase is sung
{singing ? <LiveNoteLane notes={heard} seconds={seconds} /> : null}

if (!take) return null            // nothing was recorded

<SongbirdTakeCard
  take={take}                     // runTakeChain's answer
  bpm={92}
  aligned
  noteField
  voiceUrl={`/api/recordings/${take.voice}`}
  actions={[
    { label: "Keep", kind: "keep", onClick: ({ note }) => attachTake(take, slug, title, note) },
    { label: "Sing again", kind: "retake", onClick: retake },
  ]}
/>
```

Audio is created only when a person presses play, and closed when the card
unmounts. Pressing a note auditions it. `createAudioContext` replaces Web
Audio for a host or a test.

Colours are CSS variables with fallbacks: `--sbtc-edge`, `--sbtc-faint`,
`--sbtc-good`, `--sbtc-off`, `--sbtc-ground`, `--sbtc-record`, and for the
stylesheet `--sbtc-surface`, `--sbtc-text`, `--sbtc-dim`, `--sbtc-border`,
`--sbtc-accent`, `--sbtc-live`. Set them on any ancestor. Class names
start with `sbtc-`: a note block is `sbtc-block` (with `sbtc-in-tune` or
`sbtc-off-tune`), and `sbtc-note` is the singer's note field.

### The tuner and the session (0.2.0)

`usePitchSession` and `SongbirdPractice` bring gmtermux's Songbird page
(`web/pixel/views/songbird.js`) to a React host: Practice with the microphone
open and nothing recorded, the tuner while a take is captured, and the trail,
key, distribution and numbers kept until the singer clears them. The numbers
are the page's: a note within 5 cents is in tune on the tuner, the signal bar
is RMS × 500 percent, the key is read every third held read.

One reading the page did not give: `quiet`. When a voice is heard and the
loudest read of the last two seconds stays under RMS 0.01, the gate a saved take
is read with, `PitchTuner` says so in `--sbtc-quiet` (default `#ff7b72`), with
the level in dBFS. A hum recorded from an iPhone held away from the singer
peaked at −32 dBFS and its take kept one note of 28 (ava005, 2026-12-14). The
tuner hears such a voice down to RMS 0.002 so it can say so; the trail still
counts notes from 0.005, as gmtermux did. Class names start with `sbpt-` (the
tuner) and `sbps-` (the session).

Since 0.3.0 the tuner opens with a state line, `tunerState(listening, recording)`:
a pulsing dot and "Listening" (`--sbtc-on`, default `#6cc28a`), a red dot and
"Recording 0:04" when the host passes `recording` (seconds of the take), or a
dashed ring and "Microphone off", where the last note stays but dims. The signal
bar marks the take's gate (`gate`, default 0.01, −40 dBFS). Under the tuner one
line reads "Loudest −30 dBFS · a take needs −40", and becomes the warning "⚠ Too
quiet: −42 dBFS · come closer" in the same place, so nothing below it moves; a
hidden `role="status"` gives screen readers the full sentence once. The empty
part of both bars is `--sbtc-track`, edged by `--sbtc-track-edge`.
