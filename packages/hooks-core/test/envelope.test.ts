import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildAgentEnvelope,
  deriveIdempotencyKey,
  SCHEMA_VERSION,
  stableStringify,
  terminalDomainId
} from "../src/envelope";

test("terminalDomainId reads domain_id and the older universe_id", () => {
  assert.equal(
    terminalDomainId({ kind: "terminal", runtime: "tide-runtime", domain_id: "tide-contract" }),
    "tide-contract"
  );
  assert.equal(
    terminalDomainId({ kind: "terminal", runtime: "tide-runtime", universe_id: "tide-runtime" }),
    "tide-runtime"
  );
  assert.equal(
    terminalDomainId({
      kind: "terminal",
      runtime: "tide-runtime",
      domain_id: "new",
      universe_id: "old"
    }),
    "new"
  );
  assert.equal(terminalDomainId({ kind: "agent", agent: "claude" }), undefined);
});

test("stableStringify sorts keys regardless of insertion order", () => {
  assert.equal(
    stableStringify({ b: 1, a: { d: 2, c: 3 } }),
    stableStringify({ a: { c: 3, d: 2 }, b: 1 })
  );
});

test("idempotency key is deterministic and order-insensitive on payload", () => {
  const a = deriveIdempotencyKey({
    sessionId: "s1",
    agent: "codex",
    nativeEvent: "PostToolUse",
    payload: { x: 1, y: 2 }
  });
  const b = deriveIdempotencyKey({
    sessionId: "s1",
    agent: "codex",
    nativeEvent: "PostToolUse",
    payload: { y: 2, x: 1 }
  });
  assert.equal(a, b);
});

test("different session/agent/event/payload yields different key", () => {
  const base = {
    sessionId: "s1",
    agent: "codex",
    nativeEvent: "PostToolUse",
    payload: { x: 1 }
  } as const;
  assert.notEqual(
    deriveIdempotencyKey(base),
    deriveIdempotencyKey({ ...base, sessionId: "s2" })
  );
  assert.notEqual(
    deriveIdempotencyKey(base),
    deriveIdempotencyKey({ ...base, payload: { x: 2 } })
  );
});

test("buildAgentEnvelope carries source, canonical event and stamp", () => {
  const env = buildAgentEnvelope({
    agent: "claude",
    nativeEvent: "PreToolUse",
    canonicalEvent: "tool.before",
    sessionId: "s1",
    capturedBy: "claude_hooks",
    capturedAt: "2026-06-10T08:07:00.000Z",
    payload: { tool_name: "Bash" }
  });
  assert.equal(env.schema_version, SCHEMA_VERSION);
  assert.deepEqual(env.source, { kind: "agent", agent: "claude" });
  assert.equal(env.canonical_event, "tool.before");
  assert.equal(env.native_event, "PreToolUse");
  assert.equal(env.captured_by, "claude_hooks");
  assert.equal(typeof env.id, "string");
  assert.equal(env.idempotency_key.length, 64);
});
