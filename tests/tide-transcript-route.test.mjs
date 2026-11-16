/**
 * /api/tide/transcript: the verbatim reading and the text door (jgwill/Miadi#1031), against
 * the real route handler. The gate and @miadi/tide are stubs: no pane is read.
 *
 *   node --experimental-transform-types --test tests/tide-transcript-route.test.mjs
 */

import { before, test } from "node:test"
import assert from "node:assert/strict"
import { registerRouteTestHooks, importRoute } from "./helpers/next-route-harness.mjs"

registerRouteTestHooks({
  stubs: {
    "@/lib/api-access": "tide-transcript-api-access.mjs",
    "@miadi/tide": "tide-transcript-tide.mjs",
  },
})

const ANSWER = {
  target: "%191", pane_id: "%191", transcript: "/t.jsonl", total: 2, error: null,
  agent: { kind: "claude", state: "running", status: "idle", updated_at: 1794805879924, name: "t8-x", session_id: "s1" },
  entries: [
    { role: "tools", kind: "tools", text: "", at: "2026-11-16T05:02:00Z", tools: [{ name: "Bash", brief: "List", input: "{\"command\": \"ls\"}", result: "a\nb" }] },
    { role: "agent", kind: "text", text: "Listed. Shall I go on?", at: "2026-11-16T05:03:00Z" },
  ],
}
globalThis.__transcriptTest = { calls: [], answer: ANSWER }

let route
let NextRequest
before(async () => {
  route = await importRoute("app/api/tide/transcript/route.ts")
  ;({ NextRequest } = await import("next/server"))
})
const get = (query) => route.GET(new NextRequest(`http://miadi.test/api/tide/transcript?${query}`))

test("the JSON reading passes verbatim to the runtime only when asked", async () => {
  globalThis.__transcriptTest.calls = []
  assert.equal((await get("pane=191")).status, 200)
  assert.equal((await get("pane=%25191&verbatim=1&limit=5")).status, 200)
  assert.deepEqual(globalThis.__transcriptTest.calls.map((c) => [c.pane, c.limit, c.opts.verbatim]), [["191", 0, false], ["191", 5, true]])
})

test("format=text answers plain text: the frame first, then the entries, the results when verbatim", async () => {
  const r = await get("pane=191&verbatim=1&format=text")
  assert.equal(r.status, 200)
  assert.match(r.headers.get("content-type"), /^text\/plain/)
  assert.equal(r.headers.get("cache-control"), "no-store")
  const text = await r.text()
  assert.match(text, /^pane: %191\nsession: t8-x \(s1\)\nstate: Answered, waits for you/)
  assert.match(text, /waits on: your reply\nlast question: Shall I go on\?/)
  assert.match(text, /── result ──\na\nb/)
})

test("a pane with no dialogue is a 404 in both shapes, with the runtime's reason", async () => {
  globalThis.__transcriptTest.answer = { ...ANSWER, agent: null, entries: [], total: 0, error: "no agent session is known for this pane" }
  const json = await get("pane=191")
  assert.equal(json.status, 404)
  assert.equal((await json.json()).error, "no agent session is known for this pane")
  const text = await get("pane=191&format=text")
  assert.equal(text.status, 404)
  assert.match(await text.text(), /error: no agent session is known for this pane/)
  globalThis.__transcriptTest.answer = ANSWER
})

test("a pane that is not a pane is refused", async () => {
  assert.equal((await get("pane=..%2Fetc")).status, 400)
})

test("a runtime too old for --verbatim is named, not a bare 500", async () => {
  const keep = globalThis.__transcriptTest.answer
  globalThis.__transcriptTest.answer = Promise.reject(new Error("`tide operator transcript` failed: Error: No such option '--verbatim'."))
  globalThis.__transcriptTest.answer.catch(() => {})
  const r = await get("pane=191&verbatim=1")
  assert.equal(r.status, 501)
  assert.match((await r.json()).error, /older than ironsilk 0\.9\.81/)
  globalThis.__transcriptTest.answer = keep
})
