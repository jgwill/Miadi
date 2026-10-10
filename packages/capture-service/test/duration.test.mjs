import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"

import { FFPROBE_BINARY, ffprobeDurationArgs, probeDurationSeconds } from "../dist/index.js"

async function file(bytes = 64) {
  const dir = await mkdtemp(path.join(tmpdir(), "capture-duration-"))
  const target = path.join(dir, "take.m4a")
  await writeFile(target, Buffer.alloc(bytes, 1))
  return { dir, target, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

test("ffprobe is asked for the container's duration as a bare number", () => {
  assert.equal(FFPROBE_BINARY, "ffprobe")
  assert.deepEqual(ffprobeDurationArgs("/a/take.m4a"), ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", "/a/take.m4a"])
})

test("a duration is read from ffprobe and kept until the file changes", async () => {
  const f = await file()
  try {
    const calls = []
    const runner = async (binary, args) => (calls.push([binary, args]), "112.556000\n")
    assert.equal(await probeDurationSeconds(f.target, { runner, ffprobePath: "probe-a" }), 112.556)
    assert.equal(await probeDurationSeconds(f.target, { runner, ffprobePath: "probe-a" }), 112.556)
    assert.equal(calls.length, 1, "the second answer comes from the cache")
    assert.deepEqual(calls[0], ["probe-a", ffprobeDurationArgs(f.target)])

    await writeFile(f.target, Buffer.alloc(128, 2))
    await utimes(f.target, new Date(), new Date(Date.now() + 5000))
    assert.equal(await probeDurationSeconds(f.target, { runner, ffprobePath: "probe-a" }), 112.556)
    assert.equal(calls.length, 2, "a changed file is measured again")
  } finally { await f.cleanup() }
})

test("no ffprobe, an unreadable answer or a missing file gives no duration", async () => {
  const f = await file()
  try {
    const fails = async () => { throw new Error("spawn ffprobe ENOENT") }
    assert.equal(await probeDurationSeconds(f.target, { runner: fails, ffprobePath: "probe-b" }), undefined)
    assert.equal(await probeDurationSeconds(f.target, { runner: async () => "N/A\n", ffprobePath: "probe-c" }), undefined)
    assert.equal(await probeDurationSeconds(f.target, { runner: async () => "-3\n", ffprobePath: "probe-d" }), undefined)
    assert.equal(await probeDurationSeconds(path.join(f.dir, "absent.m4a"), { runner: async () => "1" }), undefined)
    assert.equal(await probeDurationSeconds(f.dir, { runner: async () => "1" }), undefined, "a folder is not a take")
  } finally { await f.cleanup() }
})

test("at most four probes run at once", async () => {
  const files = await Promise.all(Array.from({ length: 10 }, (_, i) => file(10 + i)))
  try {
    let running = 0
    let most = 0
    const runner = async () => {
      running++
      most = Math.max(most, running)
      await new Promise((resolve) => setTimeout(resolve, 15))
      running--
      return "1.5"
    }
    const answers = await Promise.all(files.map((f) => probeDurationSeconds(f.target, { runner, ffprobePath: "probe-e" })))
    assert.deepEqual(answers, Array(10).fill(1.5))
    assert.equal(most, 4)
  } finally { await Promise.all(files.map((f) => f.cleanup())) }
})

test("a failure to run ffprobe is asked again next time; a definite no-duration is kept", async () => {
  const f = await file()
  try {
    let calls = 0
    const flaky = async () => {
      calls++
      if (calls === 1) throw Object.assign(new Error("timed out"), { killed: true, signal: "SIGTERM" })
      return "112.556\n"
    }
    assert.equal(await probeDurationSeconds(f.target, { runner: flaky }), undefined)
    assert.equal(await probeDurationSeconds(f.target, { runner: flaky }), 112.556, "the timeout was not remembered")
    assert.equal(calls, 2)

    let asked = 0
    const none = async () => (asked++, "N/A\n")
    assert.equal(await probeDurationSeconds(f.target, { runner: none }), undefined)
    assert.equal(await probeDurationSeconds(f.target, { runner: none }), undefined)
    assert.equal(asked, 1, "ffprobe's own no-duration is an answer")
  } finally { await f.cleanup() }
})

test("an injected runner's answers are its own", async () => {
  const f = await file()
  try {
    assert.equal(await probeDurationSeconds(f.target, { runner: async () => "7" }), 7)
    assert.equal(await probeDurationSeconds(f.target, { runner: async () => "9" }), 9, "another runner is asked, not served the first one's answer")
  } finally { await f.cleanup() }
})

test("probes that keep arriving run at most four at once", async () => {
  const files = await Promise.all(Array.from({ length: 6 }, (_, i) => file(40 + i)))
  try {
    let running = 0
    let most = 0
    const gates = []
    const runner = () => {
      running++
      most = Math.max(most, running)
      return new Promise((resolve) => gates.push(() => { running--; resolve("2") }))
    }
    const first = files.slice(0, 5).map((f) => probeDurationSeconds(f.target, { runner }))
    while (gates.length < 4) await new Promise((resolve) => setImmediate(resolve))
    gates.shift()() // one finishes
    const late = probeDurationSeconds(files[5].target, { runner }) // and a sixth arrives
    for (let i = 0; i < 20 && gates.length < 5; i++) await new Promise((resolve) => setImmediate(resolve))
    while (gates.length) {
      gates.shift()()
      for (let i = 0; i < 5; i++) await new Promise((resolve) => setImmediate(resolve))
    }
    assert.deepEqual(await Promise.all([...first, late]), Array(6).fill(2))
    assert.equal(most, 4)
  } finally { await Promise.all(files.map((f) => f.cleanup())) }
})
