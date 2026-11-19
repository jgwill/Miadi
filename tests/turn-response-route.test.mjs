/**
 * The answer route, app/api/ceremony/[id]/turns/[beatId]/respond/route.ts,
 * proven against the real handler with an in-memory wheel (Episode 553).
 *
 *   node --experimental-transform-types --test tests/turn-response-route.test.mjs
 */

import { test, beforeEach } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/identity": "ceremony-identity.mjs",
    "@/lib/wheel": "ceremony-wheel.mjs",
    "@medicine-wheel/community-identity": "community-identity.mjs",
  },
})
const { POST } = await importRoute("app/api/ceremony/[id]/turns/[beatId]/respond/route.ts")

const GUILLAUME = "node:human:g"
const MIA = "node:human:mia"
const STRANGER = "node:human:s"

beforeEach(() => {
  globalThis.__ceremonyTest = {
    people: {
      [GUILLAUME]: { id: GUILLAUME, name: "Guillaume", role: "member" },
      [MIA]: { id: MIA, name: "Mia", role: "member" },
      [STRANGER]: { id: STRANGER, name: "Stranger", role: "member" },
    },
    ceremonies: { c1: { id: "c1", direction: "east", participants: [GUILLAUME, MIA], circle_id: null } },
    closings: [],
    nodes: { [MIA]: { id: MIA, name: "Mia" } },
    beats: {
      t1: { id: "t1", ceremonies: ["c1"], speaker: MIA, prose: "I mounted the reader." },
      a0: { id: "a0", ceremonies: ["c1"], speaker: GUILLAUME, origin: { producer: "miadi:turn-response", source_ref: "t1", method: "makes-sense" } },
      x9: { id: "x9", ceremonies: ["other"], speaker: MIA },
    },
    created: [],
    audits: [],
  }
})

const answer = (person, turn, body) =>
  POST(
    new Request(`http://test/api/ceremony/c1/turns/${turn}/respond`, { method: "POST", headers: { "content-type": "application/json", "x-test-person": person }, body: JSON.stringify(body) }),
    { params: Promise.resolve({ id: "c1", beatId: turn }) },
  )

test("a seated person answers a turn: the answer is a beat linked to it", async () => {
  const res = await answer(GUILLAUME, "t1", { stance: "does-not-make-sense", note: "The rename was mine." })
  assert.equal(res.status, 201)
  const [beat] = globalThis.__ceremonyTest.created
  assert.deepEqual(beat.origin, { producer: "miadi:turn-response", source_ref: "t1", method: "does-not-make-sense" })
  assert.equal(beat.prose, "On Mia's turn: does not make sense. The rename was mine.")
  assert.deepEqual(beat.ceremonies, ["c1"])
  assert.deepEqual(beat.relations_honored, [GUILLAUME, MIA])
  assert.equal(beat.speaker, GUILLAUME)
  const body = await res.json()
  assert.equal(body.response.turn_id, "t1")
  assert.equal(body.response.note, "The rename was mine.")
  assert.equal(globalThis.__ceremonyTest.audits[0].action, "turn.spoken")
})

test("an unknown stance is refused", async () => {
  assert.equal((await answer(GUILLAUME, "t1", { stance: "maybe" })).status, 400)
})

test("a person not seated in the circle is refused", async () => {
  assert.equal((await answer(STRANGER, "t1", { stance: "makes-sense" })).status, 403)
})

test("a turn of another ceremony is not found", async () => {
  assert.equal((await answer(GUILLAUME, "x9", { stance: "makes-sense" })).status, 404)
})

test("nobody answers their own turn", async () => {
  assert.equal((await answer(MIA, "t1", { stance: "makes-sense" })).status, 409)
})

test("an answer is not answered", async () => {
  assert.equal((await answer(MIA, "a0", { stance: "makes-sense" })).status, 409)
})

test("a closed ceremony takes no answer", async () => {
  globalThis.__ceremonyTest.closings.push({ id: "close1", closes: "c1" })
  assert.equal((await answer(GUILLAUME, "t1", { stance: "makes-sense" })).status, 409)
  assert.equal(globalThis.__ceremonyTest.created.length, 0)
})

test("the voice that spoke a turn replies under it, and a reply needs a note", async () => {
  const res = await answer(MIA, "t1", { stance: "reply", note: "Mino's seat did the inventory." })
  assert.equal(res.status, 201)
  const [beat] = globalThis.__ceremonyTest.created
  assert.deepEqual(beat.origin, { producer: "miadi:turn-response", source_ref: "t1", method: "reply" })
  assert.equal(beat.prose, "Reply on Mia's turn: Mino's seat did the inventory.")
  assert.deepEqual(beat.relations_honored, [MIA])
  assert.equal((await answer(GUILLAUME, "t1", { stance: "reply" })).status, 400)
  assert.equal((await answer(GUILLAUME, "t1", { stance: "reply", note: "Just relating." })).status, 201)
})

test("a seated person gives a reaction, takes it back, and a toggle that changes nothing writes nothing", async () => {
  const res = await answer(GUILLAUME, "t1", { reaction: "gratitude", on: true })
  assert.equal(res.status, 201)
  const [beat] = globalThis.__ceremonyTest.created
  assert.deepEqual(beat.origin, { producer: "miadi:turn-response", source_ref: "t1", method: "react:gratitude" })
  assert.equal(beat.prose, "Gratitude, on Mia's turn.")
  assert.deepEqual(beat.relations_honored, [GUILLAUME, MIA])
  const again = await answer(GUILLAUME, "t1", { reaction: "gratitude", on: true })
  assert.equal(again.status, 200)
  assert.equal((await again.json()).reaction.changed, false)
  assert.equal(globalThis.__ceremonyTest.created.length, 1)
  globalThis.__ceremonyTest.beats[beat.id].timestamp = "2026-10-17T12:00:00Z"
  const back = await answer(GUILLAUME, "t1", { reaction: "gratitude", on: false })
  assert.equal(back.status, 201)
  assert.equal(globalThis.__ceremonyTest.created[1].origin.method, "unreact:gratitude")
  assert.equal((await answer(GUILLAUME, "t1", { reaction: "light", on: false })).status, 200)
  assert.equal(globalThis.__ceremonyTest.created.length, 2)
})

test("nobody reacts to their own turn, to an answer, outside the circle, or with an unknown reaction", async () => {
  assert.equal((await answer(MIA, "t1", { reaction: "light", on: true })).status, 409)
  assert.equal((await answer(MIA, "a0", { reaction: "light", on: true })).status, 409)
  assert.equal((await answer(STRANGER, "t1", { reaction: "light", on: true })).status, 403)
  assert.equal((await answer(GUILLAUME, "t1", { reaction: "applause", on: true })).status, 400)
  assert.equal((await answer(GUILLAUME, "t1", { reaction: "light" })).status, 400)
  assert.equal(globalThis.__ceremonyTest.created.length, 0)
})

test("a reaction is audited as a witness, so the count of turns spoken does not grow", async () => {
  await answer(GUILLAUME, "t1", { reaction: "growth", on: true })
  const audits = globalThis.__ceremonyTest.audits
  assert.equal(audits.at(-1).action, "turn.witnessed")
  assert.equal(audits.at(-1).detail.reaction, "growth")
})
