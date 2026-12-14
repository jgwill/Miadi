// An observation carries a model's work: type, parent, input, output, model, usage and prompt (jgwill/Miadi#1291, S1 of
// the llmops-session-trace draft). Every new field is optional, so a record written before 0.6.0 keeps its ids.

import assert from "node:assert/strict"
import test from "node:test"
import { LangfuseWriteError, LangfuseWriter } from "../dist/index.js"

const env = { CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-c", CEREMONY_LANGFUSE_SECRET_KEY: "sk-c", CEREMONY_LANGFUSE_BASE_URL: "https://lf.test/" }
const TRACE = "9064aaaae97919bf5562b10f2f3c98c2"

function provider() {
  const sent = []
  const fetch = async (url, init) => {
    const body = init.body ? JSON.parse(init.body) : undefined
    sent.push({ path: new URL(url).pathname, body })
    return new Response("{}", { status: 200 })
  }
  return { fetch, sent, spans: () => sent.find((c) => c.path.endsWith("/otel/v1/traces")).body.resourceSpans[0].scopeSpans[0].spans }
}
const attrs = (span) => Object.fromEntries(span.attributes.map((a) => [a.key, a.value]))

const SESSION = {
  traceId: TRACE,
  name: "a4-nairobi-miadi-llmops | ASGO flow S1 to S11",
  sessionId: "a4-nairobi-miadi-llmops",
  type: "agent",
  input: "The session as William asked for it.",
  output: "One trace keyed by the session name.",
  prompt: { name: "prompts/a4-nairobi-miadi-llmops", version: 1 },
  startedAt: new Date("2026-12-14T17:06:08Z"),
  endedAt: new Date("2026-12-14T17:22:51Z"),
  observations: [
    // the child is listed before its parent: ids are made first
    { key: "gen:S7", parent: "phase:S7", name: "claude-opus-5-5 · 12 calls", type: "generation", model: "claude-opus-5-5",
      usage: { input: 1200, output: 340, cache_read_input_tokens: 90000, cache_creation_input_tokens: 4000 } },
    { key: "phase:S7", name: "S7 Work, human in the loop", type: "span", input: "The seat's work.", output: "Phases 01 to 10.", metadata: { who: "Nyro (A4)", seen: "yes" } },
    { key: "tool:1", parent: "phase:S7", name: "Read the spec", type: "tool", input: "Read" },
    { key: "event:relay", parent: "phase:S7", name: "Gérico's steering", type: "event", input: "Steering relayed into tmux." },
  ],
}

test("an observation's type, parent, input, output, model, usage and prompt reach the provider", async () => {
  const p = provider()
  const written = await new LangfuseWriter({ env, fetch: p.fetch }).writeTrace("ceremony", SESSION)
  const spans = p.spans()
  const [root, gen, phase, tool, event] = spans.map(attrs)
  assert.equal(root["langfuse.observation.type"].stringValue, "agent")
  assert.equal(root["langfuse.trace.input"].stringValue, SESSION.input)
  assert.equal(root["langfuse.observation.output"].stringValue, SESSION.output)
  assert.equal(root["langfuse.observation.prompt.name"].stringValue, "prompts/a4-nairobi-miadi-llmops")
  assert.equal(root["langfuse.observation.prompt.version"].intValue, "1")

  assert.equal(gen["langfuse.observation.type"].stringValue, "generation")
  assert.equal(gen["langfuse.observation.model.name"].stringValue, "claude-opus-5-5")
  assert.equal(gen["gen_ai.request.model"].stringValue, "claude-opus-5-5")
  assert.deepEqual(JSON.parse(gen["langfuse.observation.usage_details"].stringValue), SESSION.observations[0].usage)
  assert.equal(gen["gen_ai.usage.input_tokens"].intValue, "1200")
  assert.equal(gen["gen_ai.usage.output_tokens"].intValue, "340")

  assert.equal(phase["langfuse.observation.input"].stringValue, "The seat's work.")
  assert.equal(phase["langfuse.observation.metadata.who"].stringValue, "Nyro (A4)")
  assert.equal(tool["langfuse.observation.type"].stringValue, "tool")
  assert.equal(event["langfuse.observation.type"].stringValue, "event")
  assert.ok(!("langfuse.observation.output" in event), "an output is sent only when given")

  // parents: the phase under the root, the generation, tool and event under the phase
  assert.equal(spans[2].parentSpanId, spans[0].spanId)
  assert.deepEqual([spans[1], spans[3], spans[4]].map((s) => s.parentSpanId), [spans[2].spanId, spans[2].spanId, spans[2].spanId])
  assert.deepEqual(spans.map((s) => s.spanId), written.observationIds)
})

test("a key gives the same id whatever the observation's place, so a re-send writes the same observations", async () => {
  const a = await new LangfuseWriter({ env, fetch: provider().fetch }).writeTrace("ceremony", SESSION)
  const reordered = { ...SESSION, observations: [...SESSION.observations].reverse() }
  const b = await new LangfuseWriter({ env, fetch: provider().fetch }).writeTrace("ceremony", reordered)
  assert.deepEqual(new Set(b.observationIds), new Set(a.observationIds))
})

test("an observation without key keeps the id it had before 0.6.0", async () => {
  const p = provider()
  const old = { traceId: TRACE, name: "t", observations: [{ name: "decision.inputs" }] }
  const written = await new LangfuseWriter({ env, fetch: p.fetch }).writeTrace("ceremony", old)
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${TRACE}:0:decision.inputs`)))
  const expected = Array.from(digest.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("")
  assert.equal(written.observationIds[1], expected)
  const span = attrs(p.spans()[1])
  assert.equal(span["langfuse.observation.type"].stringValue, "span")
  for (const a of p.spans().flatMap((s) => s.attributes)) assert.ok(!/\.(input|output)$|model|usage|prompt/.test(a.key), a.key)
})

test("a parent no observation has as key, a shared key, a self-parent and a loop are refused before anything is sent", async () => {
  for (const observations of [
    [{ key: "a", parent: "missing", name: "a" }],
    [{ key: "a", name: "a" }, { key: "a", name: "b" }],
    [{ key: "a", parent: "a", name: "a" }],
    [{ key: "a", parent: "b", name: "a" }, { key: "b", parent: "a", name: "b" }],
  ]) {
    const p = provider()
    await assert.rejects(new LangfuseWriter({ env, fetch: p.fetch }).writeTrace("ceremony", { traceId: TRACE, name: "t", observations }), LangfuseWriteError)
    assert.equal(p.sent.length, 0)
  }
})
