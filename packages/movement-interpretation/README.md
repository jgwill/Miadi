# @miadi/movement-interpretation

Movement interpreted into musical action while the body moves, not after the take.

A person teaches a provider their gestures from a few examples. Each new movement frame is read at
one of three speeds, and a mapping turns each reading into what the music does now. The mapping is
data: the musical agent that owns it, or the person, can replace it between two frames, and every
version is kept with its owner. Zero dependencies, so it runs in node on a phone in Termux.

## Three tiers

| tier | reads | answers within (default budget) | for |
|---|---|---|---|
| `reflex` | every new frame | 50 ms | a conductor's beat, a strike |
| `phrase` | a window of seconds, every few hundred ms | 2 s | a gesture, a section that opens |
| `composition` | a window of up to a minute, every few seconds | 60 s | a complex reading, often an agent |

Scheduling follows the frames' own clock, so a replayed score is interpreted exactly as the live
one. Latency follows the wall clock and is recorded for every reading and action. An answer after
its budget is still delivered, marked `late`, and counted. Held values (a frame equal to its
predecessor) are dropped before any tier sees them.

## Providers

| provider | family | tier | where it runs |
|---|---|---|---|
| `KnnClassifier` | classification from examples | reflex | anywhere node runs |
| `KnnRegressor` | continuous outputs from examples | reflex | anywhere node runs |
| `DtwRecognizer` | a whole gesture by its shape, at any speed | phrase | anywhere node runs |
| `OutputsProvider` | the newest answer of a model elsewhere (Wekinator over OSC, a Python service) | any | the host pushes answers in |
| your own | anything with `read(input, frameAt)`, sync or async | any | — |

`FrameWindow` keeps the recent past, held values dropped, and gives either the series (for DTW) or
per-channel min, max, mean and standard deviation (for a model trained on windows).

## Example

```ts
import { KnnRegressor, DtwRecognizer, LiveInterpretation } from "@miadi/movement-interpretation"

const reflex = new KnnRegressor({ k: 3, labels: ["strike", "sustain"] })
reflex.add(stillFrame, [0, 0])       // the person shows it, a few times each
reflex.add(downbeatFrame, [1, 0])

const phrase = new DtwRecognizer({ rejectAbove: 0.8 })
phrase.add("circle", recordedCircle)

const live = new LiveInterpretation({
  mapping: {
    owner: "JamAI",
    rules: [
      { output: "strike", above: 0.7, release: 0.3, action: "strike" },
      { label: "circle", minConfidence: 0.5, action: "open-section" },
    ],
  },
  reflex,
  phrase: { provider: phrase, windowMs: 2000, everyMs: 250 },
  onAction: (a) => music.play(a),    // a.kind, a.phase, a.latencyMs, a.late
})

// @miadi/movement-conductor hands it every conducted frame
const conductor = new Conductor({
  source,
  sinks: [{ name: "interpretation", open: async () => {}, hear: (f) => live.hear(f), close: async () => {} }],
})

// later, between two phrases, the agent changes what the gestures mean
live.engine.replace({ owner: "JamAI", note: "section B", rules: [/* ... */] })
```

## Rules

- An `OutputRule` fires on the upward crossing of `above`. With `release` it waits for the output to
  fall under that level before it can fire again (hysteresis). With `hold` it gives `start` and `release`.
- A `LabelRule` fires when a provider's label becomes that label, not while it stays.
- No output and no label means anything by itself. The person's training names them.

## Measuring

`node scripts/bench.mjs` times each provider on the machine it runs on. Run it on the phone.
