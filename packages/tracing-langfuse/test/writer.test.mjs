import assert from "node:assert/strict"
import test from "node:test"
import { LangfuseWriteError, LangfuseWriter } from "../dist/index.js"

const env = { CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-c", CEREMONY_LANGFUSE_SECRET_KEY: "sk-c", CEREMONY_LANGFUSE_BASE_URL: "https://lf.test/" }

/** A fetch that records each call and answers from a table keyed by "METHOD path". */
function fakeFetch(table) {
  const calls = []
  const f = async (url, init) => {
    const u = new URL(url)
    const key = `${init.method} ${u.pathname}`
    calls.push({ key, url: u, init, body: init.body ? JSON.parse(init.body) : undefined })
    const [status, body] = table[key] ?? [404, { message: "not found" }]
    return new Response(body === undefined ? "" : JSON.stringify(body), { status })
  }
  return { f, calls }
}

test("writable only with both keys", () => {
  assert.equal(new LangfuseWriter({ env }).writable("ceremony"), true)
  assert.equal(new LangfuseWriter({ env }).writable("creative"), false)
})

test("promptText reads the production label by default, a version when asked, and null for a missing prompt", async () => {
  const { f, calls } = fakeFetch({ "GET /api/public/v2/prompts/circle-memory-ask": [200, { name: "circle-memory-ask", version: 3, labels: ["production", "latest"], prompt: "Asks: {{question}}", config: { v: 1 } }] })
  const w = new LangfuseWriter({ env, fetch: f })
  const p = await w.promptText("ceremony", "circle-memory-ask")
  assert.deepEqual(p, { name: "circle-memory-ask", version: 3, labels: ["production", "latest"], text: "Asks: {{question}}", config: { v: 1 } })
  assert.equal(calls[0].url.searchParams.get("label"), "production")
  assert.match(calls[0].init.headers.authorization, /^Basic /)
  await w.promptText("ceremony", "circle-memory-ask", { version: 2 })
  assert.equal(calls[1].url.searchParams.get("version"), "2")
  assert.equal(await w.promptText("ceremony", "nothing-here"), null)
})

test("createPrompt posts a text version and returns the provider's number", async () => {
  const { f, calls } = fakeFetch({ "POST /api/public/v2/prompts": [201, { name: "circle-memory-ask", version: 4 }] })
  const made = await new LangfuseWriter({ env, fetch: f }).createPrompt("ceremony", { name: "circle-memory-ask", text: "New {{question}}", labels: ["production"], commitMessage: "Edited on Miadi by Guillaume" })
  assert.deepEqual(made, { name: "circle-memory-ask", version: 4 })
  assert.deepEqual(calls[0].body, { name: "circle-memory-ask", type: "text", prompt: "New {{question}}", labels: ["production"], commitMessage: "Edited on Miadi by Guillaume" })
})

test("labelPrompt patches the version's labels", async () => {
  const { f, calls } = fakeFetch({ "PATCH /api/public/v2/prompts/circle-memory-ask/versions/4": [200, {}] })
  await new LangfuseWriter({ env, fetch: f }).labelPrompt("ceremony", "circle-memory-ask", 4, ["production"])
  assert.deepEqual(calls[0].body, { newLabels: ["production"] })
})

test("recordTrace sends one OTLP span with Langfuse's trace attributes and returns a 32-hex trace id", async () => {
  const { f, calls } = fakeFetch({ "POST /api/public/otel/v1/traces": [200, {}] })
  const { traceId } = await new LangfuseWriter({ env, fetch: f }).recordTrace("ceremony", { name: "circles-memory-ask", input: { question: "q" }, output: "a", userId: "node:human:1", tags: ["miadi"], prompt: { name: "circle-memory-ask", version: 3 }, startedAt: new Date(1000), endedAt: new Date(2000) })
  assert.match(traceId, /^[0-9a-f]{32}$/)
  assert.equal(calls[0].init.headers["x-langfuse-ingestion-version"], "4")
  const span = calls[0].body.resourceSpans[0].scopeSpans[0].spans[0]
  assert.equal(span.traceId, traceId)
  assert.match(span.spanId, /^[0-9a-f]{16}$/)
  assert.equal(span.startTimeUnixNano, "1000000000")
  const attrs = Object.fromEntries(span.attributes.map((a) => [a.key, a.value]))
  assert.equal(attrs["langfuse.trace.name"].stringValue, "circles-memory-ask")
  assert.equal(attrs["langfuse.trace.input"].stringValue, JSON.stringify({ question: "q" }))
  assert.equal(attrs["langfuse.trace.output"].stringValue, "a")
  assert.equal(attrs["user.id"].stringValue, "node:human:1")
  assert.deepEqual(attrs["langfuse.trace.tags"].arrayValue.values, [{ stringValue: "miadi" }])
  assert.equal(attrs["langfuse.observation.type"].stringValue, "generation")
  assert.equal(attrs["langfuse.observation.prompt.name"].stringValue, "circle-memory-ask")
  assert.equal(attrs["langfuse.observation.prompt.version"].intValue, "3")
})

test("recordTrace without a prompt keeps a span observation", async () => {
  const { f, calls } = fakeFetch({ "POST /api/public/otel/v1/traces": [200, {}] })
  await new LangfuseWriter({ env, fetch: f }).recordTrace("ceremony", { name: "circles-memory-ask" })
  const attrs = Object.fromEntries(calls[0].body.resourceSpans[0].scopeSpans[0].spans[0].attributes.map((a) => [a.key, a.value]))
  assert.equal(attrs["langfuse.observation.type"].stringValue, "span")
  assert.equal(attrs["langfuse.observation.prompt.name"], undefined)
  assert.equal(attrs["langfuse.observation.prompt.version"], undefined)
})

test("a refused write throws a LangfuseWriteError with the status", async () => {
  const { f } = fakeFetch({ "POST /api/public/v2/prompts": [401, { message: "no" }] })
  await assert.rejects(new LangfuseWriter({ env, fetch: f }).createPrompt("ceremony", { name: "x", text: "y" }), (e) => e instanceof LangfuseWriteError && e.status === 401)
  await assert.rejects(new LangfuseWriter({ env }).createPrompt("creative", { name: "x", text: "y" }), (e) => e instanceof LangfuseWriteError && e.status === 503)
})

const engEnv = { ENG_LANGFUSE_PUBLIC_KEY: "pk-e", ENG_LANGFUSE_SECRET_KEY: "sk-e", ENG_LANGFUSE_BASE_URL: "https://lf.test" }
const TRACE_ID = "5da0920e79ec5aaacb728136aaf73ce3"
const OBSERVED = {
  traceId: TRACE_ID,
  name: "decision:issue-decision",
  sessionId: "t8-example-seat",
  tags: ["decision", "decision:isd-1"],
  metadata: { instance: "isd-1", line: 3, pinned: false, definition: { name: "IssueDecision", version: "0.1.0" }, nothing: null },
  startedAt: new Date(1000),
  observations: [
    { name: "decision.inputs", metadata: { count: 2, inputs: [{ name: "work", length: 12 }] } },
    { name: "decision.route", metadata: { outcome: "open_new", rule: 4, share: 0.5 } },
  ],
  scores: [
    { name: "decision.ruling", value: "open_new", comment: "ruling on line 3", metadata: { line: 3 }, id: "ruling-line-3" },
    { name: "decision.review", value: true },
    { name: "confidence", value: 0.25 },
  ],
}

test("writeTrace sends one trace of several observations in one request, then each score", async () => {
  const { f, calls } = fakeFetch({ "POST /api/public/otel/v1/traces": [200, {}], "POST /api/public/scores": [200, { id: "x" }] })
  const w = new LangfuseWriter({ env: engEnv, fetch: f })
  const written = await w.writeTrace("eng", OBSERVED)
  assert.equal(written.traceId, TRACE_ID)
  assert.equal(written.observationIds.length, 3, "the trace's own observation, then one per observation given")
  assert.deepEqual(written.scoreIds, ["ruling-line-3", `${TRACE_ID}-decision.review-1`, `${TRACE_ID}-confidence-2`])

  assert.deepEqual(calls.map((c) => c.key), ["POST /api/public/otel/v1/traces", "POST /api/public/scores", "POST /api/public/scores", "POST /api/public/scores"])
  assert.equal(calls[0].init.headers["x-langfuse-ingestion-version"], "4")
  const spans = calls[0].body.resourceSpans[0].scopeSpans[0].spans
  assert.deepEqual(spans.map((s) => s.name), ["decision:issue-decision", "decision.inputs", "decision.route"])
  assert.ok(spans.every((s) => s.traceId === TRACE_ID && /^[0-9a-f]{16}$/.test(s.spanId)))
  assert.deepEqual(spans.map((s) => s.spanId), written.observationIds)
  assert.equal(spans[0].parentSpanId, undefined)
  assert.deepEqual([spans[1].parentSpanId, spans[2].parentSpanId], [spans[0].spanId, spans[0].spanId])
  assert.equal(spans[1].startTimeUnixNano, "1000000000")

  const attrs = (span) => Object.fromEntries(span.attributes.map((a) => [a.key, a.value]))
  const root = attrs(spans[0])
  assert.equal(root["langfuse.trace.name"].stringValue, "decision:issue-decision")
  assert.equal(root["session.id"].stringValue, "t8-example-seat")
  assert.deepEqual(root["langfuse.trace.tags"].arrayValue.values.map((v) => v.stringValue), ["decision", "decision:isd-1"])
  // one attribute per metadata key: a number and a yes/no keep their kind, an object goes as JSON text, a null is left out
  assert.equal(root["langfuse.trace.metadata.instance"].stringValue, "isd-1")
  assert.equal(root["langfuse.trace.metadata.line"].intValue, "3")
  assert.equal(root["langfuse.trace.metadata.pinned"].boolValue, false)
  assert.equal(root["langfuse.trace.metadata.definition"].stringValue, '{"name":"IssueDecision","version":"0.1.0"}')
  assert.ok(!("langfuse.trace.metadata.nothing" in root))
  const route = attrs(spans[2])
  assert.equal(route["langfuse.observation.metadata.outcome"].stringValue, "open_new")
  assert.equal(route["langfuse.observation.metadata.share"].doubleValue, 0.5)
  assert.equal(route["langfuse.trace.name"].stringValue, "decision:issue-decision", "every observation names its trace")
  for (const span of spans) for (const a of span.attributes) assert.ok(!/\.(input|output)$/.test(a.key), "no input or output is sent")

  assert.deepEqual(calls[1].body, { id: "ruling-line-3", traceId: TRACE_ID, name: "decision.ruling", value: "open_new", dataType: "CATEGORICAL", comment: "ruling on line 3", metadata: { line: 3 } })
  assert.deepEqual(calls[2].body, { id: `${TRACE_ID}-decision.review-1`, traceId: TRACE_ID, name: "decision.review", value: 1, dataType: "BOOLEAN" })
  assert.deepEqual(calls[3].body, { id: `${TRACE_ID}-confidence-2`, traceId: TRACE_ID, name: "confidence", value: 0.25, dataType: "NUMERIC" })

  // the same record sent again gives the same ids
  const again = await w.writeTrace("eng", OBSERVED)
  assert.deepEqual(again, written)
})

test("writeTrace makes a trace id when none is given, refuses one that is not 32 hex, and throws on a provider refusal", async () => {
  const ok = fakeFetch({ "POST /api/public/otel/v1/traces": [200, {}] })
  const made = await new LangfuseWriter({ env: engEnv, fetch: ok.f }).writeTrace("eng", { name: "t", observations: [] })
  assert.match(made.traceId, /^[0-9a-f]{32}$/)
  assert.deepEqual(made.scoreIds, [])
  await assert.rejects(() => new LangfuseWriter({ env: engEnv, fetch: ok.f }).writeTrace("eng", { name: "t", traceId: "nope", observations: [] }), (e) => e instanceof LangfuseWriteError && e.status === 400)
  await assert.rejects(() => new LangfuseWriter({ env: engEnv, fetch: ok.f }).writeTrace("creative", { name: "t", observations: [] }), (e) => e instanceof LangfuseWriteError && e.status === 503)
  const refused = fakeFetch({ "POST /api/public/otel/v1/traces": [200, {}], "POST /api/public/scores": [422, { message: "bad" }] })
  await assert.rejects(() => new LangfuseWriter({ env: engEnv, fetch: refused.f }).writeTrace("eng", { name: "t", observations: [], scores: [{ name: "s", value: 1 }] }), (e) => e instanceof LangfuseWriteError && e.status === 422)
})

test("readTrace gives what the provider kept as metadata: one row per observation id, and the scores from the v3 list", async () => {
  const row = (id, name, parentObservationId) => ({ id, traceId: TRACE_ID, name, type: "SPAN", parentObservationId, startTime: "2026-11-25T20:49:53.853Z", traceName: "decision:issue-decision", sessionId: "t8-example-seat", tags: ["decision"], metadata: { count: 2 }, input: "never read", output: "never read" })
  const { f, calls } = fakeFetch({
    // written twice: the provider lists each observation once per write
    "GET /api/public/v2/observations": [200, { data: [row("b", "decision.inputs", "a"), row("b", "decision.inputs", "a"), row("a", "decision:issue-decision", null), row("a", "decision:issue-decision", null), { id: "z", traceId: "another" }] }],
    "GET /api/public/v3/scores": [200, { data: [
      { id: "s1", name: "decision.ruling", value: "open_new", dataType: "CATEGORICAL", comment: "ruling on line 3", subject: { kind: "trace", id: TRACE_ID } },
      { id: "s2", name: "elsewhere", value: 1, subject: { kind: "trace", id: "another" } },
    ] }],
  })
  const kept = await new LangfuseWriter({ env: engEnv, fetch: f }).readTrace("eng", TRACE_ID)
  assert.equal(calls[0].url.searchParams.get("traceId"), TRACE_ID)
  assert.equal(calls[1].url.searchParams.get("fields"), "details,subject")
  assert.deepEqual(kept.observations.map((o) => [o.id, o.name, o.parentObservationId]), [["b", "decision.inputs", "a"], ["a", "decision:issue-decision", null]])
  assert.deepEqual(kept.observations[0], { id: "b", name: "decision.inputs", type: "SPAN", parentObservationId: "a", startTime: "2026-11-25T20:49:53.853Z", traceName: "decision:issue-decision", sessionId: "t8-example-seat", tags: ["decision"], metadata: { count: 2 } })
  assert.deepEqual(kept.scores, [{ id: "s1", name: "decision.ruling", value: "open_new", dataType: "CATEGORICAL", comment: "ruling on line 3" }])
})

test("readTrace answers null for a trace the provider does not hold, and asks the v2 score list of a server that has no v3", async () => {
  const none = fakeFetch({ "GET /api/public/v2/observations": [200, { data: [] }] })
  assert.equal(await new LangfuseWriter({ env: engEnv, fetch: none.f }).readTrace("eng", TRACE_ID), null)
  const older = fakeFetch({
    "GET /api/public/v2/observations": [200, { data: [{ id: "a", traceId: TRACE_ID, name: "t" }] }],
    "GET /api/public/v2/scores": [200, { data: [{ id: "s1", traceId: TRACE_ID, name: "decision.ruling", value: 0, stringValue: "open_new", dataType: "CATEGORICAL" }] }],
  })
  const kept = await new LangfuseWriter({ env: engEnv, fetch: older.f }).readTrace("eng", TRACE_ID)
  assert.deepEqual(older.calls.map((c) => c.key), ["GET /api/public/v2/observations", "GET /api/public/v3/scores", "GET /api/public/v2/scores"])
  assert.deepEqual(kept.scores, [{ id: "s1", name: "decision.ruling", value: 0, stringValue: "open_new", dataType: "CATEGORICAL" }])
  const gone = fakeFetch({ "GET /api/public/v2/observations": [200, { data: [{ id: "a", traceId: TRACE_ID }] }], "GET /api/public/v3/scores": [410, {}] })
  await assert.rejects(() => new LangfuseWriter({ env: engEnv, fetch: gone.f }).readTrace("eng", TRACE_ID), (e) => e instanceof LangfuseWriteError && e.status === 410)
})
