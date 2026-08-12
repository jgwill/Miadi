import test from "node:test"
import assert from "node:assert/strict"
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import {
  RegistrationQueue,
  belongingOf,
  buildRegistration,
  wireKindOf,
} from "../dist/index.js"

async function freshDir() {
  return mkdtemp(path.join(tmpdir(), "capture-service-reg-"))
}

function sampleTake(overrides = {}) {
  return {
    filename: "260809120000.m4a",
    filepath: "/takes/260809120000.m4a",
    tlid: "260809120000",
    origin: "captured",
    capture: {
      device: "larix",
      startedAt: "2026-08-09T12:00:00.000Z",
      stoppedAt: "2026-08-09T12:00:42.000Z",
      durationSeconds: 42,
      bytes: 1234,
    },
    segments: 1,
    context: {},
    ...overrides,
  }
}

// ── The wire's kind vocabulary — the schema's, narrowed ─────────────────────

test("wireKindOf: audio, video, midi pass; everything else travels as other", () => {
  assert.equal(wireKindOf("take.m4a"), "audio")
  assert.equal(wireKindOf("take.mp4"), "video")
  assert.equal(wireKindOf("take.mid"), "midi")
  assert.equal(wireKindOf("notes.txt"), "other")
})

// ── The belonging algebra — 0, 1, or 2, never demanded ──────────────────────

test("belongingOf: stop body wins field-by-field over frozen context", () => {
  const belonging = belongingOf(
    { episode_path: "episodes/318" },
    { episode_path: "episodes/OLD", composition: "song-bird" },
  )
  assert.deepEqual(belonging, {
    episode_path: "episodes/318",
    composition: "song-bird",
  })
})

test("belongingOf: neither declared is the inbox state — an empty record", () => {
  assert.deepEqual(belongingOf({}, {}), {})
  assert.deepEqual(belongingOf({ episode_path: 42 }, undefined), {}) // non-strings never count
})

// ── One record, shaped for the wire ─────────────────────────────────────────

test("buildRegistration carries the spec §4 fields", () => {
  const record = buildRegistration(sampleTake(), {
    uri: "http://gaia:8770/api/captures/audio/260809120000.m4a",
    device: "larix",
    belonging: { episode_path: "episodes/318", composition: "song-bird" },
  })
  assert.deepEqual(record, {
    filename: "260809120000.m4a",
    kind: "audio",
    origin: "captured",
    uri: "http://gaia:8770/api/captures/audio/260809120000.m4a",
    device: "larix",
    started_at: "2026-08-09T12:00:00.000Z",
    duration_seconds: 42,
    episode_path: "episodes/318",
    composition: "song-bird",
  })
})

test("buildRegistration: no belonging means no belonging fields — inbox", () => {
  const record = buildRegistration(sampleTake(), { uri: "u", device: "d" })
  assert.equal("episode_path" in record, false)
  assert.equal("composition" in record, false)
})

test("buildRegistration passes an original id through — the id law", () => {
  const record = buildRegistration(sampleTake(), {
    uri: "u",
    device: "d",
    id: "capture:260809120000.m4a",
  })
  assert.equal(record.id, "capture:260809120000.m4a")
})

// ── The durable queue — failure never loses the take ────────────────────────

test("enqueue survives a process: a second queue instance reads it back", async () => {
  const dir = await freshDir()
  try {
    const file = path.join(dir, ".pending-registrations.json")
    const queue = new RegistrationQueue(file)
    const record = buildRegistration(sampleTake(), { uri: "u", device: "d" })
    queue.enqueue(record, "wheel unreachable")

    const reopened = new RegistrationQueue(file)
    const pending = reopened.pending()
    assert.equal(pending.length, 1)
    assert.equal(pending[0].registration.filename, "260809120000.m4a")
    assert.equal(pending[0].attempts, 1)
    assert.equal(pending[0].lastError, "wheel unreachable")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("flush delivers what the registry accepts and keeps what it refuses", async () => {
  const dir = await freshDir()
  try {
    const queue = new RegistrationQueue(path.join(dir, "q.json"))
    queue.enqueue(buildRegistration(sampleTake(), { uri: "a", device: "d" }))
    queue.enqueue(
      buildRegistration(sampleTake({ filename: "260809130000.m4a" }), {
        uri: "b",
        device: "d",
      }),
    )
    const client = {
      register: async (record) =>
        record.filename === "260809120000.m4a"
          ? { ok: true, id: "capture:260809120000.m4a" }
          : { ok: false, error: "still refusing" },
    }
    const flushed = await queue.flush(client)
    assert.deepEqual(flushed, { delivered: 1, remaining: 1 })
    const survivor = queue.pending()[0]
    assert.equal(survivor.registration.filename, "260809130000.m4a")
    assert.equal(survivor.attempts, 2)
    assert.equal(survivor.lastError, "still refusing")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("a throwing registry keeps the entry with the error's own words", async () => {
  const dir = await freshDir()
  try {
    const queue = new RegistrationQueue(path.join(dir, "q.json"))
    queue.enqueue(buildRegistration(sampleTake(), { uri: "u", device: "d" }))
    const flushed = await queue.flush({
      register: async () => {
        throw new Error("ECONNREFUSED 127.0.0.1:8040")
      },
    })
    assert.deepEqual(flushed, { delivered: 0, remaining: 1 })
    assert.match(queue.pending()[0].lastError, /ECONNREFUSED/)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("a corrupt queue file is preserved aside, never silently overwritten", async () => {
  const dir = await freshDir()
  try {
    const file = path.join(dir, "q.json")
    await writeFile(file, "{ truncated by a power cut")
    const queue = new RegistrationQueue(file)
    assert.equal(queue.count(), 0)
    queue.enqueue(buildRegistration(sampleTake(), { uri: "u", device: "d" }))
    const names = await readdir(dir)
    assert.ok(names.some((n) => n.startsWith("q.json.corrupt-")))
    const preserved = names.find((n) => n.startsWith("q.json.corrupt-"))
    assert.match(await readFile(path.join(dir, preserved), "utf8"), /truncated/)
    assert.equal(queue.count(), 1)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
