import test from "node:test"
import assert from "node:assert/strict"
import { promises as fs } from "node:fs"
import os from "node:os"
import path from "node:path"
import {
  ScoreRecorder,
  ScoreReplaySource,
  summaryPathFor,
  frameFrom,
} from "../dist/index.js"

test("a recorded score is corpus-shaped and replays whole", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "movement-score-"))
  const filepath = path.join(dir, "take.jsonl")

  const recorder = new ScoreRecorder({ filepath, meta: { port: 6448 } })
  await recorder.open()
  recorder.hear(frameFrom([1, 2, 3, 4, 5, 6, 7, 8, 9]))
  recorder.hear({
    values: [9, 8, 7, 6, 5, 4, 3, 2, 1],
    at: new Date(),
    sender: { host: "100.71.17.43", port: 60880 },
    bytes: 60,
    address: "/wek/inputs",
    types: "fffffffff",
  })
  await recorder.close()

  const lines = (await fs.readFile(filepath, "utf8"))
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l))
  assert.equal(lines.length, 2)
  // The corpus fields of the Episode 083 captures, present and shaped.
  for (const line of lines) {
    assert.equal(typeof line.t, "number")
    assert.ok(!Number.isNaN(Date.parse(line.wall_time)))
    assert.equal(line.address, "/wek/inputs")
    assert.equal(line.types, "fffffffff")
    assert.equal(line.values.length, 9)
  }
  assert.deepEqual(lines[1].sender, { host: "100.71.17.43", port: 60880 })
  assert.equal(lines[1].bytes, 60)

  const summary = JSON.parse(await fs.readFile(summaryPathFor(filepath), "utf8"))
  assert.equal(summary.packets, 2)
  assert.deepEqual(summary.value_lengths, { 9: 2 })
  assert.deepEqual(recorder.summary(), summary)

  // Replay it at a fixed tempo; every frame returns.
  const replayed = []
  const replay = new ScoreReplaySource({ filepath, fps: 200 })
  await replay.start((frame) => replayed.push(frame))
  await replay.finished()
  assert.equal(replayed.length, 2)
  assert.deepEqual(replayed[0].values, [1, 2, 3, 4, 5, 6, 7, 8, 9])
  assert.deepEqual(replayed[1].sender, { host: "100.71.17.43", port: 60880 })
  await replay.stop()
  await fs.rm(dir, { recursive: true, force: true })
})

test("replay keeps recorded timing under a rate multiplier", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "movement-replay-"))
  const filepath = path.join(dir, "timed.jsonl")
  // 0.3 s of recorded spacing; at rate 3 it should take about 0.1 s.
  const lines = [
    { t: 1.0, address: "/wek/inputs", types: "f", values: [1] },
    { t: 1.15, address: "/wek/inputs", types: "f", values: [2] },
    { t: 1.3, address: "/wek/inputs", types: "f", values: [3] },
    "not-json-at-all",
    { t: 1.3, address: "/note", types: "s", values: ["skip me"] },
  ]
  await fs.writeFile(
    filepath,
    lines.map((l) => (typeof l === "string" ? l : JSON.stringify(l))).join("\n") + "\n",
  )
  const replay = new ScoreReplaySource({ filepath, rate: 3 })
  const got = []
  const startedAt = Date.now()
  await replay.start((frame) => got.push(frame.values[0]))
  await replay.finished()
  const elapsed = Date.now() - startedAt
  assert.deepEqual(got, [1, 2, 3])
  assert.equal(replay.skipped, 2)
  assert.ok(elapsed >= 60 && elapsed < 1000, `elapsed ${elapsed}ms ~ 100ms`)
  await fs.rm(dir, { recursive: true, force: true })
})
