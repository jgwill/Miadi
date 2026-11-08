/**
 * /research and its decision route read a request's state from the connector's
 * projection (jgwill/Miadi#889, Mission A): the same words as the decision card
 * and the approval page, and the connector's 401, 403 and 409 kept as they are.
 *
 * Run:
 *   node --experimental-transform-types --test tests/research-request-state.test.mjs
 *
 * Writes only into a throwaway MIADI_CONNECTOR_STATE_DIR. The connector is a
 * local fake that answers the approval door's POST.
 */

import { after, before, beforeEach, test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import http from "node:http"
import os from "node:os"
import path from "node:path"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "research-person-access.mjs",
    "@/lib/api-tokens": "research-api-tokens.mjs",
    "@/lib/identity": "research-identity.mjs",
  },
})

const REVIEW = "9a1f2c3d-4e5f-4a6b-8c7d-0e1f2a3b4c5d"
const AUTHOR = { person_id: "person:contributor", name: "A contributor", client_id: "chatgpt", client_name: "ChatGPT" }
const RECORD = "review_operation_request:3c6d1e2f-0000-4000-8000-000000000001"

let dir
let server
let base
let mode = "ok"
let route
let lib

before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "research-request-state-"))
  process.env.MIADI_CONNECTOR_STATE_DIR = dir
  server = http.createServer((req, res) => {
    const id = decodeURIComponent(req.url.replace(/^\/approve\//, ""))
    if (mode === "unauthorized") return void res.writeHead(401).end("<p>Miadi did not recognise that person token.</p>")
    if (mode === "forbidden") return void res.writeHead(403).end("<p>Deciding needs Miadi's write tier.</p>")
    if (mode === "conflict") return void res.writeHead(409).end("<p>This request is already approved.</p>")
    if (mode === "broken") return void res.writeHead(500).end("<p>oops</p>")
    // ok: the door records the decision, then answers as its page does.
    const decided = {
      id: `${id}:decision`,
      kind: "review_operation_request",
      created_at: "2026-10-31T18:05:00Z",
      actor: { person_id: "person:guillaume", name: "Guillaume", client_id: "miadi-research" },
      refs: [],
      evidence_refs: [],
      supersedes: id,
      approval_state: "approved",
      state: "completed",
      completion_receipt: { decided_by: { person_id: "person:guillaume", name: "Guillaume" }, decided_at: "2026-10-31T18:05:00Z", decision: "approve", outcome: "done", response: { id: REVIEW } },
      body: { decision: "approve" },
    }
    fs.appendFileSync(path.join(dir, "ledger.jsonl"), `${JSON.stringify(decided)}\n`)
    res.writeHead(200, { "content-type": "text/html" }).end("<h1>Approved</h1>")
  })
  await new Promise((r) => server.listen(0, "127.0.0.1", r))
  base = `http://127.0.0.1:${server.address().port}`
  process.env.MIADI_CONNECTOR_URL = base
  route = await importRoute("app/api/research/decisions/[id]/route.ts")
  lib = await importRoute("lib/research.ts")
})

after(() => {
  server.close()
  fs.rmSync(dir, { recursive: true, force: true })
  delete process.env.MIADI_CONNECTOR_STATE_DIR
  delete process.env.MIADI_CONNECTOR_URL
})

beforeEach(() => {
  mode = "ok"
})

const awaiting = (over = {}) => ({
  id: RECORD,
  kind: "review_operation_request",
  created_at: "2026-10-31T18:00:00Z",
  actor: AUTHOR,
  refs: [],
  evidence_refs: [],
  body: { operation: "new_version", review_id: REVIEW },
  approval_state: "awaiting_approval",
  state: "pending",
  ...over,
})

const writeLedger = (records) => fs.writeFileSync(path.join(dir, "ledger.jsonl"), records.map((r) => JSON.stringify(r)).join("\n") + "\n")

function post(decision, { tier = "write", token = "person-token-guillaume-0123456789" } = {}) {
  const headers = { "content-type": "application/json" }
  if (tier) headers["x-test-tier"] = tier
  if (token) headers["x-test-token"] = token
  return route.POST(
    new Request(`http://localhost:3335/api/research/decisions/${encodeURIComponent(RECORD)}`, {
      method: "POST",
      headers,
      body: JSON.stringify({ decision }),
    }),
    { params: Promise.resolve({ id: RECORD }) },
  )
}

test("R1: not signed in is 401 and nothing is sent to the connector", async () => {
  writeLedger([awaiting()])
  const res = await post("approve", { tier: null, token: null })
  assert.equal(res.status, 401)
  assert.equal((await res.json()).error, "sign_in")
})

test("R2: a reader is 403 and the request stays awaiting", async () => {
  writeLedger([awaiting()])
  const res = await post("approve", { tier: "read" })
  assert.equal(res.status, 403)
  assert.equal((await res.json()).error, "forbidden")
})

test("R3: a request already decided is 409 with where it stands, not a bare refusal", async () => {
  writeLedger([
    awaiting(),
    { ...awaiting({ id: `${RECORD}:decision` }), supersedes: RECORD, approval_state: "approved", state: "completed", completion_receipt: { decided_by: { name: "Guillaume" }, decision: "approve", outcome: "done" }, body: {} },
  ])
  const res = await post("approve")
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.equal(body.error, "already_decided")
  assert.equal(body.projection.stage, "completed")
  assert.match(body.projection.label, /^Approved/)
})

test("R4: the connector's 401 is a 401, not a connector fault", async () => {
  writeLedger([awaiting()])
  mode = "unauthorized"
  const res = await post("approve")
  assert.equal(res.status, 401)
  assert.equal((await res.json()).error, "sign_in")
})

test("R5: the connector's 403 is a 403", async () => {
  writeLedger([awaiting()])
  mode = "forbidden"
  const res = await post("approve")
  assert.equal(res.status, 403)
  assert.equal((await res.json()).error, "forbidden")
})

test("R6: a 409 while the ledger still shows the request awaiting means a decision is being recorded: no buttons, no second run", async () => {
  writeLedger([awaiting()])
  mode = "conflict"
  const res = await post("approve")
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.equal(body.error, "already_decided")
  assert.equal(body.projection.stage, "recording")
  assert.equal(body.projection.label, "Being recorded")
})

test("R7: a 409 after the decision landed shows the decision and its outcome", async () => {
  writeLedger([awaiting()])
  mode = "conflict"
  // The decision the other client recorded is already in the ledger when this one is refused.
  fs.appendFileSync(
    path.join(dir, "ledger.jsonl"),
    `${JSON.stringify({ id: `${RECORD}:other`, kind: "review_operation_request", created_at: "2026-10-31T18:05:00Z", actor: AUTHOR, refs: [], evidence_refs: [], supersedes: RECORD, approval_state: "approved", state: "completed", completion_receipt: { decided_by: { name: "Guillaume" }, decision: "approve", outcome: "done" }, body: {} })}\n`,
  )
  const res = await post("approve")
  assert.equal(res.status, 409)
  const body = await res.json()
  assert.equal(body.projection.stage, "completed")
  assert.match(body.projection.label, /^Approved, done$/)
})

test("R8: a decision the connector records is answered with where it stands, and the review it made", async () => {
  writeLedger([awaiting()])
  mode = "ok"
  const res = await post("approve")
  assert.equal(res.status, 200)
  const body = await res.json()
  assert.equal(body.approval_state, "approved")
  assert.equal(body.projection.stage, "completed")
  assert.match(body.projection.receipt_url, new RegExp(`/review/${REVIEW}$`))
  assert.ok(body.projection.lines.some((l) => l === "Outcome: done."))
})

test("R9: a connector that fails is a 502 that names the status it answered", async () => {
  writeLedger([awaiting()])
  mode = "broken"
  const res = await post("approve")
  assert.equal(res.status, 502)
  assert.equal((await res.json()).status, 500)
})

test("L1: /research shows an awaiting request as awaiting, in the words the card uses", async () => {
  const reading = await lib.readResearch({ id: AUTHOR.person_id, name: AUTHOR.name }, { mayApprove: true, ledger: [awaiting()], shelf: [] })
  const item = reading.threads.flatMap((t) => t.items).find((i) => i.ref === RECORD)
  assert.equal(item.status, "Awaiting a decision")
  assert.equal(item.standing, "waiting")
  assert.equal(reading.decisions.length, 1)
})

test("L2: /research shows approved with changes on a review operation as outstanding, not as done", async () => {
  const decided = awaiting({
    approval_state: "approved",
    state: "completed",
    completion_receipt: {
      decided_by: { person_id: "person:guillaume", name: "Guillaume" },
      decided_at: "2026-10-31T18:05:00Z",
      decision: "approve_with_changes",
      instructions: "Add the Academic Fields section.",
      outcome: "done",
      response: { id: REVIEW },
    },
  })
  const reading = await lib.readResearch({ id: AUTHOR.person_id, name: AUTHOR.name }, { mayApprove: true, ledger: [decided], shelf: [] })
  const item = reading.threads.flatMap((t) => t.items).find((i) => i.ref === RECORD)
  assert.equal(item.status, "Approved with changes, changes outstanding")
  assert.equal(item.standing, "open")
  assert.match(item.projection.receipt_url, new RegExp(`/review/${REVIEW}$`))
  assert.equal(item.projection.outstanding.length, 1)
  assert.equal(item.decision.instructions, "Add the Academic Fields section.")
})

test("L3: /research shows a failed run as failed, with the door's words, and offers a run again", async () => {
  const failed = awaiting({
    approval_state: "approved",
    state: "blocked",
    completion_receipt: { decided_by: { name: "Guillaume" }, decided_at: "2026-10-31T18:05:00Z", decision: "approve", outcome: "failed", response: { message: "Miadi refused the review" } },
  })
  const reading = await lib.readResearch({ id: AUTHOR.person_id, name: AUTHOR.name }, { mayApprove: true, ledger: [failed], shelf: [] })
  const item = reading.threads.flatMap((t) => t.items).find((i) => i.ref === RECORD)
  assert.equal(item.status, "Approved, but running it failed")
  assert.equal(item.decision.failure, "Miadi refused the review")
  assert.equal(item.rerun, true)
})

test("L4: /research reads the same delivered-queue evidence as the connector", async () => {
  const previous = process.env.MIADI_FACTORY_DIR
  process.env.MIADI_FACTORY_DIR = path.join(dir, "factory")
  try {
    const run = awaiting({ kind: "run_request", approval_state: "approved", state: "in_progress", completion_receipt: { decision: "approve", decided_by: { name: "Guillaume" }, outcome: "queued" } })
    const delivered = path.join(process.env.MIADI_FACTORY_DIR, "queue", "delivered")
    fs.mkdirSync(delivered, { recursive: true })
    fs.writeFileSync(path.join(delivered, `connector-${run.id.replace(/[^\w-]/g, "-")}.md`), "fixture delivered brief")
    const reading = await lib.readResearch({ id: AUTHOR.person_id, name: AUTHOR.name }, { mayApprove: true, ledger: [run], shelf: [] })
    const item = reading.threads[0].items[0]
    assert.equal(item.status, "Approved, delivered to a session")
    assert.ok(item.projection.lines.includes("Delivered to an agent session."))
    assert.equal(lib.researchRequestProjection(run).label, item.status)
  } finally {
    if (previous === undefined) delete process.env.MIADI_FACTORY_DIR
    else process.env.MIADI_FACTORY_DIR = previous
  }
})
