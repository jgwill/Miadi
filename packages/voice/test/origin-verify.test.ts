// Is the declared return address real?
//
// The case that paid for this file: message `cf66ab5d`, 2026-08-05, declared
// herdr session "default" workspace "wH" pane "wH:p2" as mia@gaia — the portal's
// own host and user — and no `wH` workspace has ever existed there. The card
// rendered a Steer button; the button answered "that pane is gone". Requiring
// the field taught the agent to produce a value, not to read one.
//
// The three outcomes are asserted separately because collapsing any two of them
// is the failure: `absent` must refuse, `unprovable` must not, and `live` must
// be the only thing that earns `attested: "server"`.
// Run: cd packages/voice && npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { probeOriginTarget, OriginUnverifiedError } from "../src/origin-verify";
import { requireOrigin, type VoiceOriginInput } from "../src/origin";

const HOST = "gaia";
const USER = "mia";

const herdrInput: VoiceOriginInput = {
  user: "mia",
  host: "gaia",
  cwd: "/a/src/Miadi-18",
  multiplexer: "herdr",
  session: "stcbot",
  workspace: "w1T",
  pane: "w1T:p1",
};

const tmuxInput: VoiceOriginInput = {
  user: "mia",
  host: "gaia",
  cwd: "/a/src/Miadi-18",
  multiplexer: "tmux",
  session: "stcbot",
  pane: "%127",
};

/** A runner that answers per (file, argv) and records what it was asked. */
function runnerFor(answers: (file: string, args: readonly string[]) => string | Error) {
  const calls: string[][] = [];
  return {
    calls,
    run: async (file: string, args: readonly string[]) => {
      calls.push([file, ...args]);
      const a = answers(file, args);
      if (a instanceof Error) throw a;
      return { stdout: a, stderr: "" };
    },
  };
}

const herdrPanes = (ids: string[], label?: string) =>
  JSON.stringify({
    id: "cli:pane:list",
    result: { panes: ids.map((id) => ({ pane_id: id, ...(label && id === ids[0] ? { label } : {}) })) },
  });

test("a herdr pane that is in the live inventory verifies, and the probe names the session", async () => {
  const { calls, run } = runnerFor(() => herdrPanes(["w1T:p1", "w1T:p3"]));
  const result = await probeOriginTarget(requireOrigin(herdrInput, HOST, USER), run);

  assert.equal(result.state, "live");
  // The probe must ask the DECLARED session, never `default` — asking the wrong
  // session is how a live pane reports itself gone.
  assert.ok(
    calls.some((c) => c.join(" ") === "herdr --session stcbot pane list"),
    `expected a session-scoped pane list, got: ${JSON.stringify(calls)}`,
  );
});

test("the cf66ab5d case: a fabricated pane in a live session is ABSENT, and the refusal says what is there", async () => {
  const { run } = runnerFor(() => herdrPanes(["w1T:p1", "w1T:p3"]));
  const result = await probeOriginTarget(
    requireOrigin({ ...herdrInput, pane: "wH:p2", workspace: "wH" }, HOST, USER),
    run,
  );

  assert.equal(result.state, "absent");
  assert.match(result.observed ?? "", /none is wH:p2/);
  // The remedy is the inventory itself: an agent that reads this knows what to
  // send instead. A bare "not found" would leave it guessing again.
  assert.match(result.observed ?? "", /w1T:p1/);
});

test("a session that does not exist is ABSENT when herdr itself answers", async () => {
  // Two-step: the bare `herdr pane list` proves herdr is up, so the per-session
  // failure can only mean the session is not there.
  const { run } = runnerFor((_file, args) =>
    args[0] === "--session" ? new Error("Os { code: 2, kind: NotFound }") : herdrPanes(["w1T:p1"]),
  );
  const result = await probeOriginTarget(requireOrigin(herdrInput, HOST, USER), run);

  assert.equal(result.state, "absent");
  assert.match(result.observed ?? "", /not one of its sessions/);
});

test("a herdr that is not there at all is UNPROVABLE, never absent", async () => {
  // The distinction this whole file exists for: an unreadable inventory proves
  // nothing, and refusing on it would take voice down whenever herdr hiccups.
  const enoent = Object.assign(new Error("spawn herdr ENOENT"), { code: "ENOENT" });
  const { run } = runnerFor(() => enoent);
  const result = await probeOriginTarget(requireOrigin(herdrInput, HOST, USER), run);

  assert.equal(result.state, "unprovable");
  assert.match(result.reason ?? "", /binary not found/);
});

test("a durable label verifies even after the pane id has perished", async () => {
  const { run } = runnerFor(() => herdrPanes(["w1T:p9"], "stcbot"));
  const result = await probeOriginTarget(
    requireOrigin({ ...herdrInput, pane: "w1T:p1", label: "stcbot" }, HOST, USER),
    run,
  );
  assert.equal(result.state, "live");
  assert.match(result.observed ?? "", /labelled "stcbot"/);
});

test("tmux: a live session+pane verifies; a pane the session does not hold is absent", async () => {
  const inventory = "stcbot\t%127\nstcbot\t%128\nother\t%3\n";
  const { run } = runnerFor(() => inventory);

  assert.equal((await probeOriginTarget(requireOrigin(tmuxInput, HOST, USER), run)).state, "live");

  const miss = await probeOriginTarget(requireOrigin({ ...tmuxInput, pane: "%999" }, HOST, USER), run);
  assert.equal(miss.state, "absent");
  assert.match(miss.observed ?? "", /%127/);
});

test("tmux: a session nobody is running is absent, and the refusal lists the ones that are", async () => {
  const { run } = runnerFor(() => "other\t%3\n");
  const result = await probeOriginTarget(requireOrigin(tmuxInput, HOST, USER), run);
  assert.equal(result.state, "absent");
  assert.match(result.observed ?? "", /sessions present: other/);
});

test("a foreign host or user is UNPROVABLE without running anything", async () => {
  // 0700 per-user sockets: this process cannot read that inventory even to
  // disprove it, and pretending otherwise would refuse honest publishers.
  const { calls, run } = runnerFor(() => "");
  const other = await probeOriginTarget(requireOrigin({ ...tmuxInput, host: "ilex" }, HOST, USER), run);
  assert.equal(other.state, "unprovable");
  assert.match(other.reason ?? "", /other-host/);
  assert.equal(calls.length, 0, "no command should run for an address this host cannot read");
});

test("OriginUnverifiedError carries the probe command so a human can re-run it", async () => {
  const { run } = runnerFor(() => herdrPanes(["w1T:p1"]));
  const result = await probeOriginTarget(
    requireOrigin({ ...herdrInput, pane: "wH:p2" }, HOST, USER),
    run,
  );
  const e = new OriginUnverifiedError(result);
  assert.match(e.message, /herdr --session stcbot pane list/);
  assert.match(e.message, /worse than none/);
});

// 2026-10-07: gaia rebooted. The seat that published from episode-339-mia-companion
// %85 was resumed in %19 of that session, and %85 went to another session.
const AFTER_REBOOT = "episode-339-mia-companion\t%19\nmiadi-swarmvault\t%85\n";
const seat: VoiceOriginInput = { ...tmuxInput, session: "episode-339-mia-companion", pane: "%85", occupantId: "4ae4c17d" };
const resumedIn = (session: string, pane: string, event = "session.start") => async () => [
  { at: "2026-10-03T21:45:34Z", event: "session.start", session_id: "4ae4c17d", tmux: { session: "episode-339-mia-companion", pane_id: "%85" } },
  { at: "2026-10-07T14:26:53Z", event, session_id: "4ae4c17d", tmux: { session, pane_id: pane } },
];

test("tmux after a reboot: a perished pane follows its occupant on the binding line to the live pane it was resumed in", async () => {
  const { run } = runnerFor(() => AFTER_REBOOT);
  const result = await probeOriginTarget(requireOrigin(seat, HOST, USER), run, resumedIn("episode-339-mia-companion", "%19"));
  assert.equal(result.state, "live");
  assert.deepEqual(result.followed, { session: "episode-339-mia-companion", pane: "%19" });
  assert.match(result.observed ?? "", /holds no pane %85/, "the refusal it replaced is kept in the record");
  assert.match(result.observed ?? "", /occupant 4ae4c17d in tmux session "episode-339-mia-companion" pane %19/);

  // The restore put it in a session of another name: the occupant decides, not the name.
  const renamed = await probeOriginTarget(requireOrigin(seat, HOST, USER), runnerFor(() => "mia-339\t%19\n").run, resumedIn("mia-339", "%19"));
  assert.deepEqual(renamed.followed, { session: "mia-339", pane: "%19" });
});

test("tmux after a reboot: without proof on the binding line the perished pane is still absent", async () => {
  const { run } = runnerFor(() => AFTER_REBOOT);
  const ended = await probeOriginTarget(requireOrigin(seat, HOST, USER), run, resumedIn("episode-339-mia-companion", "%19", "session.end"));
  assert.equal(ended.state, "absent", "the occupant's session was closed");
  const notLive = await probeOriginTarget(requireOrigin(seat, HOST, USER), run, resumedIn("episode-339-mia-companion", "%42"));
  assert.equal(notLive.state, "absent", "the binding line names a pane that is not live");
  const unknown = await probeOriginTarget(requireOrigin({ ...seat, occupantId: "someone-else" }, HOST, USER), run, resumedIn("episode-339-mia-companion", "%19"));
  assert.equal(unknown.state, "absent", "no binding for that occupant");
  const read = { count: 0 };
  const anonymous = await probeOriginTarget(requireOrigin({ ...seat, occupantId: undefined }, HOST, USER), run, async () => { read.count++; return []; });
  assert.equal(anonymous.state, "absent");
  assert.equal(read.count, 0, "an origin with no occupant is never looked up");
  assert.equal(anonymous.followed, undefined);
});
