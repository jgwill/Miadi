# @miadi/movement-conductor

Movement conducted into musical expression — one source, many listeners.

In the Miadi stack, this package belongs to the studio. It turns a body's movement, read from
a phone's sensors, into a stream a machine-learning instrument can play from, and records the
same stream as a take that can perform again later.

The phone's sensors are sections of an orchestra: each reports at its own
cadence. The conductor holds the latest frame and, at each beat of the chosen
tempo, gives it to every listener at once — the machine-listener (Wekinator,
`/wek/inputs`, nine float channels), the score being recorded, and live
meters. **Recording and performing are one gesture heard by different
listeners.**

The score format is line-per-packet JSONL with a summary sidecar, compatible with earlier
movement captures, so old and new scores are one corpus and every capture can perform again
through `ScoreReplaySource`.

## The frame contract

| Channels | Meaning | Unit |
|----------|---------|------|
| 1–3 | user acceleration (gravity removed), x y z | g |
| 4–6 | rotation rate, x y z | rad/s |
| 7–9 | attitude — roll, pitch, azimuth/yaw | rad |

## Pieces

- `Conductor` — one `MovementSource` → many `MovementSink`s, with an optional
  tempo (fps) that holds each section's last note between beats.
- Sources: `OscListenerSource` (the wire), `ScoreReplaySource` (the corpus as an
  instrument); the Android sender lives in `@miadi/termux-motion`.
- Sinks: `WekinatorSink`, `ScoreRecorder` (JSONL + `*.summary.json`),
  `LiveTap`.
- `MovementCaptureDriver` — implements `@miadi/capture`'s `CaptureDriver`, so
  a movement score is a **take**: TLID-named, in the take library, with
  provenance that survives a restart (`extension: "jsonl"`).
- `MovementStudio` — the studio's state machine, `idle → performing |
  replaying → idle`. A perform conducts the body to Wekinator, to the page's
  `onFrame`, and into a take when asked (`<tlid>_movement.jsonl`, recorded in
  the take library, handed to the host's `onTake`). A replay plays a listed
  take onto the wire and returns to idle when it ends. `rateReading()` counts
  the source's own frame arrivals, and is null when idle or stale. The host
  passes the body (`createSource`: `TermuxSensorSource` on a phone,
  `OscListenerSource` on a server) and where a take goes after it is named
  (a composition, through `@miadi/musical-composition`). A scores folder a
  perform, replay or listing names is refused unless its real path, symlinks
  followed, sits inside a `scoresRoots` entry (default: the scores folder
  itself). One start and one stop at a time: a second perform or replay while
  one runs is refused, and a stop called twice is one stop.
- `SummaryAccumulator` — the honest reading: per-channel stats, acceleration
  and rotation magnitudes, and rate fields that keep partial performances
  truthful.

## The return path — live interpretation

The conductor sends frames to the trained model on `/wek/inputs`. The model answers on
`/wek/outputs`, and these three pieces hear that answer while the body is still moving:

- `WekinatorOutputListener` binds the model's output port (default 12000), yields each answer
  with its wire truth, and counts and names every packet that is not one (another address,
  a non-numeric argument, a parse error).
- `LiveInterpreter` is a sink. It keeps the newest **new** frame (held values are the transport)
  and joins it to each answer as one `Interpretation`: the outputs, the person's names for them
  (`labels`, in the project's output order), the frame it answered, the frame's age, and `stale`
  when no frame is fresher than `staleAfterMs` (default 250 ms).
- `HeldValueGate` wraps any sink so it hears new values only, the live form of `dedupe`.

```ts
import { Conductor, WekinatorSink, LiveInterpreter, WekinatorOutputListener } from "@miadi/movement-conductor"

const interpreter = new LiveInterpreter({
  labels: ["strike", "sustain", "turn"],            // as the person trained them
  onInterpretation: (i) => musicalAgent.hear(i),   // on the fly, not after the take
})
const conductor = new Conductor({ source, sinks: [new WekinatorSink({ host: "eury" }), interpreter] })
const answers = new WekinatorOutputListener({ onOutput: (o) => interpreter.interpret(o) })
await answers.start()
await conductor.start()
```

Nothing here gives an output a meaning: an unnamed output stays a number, and turning an
interpretation into a musical action belongs to the layer that receives it.

## Reading a score back — the `analysis` subpath

`@miadi/movement-conductor/analysis` turns recorded frames into the musical
answers the atelier needs: the real new-value rate, per-second magnitudes,
onsets, an unwrapped heading, compass sextants, and stillness spans.

**Every measure is `@miadi/ava8-measure/movement`'s**, ported from the Python
and verified against it on nine real captures. This module implements none of
them; it is an adapter, re-exports the whole measure set, and owns exactly one
thing — the timebase.

```ts
import { readFile } from "node:fs/promises"
import { analyzeScoreText } from "@miadi/movement-conductor/analysis"

const a = analyzeScoreText(await readFile(score, "utf8"))
a.timebase.recordedTakeTiming   // true — the score's own t
a.dedupe.heldRatio              // 0.76: the transport, not the body
a.onsets.times                  // where a note is struck
a.stillness.cuts                // where the sections open
```

The subpath is separate on purpose: importing the package root never loads the
measure set.

### Dedupe is the first act

A packet whose values equal its predecessor's is a **held value, not a
measurement** — the OSC literature's standard mitigation for UDP's non-assured
delivery, which the conductor's tempo mode performs on purpose. Measured on the
capture of 2026-08-16 17:14: 1627 packets over 16.6 s, 98 Hz of packets, of
which **1232 repeat the previous value**. The 395 new values are 23.8 Hz with a
41 ms median gap.

Onsets on the raw stream: **28 attacks spaced 120–133 ms** — regular, credible,
entirely false. That is the staircase, not a body. Deduped: **15 attacks, 153 to
1481 ms** — two bursts around a silence, which is a musical form. So `analyze` dedupes before every measure except `rates`, which must see
the raw stream because the held count is its subject, and reports that it did in
`analysis.dedupe`.

### The timebase, which is the whole of the adaptation

`MovementFrame` carries `at: Date` and **no `t`**. `ScoreRecorder.hear()`
synthesises `t` as monotonic seconds-since-open; `ScoreReplaySource` reads that
`t` back and **discards it**, emitting a fresh `at`. So `t` is reconstructed —
from the JSONL field when reading a score, from `at` deltas when handed frames:

| given | `t` from | the take that was recorded? |
|---|---|---|
| score JSONL text | the score's own `t` | yes |
| frames declared `live` | `at` deltas — arrival is the clock | yes, at ms resolution |
| frames declared `replay` | the *replay's* arrival times | **no** |
| frames, origin undeclared | `at` deltas | **cannot tell**, and it says so |

`timebase.recordedTakeTiming` is `true`, `false`, or `null` — and `null` means
*nobody could tell*, never *no*.

### Two facts it carries rather than rediscovers

- **The capture declares no units.** Its own field ledger says the channel
  semantic map is absent, so every number comes back bare. The music is built
  from ratios, so nothing is lost — a unit invented here would be a claim
  nobody can support. `heading.turnDegrees` is the one honest exception: a
  difference of an unwrapped heading is a ratio of angles.
- **`sextants` does not need an unwrapped heading.** It takes the heading
  modulo a turn, so wrapped and unwrapped input give the identical sequence —
  measured, against a widely-repeated claim to the contrary. `unwrapHeading`
  stays mandatory for reading the heading as a **path**: on a synthetic turn
  the raw channel reports +331° where the body turned −29°.
