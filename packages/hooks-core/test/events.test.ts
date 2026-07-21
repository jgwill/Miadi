import assert from "node:assert/strict";
import { test } from "node:test";

import {
  AGENT_KINDS,
  isCanonicalEvent,
  NATIVE_EVENT_MAP,
  toCanonicalEvent
} from "../src/events";

test("each agent maps its native events onto canonical events", () => {
  for (const agent of AGENT_KINDS) {
    const map = NATIVE_EVENT_MAP[agent];
    for (const [native, canonical] of Object.entries(map)) {
      assert.equal(
        toCanonicalEvent(agent, native),
        canonical,
        `${agent}.${native}`
      );
      assert.ok(isCanonicalEvent(canonical), `${canonical} is canonical`);
    }
  }
});

test("key cross-agent equivalences land on the same canonical event", () => {
  assert.equal(toCanonicalEvent("claude", "PreToolUse"), "tool.before");
  assert.equal(toCanonicalEvent("gemini", "BeforeTool"), "tool.before");
  assert.equal(toCanonicalEvent("hermes", "pre_tool_call"), "tool.before");
  assert.equal(toCanonicalEvent("copilot", "preToolUse"), "tool.before");
  assert.equal(toCanonicalEvent("codex", "PreToolUse"), "tool.before");
});

test("hermes outliers map as documented", () => {
  assert.equal(toCanonicalEvent("hermes", "pre_llm_call"), "prompt.submit");
  assert.equal(toCanonicalEvent("hermes", "agent:start"), "notification");
});

test("unknown native events return undefined", () => {
  assert.equal(toCanonicalEvent("claude", "NoSuchEvent"), undefined);
});

test("episode dependency wait is a canonical event", () => {
  assert.ok(isCanonicalEvent("episode.dependency.awaiting"));
});
