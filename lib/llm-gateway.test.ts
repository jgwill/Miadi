import assert from "node:assert/strict"
import { afterEach, beforeEach, test } from "node:test"
import { createMessage, gatewayHeaders, gatewayModel, gatewayTraceAddress } from "./llm-gateway.ts"

const realFetch = globalThis.fetch
const saved = { key: process.env.LANGFUSE_GATEWAY_KEY, host: process.env.LANGFUSE_GATEWAY_HOST }
const answer = {
  id: "msg_1",
  type: "message",
  role: "assistant",
  model: "claude-haiku-5-5",
  content: [{ type: "text", text: "hello" }],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 },
}
const params = { model: "claude-haiku-5-5", max_tokens: 10, messages: [{ role: "user" as const, content: "hi" }] }

let seen: { url: string; headers: Headers; body: { model: string } } | null

function respondWith(headers: Record<string, string>) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    seen = { url: String(input), headers: new Headers(init?.headers), body: JSON.parse(String(init?.body)) }
    return new Response(JSON.stringify(answer), { status: 200, headers: { "content-type": "application/json", ...headers } })
  }) as typeof fetch
}

beforeEach(() => {
  seen = null
  delete process.env.LANGFUSE_GATEWAY_KEY
  delete process.env.LANGFUSE_GATEWAY_HOST
})

afterEach(() => {
  globalThis.fetch = realFetch
  for (const [name, value] of [["LANGFUSE_GATEWAY_KEY", saved.key], ["LANGFUSE_GATEWAY_HOST", saved.host]] as const) {
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
  }
})

test("without the gateway, the call goes to Anthropic with the caller's key and no labels", async () => {
  respondWith({})
  const { message, traceId } = await createMessage("direct-key", params, { name: "t" })
  assert.equal(new URL(seen!.url).hostname, "api.anthropic.com")
  assert.equal(seen!.headers.get("authorization"), "Bearer direct-key")
  assert.equal(seen!.headers.get("x-api-key"), null)
  assert.equal(seen!.body.model, "claude-haiku-5-5")
  assert.equal(seen!.headers.get("langfuse-trace-name"), null)
  assert.equal(traceId, null)
  assert.equal(message.id, "msg_1")
})

test("one gateway variable alone is not enough to leave the direct path", async () => {
  respondWith({})
  process.env.LANGFUSE_GATEWAY_KEY = "gateway-key"
  await createMessage("direct-key", params, { name: "t" })
  assert.equal(new URL(seen!.url).hostname, "api.anthropic.com")
})

test("with the gateway, the call uses its key, route, model id and labels, and returns the trace id", async () => {
  respondWith({ "langfuse-trace-id": "abc123" })
  process.env.LANGFUSE_GATEWAY_KEY = "gateway-key"
  process.env.LANGFUSE_GATEWAY_HOST = "https://gateway.example.com/"
  const { traceId } = await createMessage("direct-key", params, { name: "ncp-studio-turn", sessionId: "s-1", tags: ["ncp"], metadata: { project: "p1" } })
  assert.equal(seen!.url, "https://gateway.example.com/anthropic/v1/messages")
  assert.equal(seen!.headers.get("x-api-key"), "gateway-key")
  assert.equal(seen!.headers.get("authorization"), null)
  assert.equal(seen!.body.model, "anthropic:claude-haiku-5-5")
  assert.equal(seen!.headers.get("langfuse-trace-name"), "ncp-studio-turn")
  assert.equal(seen!.headers.get("langfuse-session-id"), "s-1")
  assert.equal(seen!.headers.get("langfuse-tags"), "ncp")
  assert.equal(seen!.headers.get("langfuse-metadata"), "project:p1")
  assert.equal(traceId, "abc123")
})

test("a model id that already names its credential is left alone", () => {
  assert.equal(gatewayModel("other:claude-haiku-5-5"), "other:claude-haiku-5-5")
})

test("labels are encoded and capped, so a comma or an accent cannot break the header", () => {
  const headers = gatewayHeaders({ name: "é", tags: ["a,b", "c"], metadata: { k: "x,y" }, sessionId: "s".repeat(500) })
  assert.equal(headers["langfuse-trace-name"], "%C3%A9")
  assert.equal(headers["langfuse-tags"], "a%2Cb,c")
  assert.equal(headers["langfuse-metadata"], "k:x%2Cy")
  assert.equal(headers["langfuse-session-id"].length, 200)
})

test("a trace id becomes the factory's address in the Engineering domain", () => {
  assert.equal(gatewayTraceAddress("abc"), "miadi-tracing:eng/trace/abc")
})
