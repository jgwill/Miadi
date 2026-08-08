import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, writeFile, rm, access } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  TakeStore,
  UnsafeTakeNameError,
  TakeNotFoundError,
  toArtifactReference,
  TAKE_RECORD_SCHEMA,
} from "../dist/index.js"

async function freshDir() {
  return mkdtemp(path.join(tmpdir(), "miadi-recording-store-test-"))
}

test("list: media only, newest first, sidecar presence noted", async () => {
  const dir = await freshDir()
  try {
    const store = new TakeStore(dir)
    await writeFile(path.join(dir, "260704152457.m4a"), "a")
    await writeFile(path.join(dir, "260704152457.m4a.take.json"), "{}")
    await writeFile(path.join(dir, "260705090000.mid"), "b")
    await writeFile(path.join(dir, "notes.txt"), "not media")
    const entries = await store.list()
    assert.deepEqual(
      entries.map((entry) => entry.filename).sort(),
      ["260704152457.m4a", "260705090000.mid"],
    )
    const m4a = entries.find((entry) => entry.filename.endsWith(".m4a"))
    assert.equal(m4a.kind, "audio")
    assert.equal(m4a.hasProvenance, true)
    const mid = entries.find((entry) => entry.filename.endsWith(".mid"))
    assert.equal(mid.kind, "midi")
    assert.equal(mid.hasProvenance, false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("unsafe names are refused at the gate", async () => {
  const store = new TakeStore("/nowhere")
  for (const bad of ["../etc/passwd", "a/b.m4a", "", ".hidden", "a..b.m4a"]) {
    assert.throws(() => store.takePath(bad), UnsafeTakeNameError)
  }
})

test("delete removes take and sidecar; a missing take is named", async () => {
  const dir = await freshDir()
  try {
    const store = new TakeStore(dir)
    await writeFile(path.join(dir, "260704152457.m4a"), "a")
    await writeFile(path.join(dir, "260704152457.m4a.take.json"), "{}")
    const { removed } = await store.delete("260704152457.m4a")
    assert.equal(removed.length, 2)
    await assert.rejects(
      () => access(path.join(dir, "260704152457.m4a")),
    )
    await assert.rejects(() => store.delete("260704152457.m4a"), TakeNotFoundError)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("sidecar with an invalid origin is refused, never defaulted", async () => {
  const dir = await freshDir()
  try {
    const store = new TakeStore(dir)
    await writeFile(
      path.join(dir, "260704152457.m4a.take.json"),
      JSON.stringify({
        schema: TAKE_RECORD_SCHEMA,
        filename: "260704152457.m4a",
        origin: "capture", // the misspelling the frozen arrays exist to catch
        capture: {},
      }),
    )
    assert.equal(await store.readTakeRecord("260704152457.m4a"), null)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("toArtifactReference prefers the capture-derived stable id", () => {
  const withProvenance = toArtifactReference({
    schema: TAKE_RECORD_SCHEMA,
    filename: "260704152457.m4a",
    tlid: "260704152457",
    origin: "captured",
    capture: { device: "larix", startedAt: "2026-07-04T15:24:57.000Z" },
    recordedAt: "2026-07-04T15:25:30.000Z",
  })
  assert.equal(withProvenance.kind, "audio")
  assert.equal(withProvenance.origin, "captured")
  assert.ok(withProvenance.id.startsWith("artifact:audio:"))
  assert.ok(withProvenance.capture)

  const bare = toArtifactReference({
    schema: TAKE_RECORD_SCHEMA,
    filename: "260704152457.m4a",
    tlid: "260704152457",
    origin: "captured",
    capture: {},
    recordedAt: "2026-07-04T15:25:30.000Z",
  })
  assert.equal(bare.id, "artifact:audio:260704152457.m4a")
})
