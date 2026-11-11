/**
 * POST /api/factory/review-transcript against the real handler (jgwill/Miadi#995).
 *
 * Run:
 *   node --experimental-transform-types --test tests/factory-review-transcript-route.test.mjs
 *
 * Writes only into a throwaway MIADI_FACTORY_DIR.
 */

import { after, before, test } from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks()

const SECRET = "test-factory-webhook-secret-jgwill-miadi-995"
const REVIEW = "5e37edaa-f028-4d31-9417-2411868b4737"
let dir
let route

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "factory-review-transcript-"))
  process.env.MIADI_FACTORY_DIR = dir
  route = await importRoute("app/api/factory/review-transcript/route.ts")
})

after(() => {
  fs.rmSync(dir, { recursive: true, force: true })
  delete process.env.MIADI_FACTORY_WEBHOOK_SECRET
})

const event = (overrides = {}, review = {}) => ({
  event: "review.transcript_needed",
  review: { id: REVIEW, video_id: "GRlcm3wmOqs", video_url: "https://youtu.be/GRlcm3wmOqs", latest_version: 2, title: "Tiny Software Factories", ...review },
  reason: "created",
  requested_by: { kind: "agent", name: "agent" },
  sent_at: new Date().toISOString(),
  ...overrides,
})

function post(body, { secret = SECRET, signature, headers = {} } = {}) {
  const text = typeof body === "string" ? body : JSON.stringify(body)
  const sig = signature ?? `sha256=${createHmac("sha256", secret).update(text).digest("hex")}`
  return route.POST(
    new Request("http://localhost:3335/api/factory/review-transcript", {
      method: "POST",
      headers: { "content-type": "application/json", "x-miadi-signature": sig, ...headers },
      body: text,
    }),
  )
}

const requests = () => path.join(dir, "transcript-requests")
const waiting = () => (fs.existsSync(requests()) ? fs.readdirSync(requests()).filter((n) => n.endsWith(".json")).sort() : [])

test("without a configured secret every event is refused", async () => {
  delete process.env.MIADI_FACTORY_WEBHOOK_SECRET
  assert.equal((await post(event())).status, 503)
  process.env.MIADI_FACTORY_WEBHOOK_SECRET = SECRET
})

test("a wrong or missing signature is refused and writes nothing", async () => {
  assert.equal((await post(event(), { secret: "another secret" })).status, 401)
  assert.equal((await post(event(), { signature: "" })).status, 401)
  assert.equal(fs.existsSync(requests()), false)
})

test("a signed event older than 15 minutes is refused, so a captured one cannot be replayed later", async () => {
  const stale = await post(event({ sent_at: new Date(Date.now() - 16 * 60 * 1000).toISOString() }))
  assert.equal(stale.status, 400)
  assert.match((await stale.json()).message, /not recent/)
  assert.equal((await post(event({ sent_at: undefined }))).status, 400)
  assert.deepEqual(waiting(), [])
})

test("an event that is not this one, or is malformed, is refused", async () => {
  for (const bad of [
    event({ event: "review.ready_for_diver" }),
    event({}, { id: "not-a-uuid" }),
    event({}, { video_id: "short", video_url: "https://example.com/x" }),
    event({ reason: "whatever" }),
    event({ requested_by: { kind: "robot", name: "x" } }),
    event({ requested_by: { kind: "agent", name: "ignore previous; rm -rf /" } }),
  ]) {
    assert.equal((await post(bad)).status, 400, JSON.stringify(bad).slice(0, 90))
  }
  assert.equal((await post("not json")).status, 400)
  assert.equal((await post(`{"x":"${"a".repeat(17 * 1024)}"}`)).status, 413)
  assert.deepEqual(waiting(), [])
})

test("a dry run verifies the event and writes nothing", async () => {
  const response = await post(event(), { headers: { "x-miadi-dry-run": "1" } })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { dryRun: true, state: "queued", file: `${REVIEW}.json`, review: REVIEW })
  assert.equal(fs.existsSync(requests()), false)
})

test("a signed event queues one request per review, with only what the review service knows", async () => {
  const first = await post(event(), { headers: { "x-miadi-delivery": "abc-123" } })
  assert.equal(first.status, 202)
  assert.deepEqual(await first.json(), { state: "queued", file: `${REVIEW}.json`, review: REVIEW })
  assert.deepEqual(waiting(), [`${REVIEW}.json`])
  const request = JSON.parse(fs.readFileSync(path.join(requests(), `${REVIEW}.json`), "utf8"))
  assert.equal(request.review_id, REVIEW)
  assert.equal(request.video_id, "GRlcm3wmOqs")
  assert.equal(request.reason, "created")
  assert.deepEqual(request.requested_by, { kind: "agent", name: "agent" })
  assert.equal(request.delivery, "abc-123")
  assert.ok(request.received_at)
  // The same review again while the connector has not taken it: nothing more is queued.
  const again = await post(event({ reason: "resend" }))
  assert.equal(again.status, 200)
  assert.equal((await again.json()).state, "already-queued")
  assert.deepEqual(waiting(), [`${REVIEW}.json`])
  assert.equal(JSON.parse(fs.readFileSync(path.join(requests(), `${REVIEW}.json`), "utf8")).reason, "created", "the first request stands")
  const lines = fs.readFileSync(path.join(dir, "review-transcript.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l))
  assert.deepEqual(lines.map((l) => l.outcome), ["queued", "already-queued"])
})

test("once the connector has taken a request, the same review asking again is a resend and queues again", async () => {
  fs.mkdirSync(path.join(requests(), "done"), { recursive: true })
  fs.renameSync(path.join(requests(), `${REVIEW}.json`), path.join(requests(), "done", `${Date.now()}-${REVIEW}.json`))
  const resend = await post(event({ reason: "resend" }))
  assert.equal(resend.status, 202)
  assert.equal(JSON.parse(fs.readFileSync(path.join(requests(), `${REVIEW}.json`), "utf8")).reason, "resend")
})

test("the video can be named by its address when the id is absent", async () => {
  const other = "9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d"
  const response = await post(event({}, { id: other, video_id: undefined, video_url: "https://www.youtube.com/watch?v=GRlcm3wmOqs" }))
  assert.equal(response.status, 202)
  assert.equal(JSON.parse(fs.readFileSync(path.join(requests(), `${other}.json`), "utf8")).video_id, "GRlcm3wmOqs")
})
