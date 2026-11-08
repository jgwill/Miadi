import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import {
  appendTerminalBinding,
  makeTerminalBinding,
  type TerminalBindingRecord
} from "../src/sessionBinding";

const fixedAt = "2026-10-06T20:00:00.000Z";

test("makeTerminalBinding carries a real tmux address without inventing fields", () => {
  const record = makeTerminalBinding({
    event: "session.start",
    sessionId: "hermes-session-1",
    at: fixedAt,
    source: "new",
    cwd: "/workspace/repo",
    pid: 4242,
    argv: ["hermes", "--cli"],
    launchAlias: "mightyeagle",
    name: "MightyEagle Telegram",
    platform: "cli",
    model: "gpt-5.6",
    tmux: {
      session: "miadi-hermes",
      window: 1,
      pane: 2,
      pane_id: "%7",
      socket: "/tmp/tmux-1007/default"
    }
  });

  assert.equal(record.event, "session.start");
  assert.equal(record.agent, "hermes");
  assert.equal(record.session_id, "hermes-session-1");
  assert.deepEqual(record.name, {
    name: "MightyEagle Telegram",
    source: "hermes",
    since: Date.parse(fixedAt),
    former: []
  });
  assert.equal(record.tmux?.session, "miadi-hermes");
  assert.equal(record.platform, "cli");
});

test("makeTerminalBinding leaves tmux absent for gateway sessions", () => {
  const record = makeTerminalBinding({
    event: "session.start",
    sessionId: "telegram:8754600172",
    at: fixedAt,
    platform: "telegram"
  });

  assert.equal("tmux" in record, false);
  assert.equal(record.platform, "telegram");
});

test("appendTerminalBinding writes one append-only JSONL record", () => {
  const root = mkdtempSync(join(tmpdir(), "hermes-conductor-binding-"));
  try {
    const record: TerminalBindingRecord = makeTerminalBinding({
      event: "session.end",
      sessionId: "hermes-session-2",
      at: fixedAt,
      reason: "shutdown"
    });
    const path = appendTerminalBinding(record, root);
    assert.equal(path, join(root, "data", "terminal_bindings.jsonl"));
    assert.deepEqual(
      readFileSync(path, "utf8").trim().split("\n").map((line) => JSON.parse(line)),
      [record]
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("makeTerminalBinding rejects unsafe session ids", () => {
  assert.throws(
    () => makeTerminalBinding({ event: "session.start", sessionId: "../escape", at: fixedAt }),
    /invalid session id/
  );
});
