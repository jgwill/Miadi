/**
 * POST /api/factory/review-events against the real handler (jgwill/Miadi#995).
 *
 * Run:
 *   node --experimental-transform-types --test tests/factory-review-events-route.test.mjs
 *
 * Writes only into a throwaway MIADI_EVENTS_DIR.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { buildReviewCreatedEvent } from "@miadi/hooks-core"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const SECRET = "test-factory-webhook-secret-jgwill-miadi-995"
const REVIEW = "5e37edaa-f028-4d31-9417-2411868b4737"
let dir
let route

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "factory-review-events-"))
  process.env.MIADI_EVENTS_DIR = dir
  route = await importRoute("app/api/factory/review-events/route.ts")
})

after(() => {
  fs.rmSync(dir, { recursive: true, force: true })
  delete process.env.MIADI_FACTORY_WEBHOOK_SECRET
})

/** What the review service sends: the envelope its own copy of @miadi/hooks-core builds. */
const built = (id = REVIEW, over = {}) => ({
  ...buildReviewCreatedEvent({ review: { id, version: 1, video_id: "GRlcm3wmOqs", title: "Tiny Software Factories" }, created_by: { kind: "agent", name: "shortcut" }, created_at: "2026-11-10T23:49:14.111Z" }),
  ...over,
})

function post(body, { secret = SECRET, signature, headers = {} } = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body)
  const sig = signature ?? `sha256=${createHmac("sha256", secret).update(text).digest("hex")}`
  return route.POST(
    new Request("http://localhost:3335/api/factory/review-events", {
      method: "POST",
      headers: { "content-type": "application/json", "x-miadi-signature": sig, ...headers },
      body: text,
    }),
  )
}

const inbox = () => path.join(dir, "inbox", "connector-transcripts")
const waiting = () => (fs.existsSync(inbox()) ? fs.readdirSync(inbox()).filter((n) => n.endsWith(".json")).sort() : [])
const ledgerLines = () => (fs.existsSync(path.join(dir, "ledger", "ledger.jsonl")) ? fs.readFileSync(path.join(dir, "ledger", "ledger.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)) : [])

test("without a configured secret every event is refused", async () => {
  delete process.env.MIADI_FACTORY_WEBHOOK_SECRET
  assert.equal((await post(built())).status, 503)
  process.env.MIADI_FACTORY_WEBHOOK_SECRET = SECRET
})

test("a wrong or missing signature is refused and records nothing", async () => {
  assert.equal((await post(built(), { secret: "another secret" })).status, 401)
  assert.equal((await post(built(), { signature: "" })).status, 401)
  assert.deepEqual(ledgerLines(), [])
})

test("an event older than 15 minutes is refused, so a captured one cannot be replayed later", async () => {
  const stale = await post(built(REVIEW, { captured_at: new Date(Date.now() - 16 * 60 * 1000).toISOString() }))
  assert.equal(stale.status, 400)
  assert.match((await stale.json()).message, /not recent/)
  assert.deepEqual(ledgerLines(), [])
})

test("a body that is not a review fact from the review service is refused", async () => {
  for (const bad of [
    built(REVIEW, { canonical_event: "review.transcript.stored" }),
    built(REVIEW, { source: { kind: "service", service: "someone-else" } }),
    built(REVIEW, { schema_version: "miadi.hooks.v0" }),
    built(REVIEW, { payload: { review: { id: "x" } } }),
    { event: "review.transcript_needed", sent_at: new Date().toISOString() },
  ]) {
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad).slice(0, 100))
  }
  assert.equal((await post("not json")).status, 400)
  for (const scalar of ["5", '"x"', "true", "null", "[]"]) assert.equal((await post(scalar)).status, 400, scalar)
  assert.equal((await post(`{"x":"${"a".repeat(17 * 1024)}"}`)).status, 413)
  assert.deepEqual(ledgerLines(), [])
})

test("a dry run verifies the event and writes nothing", async () => {
  const response = await post(built(), { headers: { "x-miadi-dry-run": "1" } })
  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.dryRun, true)
  assert.equal(body.status, "accepted")
  assert.equal(body.trace_id, `miadi-review:${REVIEW}`)
  assert.deepEqual(ledgerLines(), [])
  assert.deepEqual(waiting(), [])
})

test("review.created is recorded, then handed to the connector's inbox, and its key is derived here, not taken as sent", async () => {
  const sent = built(REVIEW, { idempotency_key: "forged", trace_id: "elsewhere" })
  const response = await post(sent, { headers: { "x-miadi-delivery": "d-1" } })
  assert.equal(response.status, 202)
  const body = await response.json()
  assert.equal(body.status, "accepted")
  assert.equal(body.state, "accepted", "the review service's webhook helper reads state")
  assert.equal(body.id, sent.id, "the producer's delivery id stays")
  assert.notEqual(body.idempotency_key, "forged")
  assert.equal(body.idempotency_key, built().idempotency_key)
  assert.equal(body.trace_id, `miadi-review:${REVIEW}`)
  assert.deepEqual(ledgerLines().map((l) => l.kind), ["accepted", "dispatched"])
  assert.deepEqual(waiting(), [`${body.idempotency_key}.json`])
  const handed = JSON.parse(fs.readFileSync(path.join(inbox(), `${body.idempotency_key}.json`), "utf8"))
  assert.equal(handed.canonical_event, "review.created")
  assert.equal(handed.payload.delivery, "d-1")
})

test("the same fact delivered again, as an envelope or as a native body, runs nothing again", async () => {
  // The connector took the first one.
  for (const f of waiting()) fs.rmSync(path.join(inbox(), f))
  const again = await post(built())
  assert.equal(again.status, 200)
  const body = await again.json()
  assert.equal(body.status, "duplicate")
  assert.equal(body.state, "duplicate")
  assert.equal(body.attempts, 2)
  const native = await post({ event: "review.created", review: { id: REVIEW, version: 1, video_url: "https://youtu.be/GRlcm3wmOqs" }, created_by: { kind: "person", name: "Guillaume" }, created_at: "2026-11-10T23:49:14.111Z", sent_at: new Date().toISOString() })
  assert.equal(native.status, 200)
  assert.equal((await native.json()).idempotency_key, body.idempotency_key)
  assert.deepEqual(waiting(), [], "nothing is handed to the connector twice")
})

test("another review is another fact", async () => {
  const other = "9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d"
  const response = await post(built(other))
  assert.equal(response.status, 202)
  assert.equal(waiting().length, 1)
})
