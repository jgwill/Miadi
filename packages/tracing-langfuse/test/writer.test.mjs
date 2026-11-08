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
  assert.equal(attrs["langfuse.observation.prompt.version"].intValue, "3")
})

test("a refused write throws a LangfuseWriteError with the status", async () => {
  const { f } = fakeFetch({ "POST /api/public/v2/prompts": [401, { message: "no" }] })
  await assert.rejects(new LangfuseWriter({ env, fetch: f }).createPrompt("ceremony", { name: "x", text: "y" }), (e) => e instanceof LangfuseWriteError && e.status === 401)
  await assert.rejects(new LangfuseWriter({ env }).createPrompt("creative", { name: "x", text: "y" }), (e) => e instanceof LangfuseWriteError && e.status === 503)
})
