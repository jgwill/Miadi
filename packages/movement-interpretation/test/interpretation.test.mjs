import test from "node:test"
import assert from "node:assert/strict"
import {
  KnnClassifier,
  KnnRegressor,
  DtwRecognizer,
  dtwDistance,
  FrameWindow,
  MappingEngine,
  LiveInterpretation,
  OutputsProvider,
  DEFAULT_BUDGET_MS,
} from "../dist/index.js"

const T0 = Date.parse("2026-11-29T12:00:00.000Z")
const at = (ms) => new Date(T0 + ms)
const frame = (ms, ...values) => ({ values, at: at(ms) })

test("kNN classifies from a handful of examples, the nearest breaking ties", () => {
  const knn = new KnnClassifier({ k: 3 })
  knn.add([0, 0], "still")
  knn.add([0.1, 0], "still")
  knn.add([1, 1], "raise")
  knn.add([0.9, 1.1], "raise")
  assert.deepEqual(knn.classify([0.95, 1]), { label: "raise", confidence: 2 / 3 })
  assert.equal(knn.classify([0.02, 0]).label, "still")
  const tie = new KnnClassifier({ k: 2 })
  tie.add([0], "a")
  tie.add([1], "b")
  assert.equal(tie.classify([0.4]).label, "a")
  assert.throws(() => new KnnClassifier().classify([0]), /no examples/)
  assert.throws(() => knn.classify([1, 2, 3]), /input width/)
})

test("kNN regression averages the nearest targets and names the outputs", () => {
  const r = new KnnRegressor({ k: 2, labels: ["strike", "sustain"] })
  r.add([0], [0, 1])
  r.add([1], [1, 0])
  r.add([10], [5, 5])
  assert.deepEqual(r.predict([0.5]), [0.5, 0.5])
  assert.deepEqual(r.read([0.5], at(0)).outputs, { strike: 0.5, sustain: 0.5 })
})

test("DTW recognises a gesture played slower, and rejects what is like nothing", () => {
  const up = [[0], [1], [2], [3]]
  const down = [[3], [2], [1], [0]]
  assert.equal(dtwDistance(up, up), 0)
  const slowUp = [[0], [0], [1], [1], [2], [2], [3], [3]]
  const dtw = new DtwRecognizer({ rejectAbove: 0.5 })
  dtw.add("up", up)
  dtw.add("down", down)
  assert.equal(dtw.recognize(slowUp).label, "up")
  assert.equal(dtw.recognize([[40], [41], [42]]), null)
})

test("a window drops held values, keeps its span and gives WekiInputHelper-style features", () => {
  const w = new FrameWindow(1000)
  assert.equal(w.push(frame(0, 1, 10)), true)
  assert.equal(w.push(frame(10, 1, 10)), false)
  w.push(frame(500, 3, 10))
  w.push(frame(1400, 5, 10))
  assert.equal(w.held(), 1)
  assert.equal(w.size(), 2)
  // channel 0: min 3 max 5 mean 4 sd 1; channel 1: 10 10 10 0
  assert.deepEqual(w.features(), [3, 5, 4, 1, 10, 10, 10, 0])
})

test("an output rule fires on the upward crossing, holds, and releases with hysteresis", () => {
  const engine = new MappingEngine({
    owner: "JamAI",
    rules: [{ output: "strike", above: 0.7, release: 0.3, hold: true, action: "sustain" }],
  })
  const reading = (v, ms) => ({ provider: "p", tier: "reflex", outputs: { strike: v }, frameAt: at(ms), at: at(ms) })
  const phases = []
  for (const [v, ms] of [[0.2, 0], [0.8, 10], [0.9, 20], [0.5, 30], [0.2, 40], [0.8, 50]]) {
    for (const a of engine.apply(reading(v, ms), at(ms + 5))) phases.push(`${a.phase}@${ms}:${a.latencyMs}`)
  }
  assert.deepEqual(phases, ["start@10:5", "release@40:5", "start@50:5"])
})

test("a label rule fires when the label changes to it, and a replaced mapping is versioned with its owner", () => {
  const engine = new MappingEngine({ owner: "Mia", rules: [{ label: "raise", minConfidence: 0.5, action: "open-section" }] })
  const r = (label, confidence) => ({ provider: "knn", tier: "phrase", label, confidence, frameAt: at(0), at: at(0) })
  assert.equal(engine.apply(r("raise", 0.9), at(1)).length, 1)
  assert.equal(engine.apply(r("raise", 0.9), at(2)).length, 0, "the same label again is not a new gesture")
  engine.apply(r("still", 1), at(3))
  assert.equal(engine.apply(r("raise", 0.2), at(4)).length, 0, "under the confidence asked")
  const v = engine.replace({ owner: "JamAI", note: "section B", rules: [{ label: "still", action: "tempo", params: { bpm: 60 } }] })
  assert.equal(v, 1)
  const [a] = engine.apply(r("still", 1), at(5))
  assert.equal(a.kind, "tempo")
  assert.equal(a.mappingVersion, 1)
  assert.deepEqual(engine.versions().map((x) => x.owner), ["Mia", "JamAI"])
})

function performance() {
  // a strike gesture every 400 ms, held values in between, 2 s long
  const frames = []
  for (let ms = 0; ms <= 2000; ms += 20) {
    const phase = ms % 400
    const v = phase < 60 ? 1 : 0
    frames.push(frame(ms, v, phase / 400))
    frames.push(frame(ms + 5, v, phase / 400)) // the transport repeats it
  }
  return frames
}

function rig(now, compositionDelayMs = 0) {
  const reflex = new KnnRegressor({ k: 1, labels: ["strike"] })
  reflex.add([0, 0], [0])
  reflex.add([1, 0], [1])
  const phrase = new DtwRecognizer()
  phrase.add("pulse", [[1, 0], [0, 0.2], [0, 0.5]])
  phrase.add("rest", [[0, 0], [0, 0], [0, 0]])
  const composition = {
    name: "agent",
    tier: "composition",
    read: (features, frameAt) =>
      new Promise((resolve) =>
        setTimeout(() => resolve({ provider: "agent", tier: "composition", label: features[5] > 0.5 ? "active" : "calm", frameAt, at: new Date() }), compositionDelayMs),
      ),
  }
  const actions = []
  const live = new LiveInterpretation({
    mapping: {
      owner: "JamAI",
      rules: [
        { output: "strike", above: 0.5, action: "strike" },
        { label: "pulse", action: "tempo" },
        { label: "active", action: "register-shift" },
      ],
    },
    reflex,
    phrase: { provider: phrase, windowMs: 300, everyMs: 200 },
    composition: { provider: composition, windowMs: 2000, everyMs: 1000, input: "features" },
    onAction: (a) => actions.push(a),
    now,
  })
  return { live, actions }
}

test("three tiers run on the frames' own clock; held values never reach a tier", async () => {
  let wall = T0
  const { live, actions } = rig(() => new Date(wall))
  for (const f of performance()) {
    wall = f.at.getTime() + 3
    live.hear(f)
  }
  await live.settled()
  const s = live.stats()
  const strikes = actions.filter((a) => a.kind === "strike")
  assert.equal(strikes.length, 6, "one strike per gesture, 0 to 2000 ms every 400 ms")
  assert.ok(strikes.every((a) => a.tier === "reflex" && a.latencyMs === 3 && !a.late))
  assert.equal(s.reflex.readings, 101, "one reading per new frame, none for the repeats")
  assert.ok(s.phrase.readings >= 9 && s.phrase.readings <= 10)
  assert.equal(s.composition.readings, 2)
  assert.equal(s.reflex.late, 0)
})

test("the same performance replayed gives the same actions", async () => {
  const run = async () => {
    let wall = T0
    const { live, actions } = rig(() => new Date(wall))
    for (const f of performance()) {
      wall = f.at.getTime() + 3
      live.hear(f)
    }
    await live.settled()
    return actions.map((a) => `${a.tier}:${a.kind}:${a.phase}:${a.reading.frameAt.getTime() - T0}`)
  }
  assert.deepEqual(await run(), await run())
})

test("a composition reading after its budget is delivered, marked late and counted", async () => {
  let wall = T0
  const { live, actions } = rig(() => new Date(wall))
  live.hear(frame(0, 0, 0))
  live.hear(frame(1000, 0, 0.9))
  wall = T0 + 1000 + DEFAULT_BUDGET_MS.composition + 1
  await live.settled()
  const shift = actions.find((a) => a.kind === "register-shift")
  assert.ok(shift)
  assert.equal(shift.late, true)
  assert.equal(live.stats().composition.late, 1)
})

test("a model answering elsewhere feeds the reflex tier, and a stale answer strikes nothing", () => {
  const wek = new OutputsProvider({ name: "wekinator", labels: ["strike"], maxAgeMs: 100 })
  const actions = []
  const live = new LiveInterpretation({
    mapping: { owner: "person", rules: [{ output: "strike", above: 0.5, action: "strike" }] },
    reflex: wek,
    onAction: (a) => actions.push(a),
    now: () => at(30),
  })
  live.hear(frame(0, 0.1))
  wek.push([0.9], at(20))
  live.hear(frame(25, 0.2))
  assert.equal(actions.length, 1)
  assert.equal(actions[0].reading.provider, "wekinator")
  wek.push([0.1], at(30))
  wek.push([0.9], at(40))
  live.hear(frame(500, 0.3))
  assert.equal(actions.length, 1, "an answer 460 ms from the frame is not given")
})
