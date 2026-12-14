// A session's trace record from its assembly.session-trace.v1 record and the seat's reviewed statements (jgwill/Miadi#1291).
// Offline: the provider is a stub, and the CLI is run without keys.

import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { reviewedText, sendSessionTrace, sessionTraceKey, sessionTraceRecord, UnreviewedText } from "../dist/session-trace.js"

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
const SESSION_FILE = here("./fixtures/session-trace/session.json")
const STATEMENTS_FILE = here("./fixtures/session-trace/statements.json")
const session = () => JSON.parse(readFileSync(SESSION_FILE, "utf8"))
const statements = () => JSON.parse(readFileSync(STATEMENTS_FILE, "utf8"))

test("the trace key is the session name's sha256, its first 32 hex, and the name as session id", () => {
  const key = sessionTraceKey("a4-nairobi-miadi-llmops")
  assert.equal(key.traceId, "9064aaaae97919bf5562b10f2f3c98c2", "the id Nyro's prototype wrote")
  assert.equal(key.sessionId, "a4-nairobi-miadi-llmops")
  assert.equal(sessionTraceKey("x").traceId, createHash("sha256").update("x").digest("hex").slice(0, 32))
  assert.throws(() => sessionTraceKey("  "))
})

test("a session becomes one record: the root is the agent, phases under it or their phase, events and model calls under their phase", () => {
  const r = sessionTraceRecord(session(), statements())
  assert.equal(r.traceId, sessionTraceKey("a4-example-seat").traceId)
  assert.equal(r.sessionId, "a4-example-seat")
  assert.equal(r.type, "agent")
  assert.deepEqual(r.prompt, { name: "prompts/a4-example-seat", version: 1 })
  assert.equal(r.metadata.tmux, "miadi-tmux://gmusic@eury:a4-example-seat")
  assert.equal(r.metadata.originSha256, "2eacc85be72d3d92dbdaf18be6118b99b1e3c84ab91381a0ffd43449480bd97e")
  assert.equal(r.metadata.expectProject, "Ceremony")
  assert.ok(!("chatId" in r.metadata), "a null is left out")
  assert.equal(r.startedAt.toISOString(), "2026-12-14T17:06:08.000Z")
  assert.equal(r.endedAt.toISOString(), "2026-12-14T17:22:51.000Z")
  const byKey = Object.fromEntries(r.observations.map((o) => [o.key, o]))
  assert.deepEqual(Object.keys(byKey), ["phase:S1", "phase:S7", "phase:01", "event:relay-1", "generation:01:opus"])
  assert.equal(byKey["phase:S1"].parent, undefined)
  assert.equal(byKey["phase:01"].parent, "phase:S7")
  assert.equal(byKey["event:relay-1"].type, "event")
  assert.equal(byKey["event:relay-1"].parent, "phase:S7")
  assert.equal(byKey["generation:01:opus"].type, "generation")
  assert.equal(byKey["generation:01:opus"].model, "claude-opus-5-5")
  assert.equal(byKey["generation:01:opus"].name, "claude-opus-5-5 · 12 calls")
  assert.deepEqual(byKey["generation:01:opus"].metadata, { modelCalls: 12 })
  assert.equal(r.scores[0].comment, "Seven of eleven steps seen from the seat's host.")
})

test("a host path, a key, a media file name, an empty or overlong text is refused, wherever it sits", () => {
  for (const [text, why] of [
    ["primer at ~/.miadi/primers/x.md", /host path/],
    ["read /home/gmusic/notes", /host path/],
    ["key sk-lf-0123", /key prefix/],
    ["the take take-01.m4a", /media file/],
    ["", /empty/],
    ["x".repeat(1501), /longer than 1500/],
  ]) assert.throws(() => reviewedText(text, "w"), why)
  assert.equal(reviewedText("miadi-tmux://gmusic@eury:a4 and https://github.com/jgwill/Miadi/issues/1290", "w").length > 0, true)

  const inMetadata = statements()
  inMetadata.phases[0].metadata.primer = "~/.miadi/primers/a4-example-seat.md"
  assert.throws(() => sessionTraceRecord(session(), inMetadata), (e) => e instanceof UnreviewedText && e.where === "S1.metadata.primer")
  const inEvent = statements()
  inEvent.events[0].input = "Saved to /srv/miadi/x"
  assert.throws(() => sessionTraceRecord(session(), inEvent), (e) => e instanceof UnreviewedText && e.where === "relay-1.input")
})

test("statements that name another trace id, an unknown phase or another schema are refused", () => {
  assert.throws(() => sessionTraceRecord(session(), { ...statements(), traceId: "0".repeat(32) }), /the session's key is/)
  const orphan = statements()
  orphan.events[0].parent = "S9"
  assert.throws(() => sessionTraceRecord(session(), orphan), /no statement has: S9/)
  assert.throws(() => sessionTraceRecord({ ...session(), schema: "other" }, statements()), /expected assembly.session-trace.v1/)
})

test("the key is one function: another key changes the trace id and nothing else", () => {
  const r = sessionTraceRecord(session(), statements(), { key: (name) => ({ traceId: "f".repeat(32), sessionId: `${name}#1` }) })
  assert.equal(r.traceId, "f".repeat(32))
  assert.equal(r.sessionId, "a4-example-seat#1")
  assert.equal(r.observations.length, 5)
})

test("a send writes one OTLP request to a stub provider, with the generation's model and usage", async () => {
  const calls = []
  const fetch = async (url, init) => {
    calls.push({ path: new URL(url).pathname, body: init.body ? JSON.parse(init.body) : undefined })
    return new Response("{}", { status: 200 })
  }
  const env = { CEREMONY_LANGFUSE_PUBLIC_KEY: "pk-test", CEREMONY_LANGFUSE_SECRET_KEY: "sk-test", CEREMONY_LANGFUSE_BASE_URL: "https://langfuse.invalid" }
  const summary = await sendSessionTrace("ceremony", sessionTraceRecord(session(), statements()), { env, fetch })
  assert.equal(summary.address, `miadi-tracing:ceremony/trace/${sessionTraceKey("a4-example-seat").traceId}`)
  assert.deepEqual(summary.types, { span: 3, event: 1, generation: 1 })
  assert.equal(summary.observations, 6)
  const otlp = calls.filter((c) => c.path.endsWith("/otel/v1/traces"))
  assert.equal(otlp.length, 1)
  const spans = otlp[0].body.resourceSpans[0].scopeSpans[0].spans
  const gen = spans.find((s) => s.attributes.some((a) => a.key === "langfuse.observation.type" && a.value.stringValue === "generation"))
  const attr = Object.fromEntries(gen.attributes.map((a) => [a.key, a.value]))
  assert.equal(attr["langfuse.observation.model.name"].stringValue, "claude-opus-5-5")
  assert.equal(attr["gen_ai.usage.input_tokens"].intValue, "1200")
  await assert.rejects(sendSessionTrace("creative", sessionTraceRecord(session(), statements()), { env, fetch }), /has no keys/)
})

test("llmops send without --send prints a dry run and sends nothing; a refused text exits 1", () => {
  const cli = here("../dist/cli.js")
  const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/LANGFUSE/.test(k)))
  const dry = spawnSync(process.execPath, [cli, "send", SESSION_FILE, STATEMENTS_FILE], { encoding: "utf8", env: { ...clean, HOME: "/nonexistent" } })
  assert.equal(dry.status, 0, dry.stderr)
  const out = JSON.parse(dry.stdout.trim().split("\n").pop())
  assert.equal(out.dryRun, true)
  assert.equal(out.observations, 6)
  const bad = spawnSync(process.execPath, [cli, "send", SESSION_FILE, SESSION_FILE], { encoding: "utf8", env: { ...clean, HOME: "/nonexistent" } })
  assert.equal(bad.status, 1)
})
