/**
 * Contract tests for POST /api/workflow/langfuse/webhook.
 *
 * Run:
 *   node --experimental-transform-types --test tests/langfuse-callout-route.test.mjs
 *
 * Ref: jgwill/Miadi#637
 */

import { before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import {
  registerRouteTestHooks,
  importRoute,
} from "./helpers/next-route-harness.mjs";

registerRouteTestHooks({
  stubs: {
    "@upstash/redis": "upstash-redis.mjs",
    "@/lib/tracer": "tracer.mjs",
  },
});

const WRITER = "test-writer-token-jgwill-miadi-637-writer";
const VALID_PAYLOAD = {
  version: 1,
  items: [
    {
      projectId: "project-123",
      traceId: "trace-123",
      observationId: null,
      sessionId: "session-123",
    },
  ],
};

let route;
let redisStub;

before(async () => {
  process.env.MIADI_API_TOKEN_WRITER = WRITER;
  process.env.KV_REST_API_URL = "https://redis.invalid";
  process.env.KV_REST_API_TOKEN = "test-kv-token";
  route = await importRoute("app/api/workflow/langfuse/webhook/route.ts");
  redisStub = await import("./helpers/stubs/upstash-redis.mjs");
});

beforeEach(() => {
  redisStub.resetRedisCalls();
});

function post(body, { token = WRITER, contentType = "application/json" } = {}) {
  const headers = { "content-type": contentType };
  if (token) headers.authorization = `Bearer ${token}`;
  return new Request("http://localhost:3335/api/workflow/langfuse/webhook", {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

test("requires the Miadi writer token", async () => {
  const response = await route.POST(post(VALID_PAYLOAD, { token: null }));
  assert.equal(response.status, 401);
  assert.equal(redisStub.redisCalls().length, 0);
});

test("requires the JSON content type", async () => {
  const response = await route.POST(
    post(VALID_PAYLOAD, { contentType: "text/plain" }),
  );
  assert.equal(response.status, 415);
  assert.equal(redisStub.redisCalls().length, 0);
});

test("rejects invalid JSON and invalid v1 envelopes", async () => {
  const malformed = await route.POST(post("{"));
  assert.equal(malformed.status, 400);

  const wrongVersion = await route.POST(post({ ...VALID_PAYLOAD, version: 2 }));
  assert.equal(wrongVersion.status, 400);

  const missingNullableFields = await route.POST(
    post({
      version: 1,
      items: [{ projectId: "project-123", traceId: "trace-123" }],
    }),
  );
  assert.equal(missingNullableFields.status, 400);
  assert.equal(redisStub.redisCalls().length, 0);
});

test("stores and enqueues a normalized callout before acknowledging it", async () => {
  const response = await route.POST(post(VALID_PAYLOAD));
  assert.equal(response.status, 202);

  const body = await response.json();
  assert.equal(body.received, true);
  assert.equal(body.eventType, "langfuse.web-callout");
  assert.equal(body.itemCount, 1);
  assert.match(body.eventId, /^[0-9a-f-]{36}$/);

  const calls = redisStub.redisCalls();
  const setCall = calls.find(([operation]) => operation === "set");
  assert.equal(setCall[1], `langfuse:event:${body.eventId}`);
  assert.deepEqual(setCall[2].items, VALID_PAYLOAD.items);
  assert.equal(setCall[2].eventType, "langfuse.web-callout");
  assert.deepEqual(setCall[3], { ex: 604800 });
  assert.deepEqual(
    calls.find(([operation]) => operation === "lpush"),
    ["lpush", "langfuse:events:queue", `langfuse:event:${body.eventId}`],
  );
  assert.deepEqual(
    calls.find(([operation]) => operation === "ltrim"),
    ["ltrim", "langfuse:events:queue", 0, 999],
  );
  assert.equal(calls.at(-1)[0], "exec");
});
