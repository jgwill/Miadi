// The write-side origin gate: what a publisher owes before a voice reaches the
// ledger, and what it is told when it owes something.
//
// WHY THESE CASES. Each one is a way a voice actually shipped unanswerable:
//   - no origin at all      → the MCP publish of 2026-08-04 (William's screenshot)
//   - multiplexer "none"    → what the server SILENTLY DOWNGRADES an unresolvable
//                             target to, then returns 200 for; the failure mode
//                             `scripts/voice_speak.py` documents at length
//   - herdr without session → pane ids are session-scoped and the CLI defaults to
//                             `default`, so the reply lands in the wrong session
//   - a copied pane id      → not detectable here; that is why `observedAt` and
//                             `occupantId` exist and why the help text says to
//                             read the values in the same invocation
//
// Reading stays lenient on purpose: `resolveOrigin` must keep rendering the ~100
// records that predate this rule. The two behaviours are asserted together so a
// future softening of one is visible against the other.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  checkOriginInput,
  requireOrigin,
  resolveOrigin,
  OriginDeclarationError,
  ORIGIN_CONTRACT_HELP,
  type VoiceOriginInput,
} from "../src/origin";

const HOST = "gaia";
const USER = "mia";

const tmuxOrigin: VoiceOriginInput = {
  user: "mia",
  host: "gaia",
  cwd: "/a/src/Miadi-18",
  multiplexer: "tmux",
  session: "stcbot",
  pane: "%127",
};

const herdrOrigin: VoiceOriginInput = {
  user: "mia",
  host: "gaia",
  cwd: "/a/src/Miadi-18",
  multiplexer: "herdr",
  session: "default",
  workspace: "w1Y",
  pane: "w1Y:pE",
  label: "voice-lane",
};

test("a deep folder is a working directory like another, and a token stays short (Episode 587)", () => {
  // The folder of a conversation in an episode is 216 characters long, and its reply had no voice.
  const deep = `/srv/miadi/episodes/${"a".repeat(195)}`;
  assert.deepEqual(checkOriginInput({ ...tmuxOrigin, cwd: deep }), []);
  assert.equal(requireOrigin({ ...tmuxOrigin, cwd: deep }, HOST, USER).cwd, deep);
  assert.match(checkOriginInput({ ...tmuxOrigin, cwd: `/${"a".repeat(1024)}` })[0] ?? "", /origin\.cwd .*1–1024/);
  assert.match(checkOriginInput({ ...tmuxOrigin, user: "a".repeat(201) })[0] ?? "", /origin\.user .*1–200/);
});

test("a complete tmux declaration publishes and resolves steerable", () => {
  assert.deepEqual(checkOriginInput(tmuxOrigin), []);
  const origin = requireOrigin(tmuxOrigin, HOST, USER);
  assert.equal(origin.reach, "steerable");
  assert.equal(origin.target.multiplexer, "tmux");
  assert.equal(origin.attested, "self-declared"); // never claimable by the caller
});

test("a complete herdr declaration publishes and keeps its session", () => {
  assert.deepEqual(checkOriginInput(herdrOrigin), []);
  const origin = requireOrigin(herdrOrigin, HOST, USER);
  assert.equal(origin.reach, "steerable");
  assert.equal(origin.target.multiplexer, "herdr");
  if (origin.target.multiplexer === "herdr") {
    assert.equal(origin.target.session, "default");
    assert.equal(origin.target.label, "voice-lane");
  }
});

test("no origin at all is refused, and the refusal carries the shape to send", () => {
  const problems = checkOriginInput(undefined);
  assert.equal(problems.length, 1);
  assert.match(problems[0], /absent/);

  assert.throws(
    () => requireOrigin(undefined, HOST, USER),
    (e: unknown) => {
      assert.ok(e instanceof OriginDeclarationError);
      assert.equal(e.help, ORIGIN_CONTRACT_HELP);
      assert.match(e.message, /multiplexer/); // the remedy travels with the refusal
      return true;
    },
  );
});

test('multiplexer "none" is refused on publish even though it is a legal stored shape', () => {
  const problems = checkOriginInput({
    user: "mia",
    host: "gaia",
    cwd: "/a/src",
    multiplexer: "none",
    agent: "some-cron",
  });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /cannot be answered/);

  // ...while READING one still renders. Old records must not disappear.
  const stored = resolveOrigin(
    { user: "mia", host: "gaia", multiplexer: "none", agent: "some-cron" },
    HOST,
    USER,
  );
  assert.equal(stored?.reach, "not-multiplexed");
});

test("every problem is reported at once, not one per round-trip", () => {
  const problems = checkOriginInput({ multiplexer: "herdr" });
  // user, host, cwd, session, workspace, pane — six, in one answer.
  assert.equal(problems.length, 6);
  for (const field of ["user", "host", "cwd", "session", "workspace", "pane"]) {
    assert.ok(
      problems.some((p) => p.includes(`origin.${field}`)),
      `expected a problem naming origin.${field}, got: ${problems.join(" | ")}`,
    );
  }
});

test("herdr without a session is refused, and the refusal says why it matters", () => {
  const problems = checkOriginInput({ ...herdrOrigin, session: undefined });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /session-scoped/);
});

test("tmux without a session is refused", () => {
  const problems = checkOriginInput({ ...tmuxOrigin, session: undefined });
  assert.deepEqual(problems.length, 1);
  assert.match(problems[0], /origin\.session is required when multiplexer is "tmux"/);
});

test("a shell-metacharacter payload in a declared field is refused, not half-cleaned", () => {
  const problems = checkOriginInput({ ...tmuxOrigin, session: "st;rm -rf /" });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /origin\.session is required/);

  const cwdProblems = checkOriginInput({ ...tmuxOrigin, cwd: "/a/$(whoami)" });
  assert.equal(cwdProblems.length, 1);
  assert.match(cwdProblems[0], /sanitizer/);
});

test("an unknown multiplexer name is refused rather than degraded", () => {
  const problems = checkOriginInput({ ...tmuxOrigin, multiplexer: "screen" });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /not one of tmux, herdr/);
});

test("a foreign host or a stranger's socket is a topology fact, not a bad declaration", () => {
  // The publisher did its part. The card must say plainly that nothing here can
  // reach it — and it must still publish, because refusing would delete the only
  // record that the message exists.
  assert.deepEqual(checkOriginInput({ ...tmuxOrigin, host: "ilex" }), []);
  assert.equal(requireOrigin({ ...tmuxOrigin, host: "ilex" }, HOST, USER).reach, "other-host");

  assert.deepEqual(checkOriginInput({ ...tmuxOrigin, user: "ava" }), []);
  assert.equal(requireOrigin({ ...tmuxOrigin, user: "ava" }, HOST, USER).reach, "other-user");
});
