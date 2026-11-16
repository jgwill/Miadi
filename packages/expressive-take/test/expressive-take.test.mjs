import assert from "node:assert/strict"
import test from "node:test"

import {
  ExpressiveTakeTransitionError,
  ExpressiveTakeValidationError,
  completeExpressiveTake,
  createExpressiveTake,
  failExpressiveTake,
  holdExpressiveTake,
  linkExpressiveTake,
  parseExpressiveTake,
  replayExpressiveTake,
  toExpressiveTakeEvent,
} from "../dist/index.js"

const digest = "a".repeat(64)

function started(overrides = {}) {
  return createExpressiveTake({
    id: "ep120-scene03-take01",
    episodeRef: { kind: "episode", ref: "miadi-chronicle://120" },
    deviceProfileRef: {
      kind: "device-profile",
      ref: "field-kit:episode-120/current-devices",
    },
    consentRef: { kind: "consent", ref: "consent:ep120/session-01" },
    custodyRef: { kind: "custody", ref: "custody:maker/device-local" },
    timebase: {
      kind: "hybrid",
      clockRef: { kind: "clock", ref: "clock:field-slate-01" },
      startedAt: "2026-11-16T20:00:00.000Z",
      requestedRateHz: 60,
    },
    markers: { scene: "scene-03", cue: "cue-a", slate: "slate-01" },
    channels: [
      {
        id: "movement",
        kind: "phone-motion",
        state: "missing",
        refs: [
          {
            kind: "device-receipt",
            ref: "device-local:ep120/take01/movement",
          },
        ],
        rate: { requestedHz: 60 },
      },
    ],
    at: "2026-11-16T20:00:00.000Z",
    ...overrides,
  })
}

function completed() {
  return completeExpressiveTake(started(), {
    at: "2026-11-16T20:00:12.000Z",
    timebase: {
      kind: "hybrid",
      clockRef: { kind: "clock", ref: "clock:field-slate-01" },
      startedAt: "2026-11-16T20:00:00.000Z",
      endedAt: "2026-11-16T20:00:12.000Z",
      requestedRateHz: 60,
      observedRateHz: 42.5,
      driftMs: -18,
    },
    channels: [
      {
        id: "movement",
        kind: "phone-motion",
        state: "partial",
        refs: [
          {
            kind: "movement-score",
            ref: "movement-score:ep120/take01",
            sha256: digest,
          },
        ],
        rate: { requestedHz: 60, observedHz: 42.5 },
        issueCodes: ["sensor-paused-once"],
      },
      {
        id: "voice",
        kind: "field-audio",
        state: "complete",
        refs: [
          {
            kind: "take",
            ref: "miadi-take:20261116200000",
            sha256: "b".repeat(64),
          },
        ],
      },
    ],
  })
}

test("starts with custody, consent, device, clock, markers, and requested rates", () => {
  const take = started()
  assert.equal(take.schema, "miadi.expressive-take.v1")
  assert.equal(take.status, "started")
  assert.equal(take.revision, 1)
  assert.equal(take.timebase.requestedRateHz, 60)
  assert.equal(take.channels[0].rate.requestedHz, 60)
  assert.equal(take.custodyRef.ref, "custody:maker/device-local")
})

test("a partial channel remains a valid completed receipt", () => {
  const take = completed()
  assert.equal(take.status, "completed")
  assert.equal(take.revision, 2)
  assert.equal(take.timebase.observedRateHz, 42.5)
  assert.equal(take.timebase.driftMs, -18)
  assert.equal(take.channels[0].state, "partial")
  assert.equal(take.channels[0].refs[0].sha256, digest)
})

test("a completed take links one composition to a film timeline guide", () => {
  const linked = linkExpressiveTake(completed(), {
    at: "2026-11-16T21:00:00.000Z",
    compositionRef: {
      kind: "composition",
      ref: "musical-composition:shared-spark/cue-ep120-01",
    },
    timelineGuides: [
      {
        id: "cue-ep120-01",
        timelineRef: { kind: "timeline", ref: "miadi-film:ep120/stringout-v1" },
        startSeconds: 73.25,
        durationSeconds: 12,
        track: "composer-guide",
      },
    ],
  })
  assert.equal(linked.status, "linked")
  assert.equal(linked.compositionRef.kind, "composition")
  assert.equal(linked.timelineGuides[0].startSeconds, 73.25)
})

test("lifecycle events are deterministic and replay duplicate deliveries once", () => {
  const start = started()
  const done = completed()
  const startEvent = toExpressiveTakeEvent(start)
  const doneEvent = toExpressiveTakeEvent(done)
  assert.deepEqual(toExpressiveTakeEvent(done), doneEvent)
  assert.equal(doneEvent.eventId, "ep120-scene03-take01:r2:completed")
  const replayed = replayExpressiveTake([doneEvent, startEvent, doneEvent])
  assert.deepEqual(replayed, done)
})

test("hold and failure are explicit lifecycle receipts", () => {
  const held = holdExpressiveTake(started(), "2026-11-16T20:00:04.000Z")
  assert.equal(held.status, "held")
  const failed = failExpressiveTake(
    held,
    "2026-11-16T20:00:05.000Z",
    { code: "storage-full" },
  )
  assert.equal(failed.status, "failed")
  assert.equal(failed.failure.code, "storage-full")
})

test("linking cannot skip completion", () => {
  assert.throws(
    () =>
      linkExpressiveTake(started(), {
        at: "2026-11-16T20:00:01.000Z",
        compositionRef: { kind: "composition", ref: "composition:cue-01" },
        timelineGuides: [
          {
            id: "guide-01",
            timelineRef: { kind: "timeline", ref: "timeline:ep120" },
            startSeconds: 0,
          },
        ],
      }),
    ExpressiveTakeTransitionError,
  )
})

test("unlinked receipts cannot smuggle composition acceptance", () => {
  const take = started()
  assert.throws(
    () =>
      parseExpressiveTake({
        ...take,
        compositionRef: { kind: "composition", ref: "composition:not-accepted" },
      }),
    ExpressiveTakeValidationError,
  )
})

test("started takes cannot claim an end and transitions cannot move backward", () => {
  const take = started()
  assert.throws(
    () =>
      parseExpressiveTake({
        ...take,
        timebase: { ...take.timebase, endedAt: "2026-11-16T20:00:01.000Z" },
      }),
    ExpressiveTakeValidationError,
  )
  assert.throws(
    () => holdExpressiveTake(take, "2026-11-16T19:59:59.000Z"),
    ExpressiveTakeTransitionError,
  )
})

test("refuses traversal, absolute paths, local-file URLs, and secrets", () => {
  for (const ref of [
    "../take.wav",
    "/sdcard/take.wav",
    "C:\\take.wav",
    "file:///tmp/take.wav",
    "https://example.test/take?token=secret",
  ]) {
    const take = started()
    take.channels[0].refs[0].ref = ref
    assert.throws(() => parseExpressiveTake(take), ExpressiveTakeValidationError)
  }
})

test("refuses raw media, participant words, data URLs, and byte arrays", () => {
  const take = started()
  assert.throws(
    () => parseExpressiveTake({ ...take, rawMedia: "AAAA" }),
    ExpressiveTakeValidationError,
  )
  assert.throws(
    () => parseExpressiveTake({ ...take, participantWords: "sing this" }),
    ExpressiveTakeValidationError,
  )
  const dataUrl = structuredClone(take)
  dataUrl.channels[0].refs[0].ref = "data:audio/wav;base64,AAAA"
  assert.throws(() => parseExpressiveTake(dataUrl), ExpressiveTakeValidationError)
  assert.throws(
    () => parseExpressiveTake({ ...take, unknown: new Uint8Array([1, 2, 3]) }),
    ExpressiveTakeValidationError,
  )
})

test("a replay refuses missing revisions", () => {
  const startEvent = toExpressiveTakeEvent(started())
  const linked = linkExpressiveTake(completed(), {
    at: "2026-11-16T21:00:00.000Z",
    compositionRef: { kind: "composition", ref: "composition:cue-01" },
    timelineGuides: [
      {
        id: "guide-01",
        timelineRef: { kind: "timeline", ref: "timeline:ep120" },
        startSeconds: 0,
      },
    ],
  })
  assert.throws(
    () => replayExpressiveTake([startEvent, toExpressiveTakeEvent(linked)]),
    ExpressiveTakeValidationError,
  )
})
