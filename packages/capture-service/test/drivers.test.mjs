import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, writeFile, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { Recorder } from "@miadi/capture"
import {
  ConcatSegmentJoiner,
  FileImportDriver,
  MissingImportSourceError,
  TermuxMicrophoneDriver,
  concatListContent,
  ffmpegJoinArgs,
  FfmpegSegmentJoiner,
  supportsImport,
  termuxInfoArgs,
  termuxStartArgs,
  termuxStopArgs,
  waitForFileReady,
} from "../dist/index.js"

async function freshDir() {
  return mkdtemp(path.join(tmpdir(), "capture-service-test-"))
}

// ── Termux command construction — the ancestor's exact shape ────────────────

test("termux start args carry -f -l -e -r as the ancestor did", () => {
  assert.deepEqual(termuxStartArgs("/sdcard/take.m4a"), [
    "-f", "/sdcard/take.m4a", "-l", "0", "-e", "aac", "-r", "44100",
  ])
  assert.deepEqual(
    termuxStartArgs("/x.opus", { encoder: "opus", sampleRate: 48000, limitSeconds: 30 }),
    ["-f", "/x.opus", "-l", "30", "-e", "opus", "-r", "48000"],
  )
})

test("termux stop is -q, info is -i", () => {
  assert.deepEqual(termuxStopArgs(), ["-q"])
  assert.deepEqual(termuxInfoArgs(), ["-i"])
})

test("termux driver drives the binary through the runner, no shell", async () => {
  const calls = []
  const dir = await freshDir()
  try {
    const filepath = path.join(dir, "take.m4a")
    const driver = new TermuxMicrophoneDriver({
      runner: async (binary, args) => {
        calls.push({ binary, args })
        if (args[0] === "-q") await writeFile(filepath, "captured-audio")
        return args[0] === "-i" ? '{"isRecording": false}' : ""
      },
      readyTimeoutMs: 2000,
      readyIntervalMs: 10,
    })
    await driver.start(filepath)
    assert.equal(await driver.isCapturing(), false) // asked of the device itself
    await driver.stop()
    assert.equal(calls[0].binary, "termux-microphone-record")
    assert.deepEqual(calls[0].args, ["-f", filepath, "-l", "0", "-e", "aac", "-r", "44100"])
    assert.deepEqual(calls[2].args, ["-q"])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("termux driver: stop with no capture refuses; garbage info reads idle", async () => {
  const driver = new TermuxMicrophoneDriver({
    runner: async () => "not json at all",
  })
  await assert.rejects(() => driver.stop(), /not capturing/)
  assert.equal(await driver.isCapturing(), false)
})

test("termux stop fails plainly when the file never finalizes", async () => {
  const driver = new TermuxMicrophoneDriver({
    runner: async () => "",
    readyTimeoutMs: 50,
    readyIntervalMs: 10,
  })
  await driver.start("/nonexistent/never.m4a")
  await assert.rejects(() => driver.stop(), /never finalized/)
})

// ── The ready-wait — the ancestor's stability rule, made async ──────────────

test("waitForFileReady: a fresh file must hold a stable signature twice", async () => {
  const now = Date.now()
  const signatures = [
    null, // not there yet
    { size: 10, mtimeMs: now }, // growing
    { size: 20, mtimeMs: now }, // still growing
    { size: 20, mtimeMs: now }, // stable once
    { size: 20, mtimeMs: now }, // stable twice → ready
  ]
  let i = 0
  const ready = await waitForFileReady("/x", {
    timeoutMs: 2000,
    intervalMs: 1,
    statFn: async () => {
      const sig = signatures[Math.min(i++, signatures.length - 1)]
      if (!sig) throw new Error("ENOENT")
      return sig
    },
  })
  assert.equal(ready, true)
  assert.ok(i >= 4)
})

test("waitForFileReady: an old file is already stable; absence times out", async () => {
  const old = await waitForFileReady("/x", {
    timeoutMs: 500,
    intervalMs: 1,
    statFn: async () => ({ size: 5, mtimeMs: Date.now() - 10_000 }),
  })
  assert.equal(old, true)

  const gone = await waitForFileReady("/x", {
    timeoutMs: 30,
    intervalMs: 5,
    statFn: async () => {
      throw new Error("ENOENT")
    },
  })
  assert.equal(gone, false)
})

// ── ffmpeg join — the ancestor's concat contract ────────────────────────────

test("concat list quotes every path and escapes single quotes", () => {
  assert.equal(
    concatListContent(["/a/one.m4a", "/b/it's.m4a"]),
    "file '/a/one.m4a'\nfile '/b/it'\\''s.m4a'\n",
  )
})

test("ffmpeg join args are the ancestor's: -y -f concat -safe 0 -c copy", () => {
  assert.deepEqual(ffmpegJoinArgs("/tmp/list.txt", "/out/take.m4a"), [
    "-y", "-f", "concat", "-safe", "0", "-i", "/tmp/list.txt", "-c", "copy", "/out/take.m4a",
  ])
})

test("ffmpeg joiner writes the list, runs the command, keeps the segments", async () => {
  const dir = await freshDir()
  try {
    const segA = path.join(dir, "s1.m4a")
    const segB = path.join(dir, "s2.m4a")
    await writeFile(segA, "aaa")
    await writeFile(segB, "bbb")
    const output = path.join(dir, "take.m4a")
    let seen = null
    const joiner = new FfmpegSegmentJoiner({
      runner: async (binary, args) => {
        const listPath = args[args.indexOf("-i") + 1]
        seen = { binary, args, list: await readFile(listPath, "utf8") }
        await writeFile(args[args.length - 1], "joined")
        return ""
      },
    })
    await joiner.join([segA, segB], output)
    assert.equal(seen.binary, "ffmpeg")
    assert.equal(seen.list, `file '${segA}'\nfile '${segB}'\n`)
    assert.equal(await readFile(output, "utf8"), "joined")
    // Segments are never the joiner's to delete.
    assert.ok((await stat(segA)).isFile())
    assert.ok((await stat(segB)).isFile())
    // The list file is cleaned away.
    const listPath = seen.args[seen.args.indexOf("-i") + 1]
    await assert.rejects(() => stat(listPath))
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// ── The file-import driver — the reference cycle, no microphone ─────────────

test("file-import: a full recorder cycle ingests an existing file as a take", async () => {
  const dir = await freshDir()
  try {
    const source = path.join(dir, "field-notes.wav")
    await writeFile(source, "wave-bytes")
    const driver = new FileImportDriver()
    assert.equal(supportsImport(driver), true)
    driver.setSource(source)
    const recorder = new Recorder({
      driver,
      recordingsDir: path.join(dir, "takes"),
      device: "gaia",
      extension: "wav",
      now: () => new Date(2026, 7, 9, 12, 0, 0),
    })
    const started = await recorder.start({ composition: "ep318-doorknob" })
    assert.equal(started.filename, "260809120000.wav")
    const take = await recorder.stop()
    assert.equal(take.origin, "captured")
    assert.equal(await readFile(take.filepath, "utf8"), "wave-bytes")
    assert.equal(take.context.composition, "ep318-doorknob")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("file-import refuses to start with no source — rejection writes nothing", async () => {
  const driver = new FileImportDriver()
  await assert.rejects(() => driver.start("/tmp/x.m4a"), MissingImportSourceError)
  assert.equal(await driver.isCapturing(), false)
})

test("concat joiner concatenates bytes in order and keeps segments", async () => {
  const dir = await freshDir()
  try {
    const s1 = path.join(dir, "s1")
    const s2 = path.join(dir, "s2")
    await writeFile(s1, "one-")
    await writeFile(s2, "two")
    const out = path.join(dir, "joined")
    await new ConcatSegmentJoiner().join([s1, s2], out)
    assert.equal(await readFile(out, "utf8"), "one-two")
    assert.ok((await stat(s1)).isFile())
    assert.ok((await stat(s2)).isFile())
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
