// A Mission whose session runs in another local account on the factory host (jgwill/Miadi#1282).
import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { accountTmux, approverReaches, doorParts, inferSessionAccount, missionAccountOf, otherAccountOf } from "../dist/account-door.js";
import { executeApproved, runBrief } from "../dist/approve.js";
import { MiadiError } from "../dist/miadi.js";
import { missionStatus } from "../dist/mission-status.js";
import { projectRequest } from "../dist/request-state.js";

const GUILLAUME = { person_id: "person:guillaume", name: "Guillaume", client_id: "claude-code", client_name: "Claude Code" };
const approver = { id: "person:guillaume", name: "Guillaume", api_tier: "write", token: "t".repeat(20) };

const run = (over = {}) => ({
  id: "run_request:1282-unit",
  kind: "run_request",
  created_at: "2026-12-13T21:00:00Z",
  actor: GUILLAUME,
  refs: ["jgwill/Miadi#1274"],
  evidence_refs: [],
  circle: "engineering",
  approval_state: "approved",
  state: "in_progress",
  body: { task: "Record intentions.", session: "t8-connector", account: "jgi", resolved_provider: "claude", steering: { max_attempts: 5 } },
  ...over,
});
const ledgerOf = (records) => ({ all: () => records, append: (r) => (records.push(r), r) });
const deps = (records, factoryDir, over = {}) => ({
  config: { stateDir: factoryDir, reviewUrl: "http://reviews.test" },
  ledger: ledgerOf(records),
  miadi: {},
  identify: async () => null,
  factoryDir,
  ownAccount: "mia",
  // The factory's own tmux does not hold the session: that is the case this issue is about.
  tmuxSessions: () => [],
  ...over,
});
const queued = (dir) => (existsSync(join(dir, "queue")) ? readdirSync(join(dir, "queue")).filter((f) => f.endsWith(".md")) : []);

test("1282: a request naming another account is approved only when Miadi lets the approver write to that session", async () => {
  const refusedDir = mkdtempSync(join(tmpdir(), "connector-1282-no-"));
  const asked = [];
  const refused = await executeApproved(run(), approver, deps([run()], refusedDir, {
    accountReach: async (p, account, session) => (asked.push([p.id, account, session]), { ok: false, why: "Miadi refuses you writing to t8-connector of account jgi (403)." }),
  }));
  assert.equal(refused.outcome, "failed");
  assert.match(refused.message, /No brief was written\. Miadi refuses you writing/);
  assert.deepEqual(asked, [["person:guillaume", "jgi", "t8-connector"]], "asked as the approver, for that account and session");
  assert.deepEqual(queued(refusedDir), [], "no brief, and no stand-in seat");

  const dir = mkdtempSync(join(tmpdir(), "connector-1282-ok-"));
  const ok = await executeApproved(run(), approver, deps([run()], dir, { accountReach: async () => ({ ok: true, pane: "%21" }) }));
  assert.equal(ok.outcome, "queued", ok.message);
  assert.equal(ok.to, "t8-connector", "the session as named, never new:");
  assert.equal(ok.account, "jgi");
  assert.equal(ok.account_pane, "%21");
  const brief = readFileSync(join(dir, "queue", ok.file), "utf8");
  assert.match(brief, /<input to="t8-connector" account="jgi" status="send"/);
  assert.doesNotMatch(brief, /new:|cwd=/);
});

test("1282: a request on the factory's own account keeps its old brief; naming the own account is the same", () => {
  const own = run({ body: { task: "x", session: "seat-a", resolved_provider: "claude" } });
  const { to, brief } = runBrief(own, approver, ["seat-a"], undefined, {}, [], "mia");
  assert.equal(to, "seat-a");
  assert.doesNotMatch(brief, /account=/);
  const same = runBrief(run({ body: { task: "x", session: "seat-b", account: "mia" } }), approver, [], undefined, {}, [], "mia");
  assert.equal(same.to, "new:seat-b", "the factory's own account still opens a session it does not find");
  assert.doesNotMatch(same.brief, /account=/);
  assert.equal(otherAccountOf({ account: "jgi" }, "mia"), "jgi");
  assert.equal(otherAccountOf({ account: "mia" }, "mia"), null);
  assert.equal(otherAccountOf({}, "mia"), null);
});

test("1282: Miadi answers the approval check as the approver: not listed, refused by the write gate, unreachable, or reached", async () => {
  const row = { account: { host: "gaia", user: "jgi" }, session_name: "t8-connector", pane_id: "%21", command: "claude" };
  const client = (terminals, steer) => ({
    calls: [],
    async request(token, method, path, body) {
      this.calls.push([token, method, path, body]);
      if (path === "/api/tide/terminals") return terminals();
      return steer(body);
    },
  });
  const listed = client(() => [], () => ({}));
  assert.match((await approverReaches(listed, "tok", "jgi", "t8-connector")).why, /not among the sessions Miadi lets you reach/);

  const witness = client(() => [row], () => { throw new MiadiError(403, "/api/tide/steer", { error: "forbidden" }); });
  const w = await approverReaches(witness, "tok", "jgi", "t8-connector");
  assert.equal(w.ok, false);
  assert.match(w.why, /refuses you writing to t8-connector of account jgi \(403\)/);

  const down = client(() => { throw new MiadiError(0, "/api/tide/terminals", {}); }, () => ({}));
  assert.match((await approverReaches(down, "tok", "jgi", "t8-connector")).why, /Try again in a minute/);

  const writer = client(() => [row], () => ({ mode: "preview" }));
  assert.deepEqual(await approverReaches(writer, "tok", "jgi", "t8-connector"), { ok: true, pane: "%21" });
  const [token, method, path, body] = writer.calls[1];
  assert.equal(token, "tok", "the approver's own token");
  assert.equal(method, "POST");
  assert.equal(path, "/api/tide/steer");
  assert.deepEqual({ account: body.account, pane: body.pane, expect_session: body.expect_session, preview: body.preview }, { account: "jgi@gaia", pane: "%21", expect_session: "t8-connector", preview: true }, "Miadi's own form of the account");
});

test("1282: the door reads and types as the account, the agent's pane first, one line at most 8000 bytes a part", () => {
  const calls = [];
  const exec = (file, args, options) => {
    calls.push([file, args, options.input]);
    const [verb, , what] = args.slice(2);
    if (verb === "tide-read" && what === "terminals") {
      return JSON.stringify([
        { session_name: "t8-connector", pane_id: "%20", command: "bash", pane_active: false },
        { session_name: "t8-connector", pane_id: "%21", command: "claude", pane_active: true },
        { session_name: "other", pane_id: "%9", command: "claude" },
      ]);
    }
    if (verb === "tide-read" && what === "peek") return JSON.stringify({ target: args[5], content: "❯ \n" });
    return "";
  };
  const t = accountTmux("jgi", { door: "/door", exec });
  assert.deepEqual(t.listSessions(), ["t8-connector", "other"]);
  const panes = t.listPanes("t8-connector");
  assert.deepEqual(panes.map((p) => [p.id, p.window, p.pane, p.command]), [["%21", 0, 0, "claude"], ["%20", 0, 1, "bash"]]);
  assert.equal(t.capture("t8-connector:0.0"), "❯ \n");
  t.sendLiteral("t8-connector:0.0", "Read the brief\nand act.");
  t.sendEnter("t8-connector:0.0");
  const acts = calls.filter(([, args]) => args[2] === "tide-act");
  assert.deepEqual(acts.map(([file, args, input]) => [file, ...args, input]), [
    ["sudo", "-n", "/door", "tide-act", "jgi", "type", "%21", "Read the brief and act."],
    ["sudo", "-n", "/door", "tide-act", "jgi", "key", "%21", "Enter", undefined],
  ]);
  assert.throws(() => t.sendEnter("gone:0.3"), /no pane known/);
  assert.throws(() => accountTmux("Not A User"), /not an account name/);
  const parts = doorParts("é".repeat(5000));
  assert.equal(parts.length, 2);
  assert.ok(parts.every((p) => Buffer.byteLength(p) <= 8000));
  assert.equal(parts.join(""), "é".repeat(5000));
});

test("1282: an approved steer of a run in another account goes through the door, never the factory's tmux", async () => {
  const dir = mkdtempSync(join(tmpdir(), "connector-1282-steer-"));
  const grant = run();
  const steer = {
    id: "session_steer_request:1282-unit",
    kind: "session_steer_request",
    created_at: "2026-12-13T21:10:00Z",
    actor: GUILLAUME,
    refs: [grant.id],
    evidence_refs: [],
    approval_state: "approved",
    state: "in_progress",
    body: { instruction: "Also record the account in mission_status.", session: "t8-connector" },
  };
  const typed = [];
  const rule = "─".repeat(40);
  let screen = `${rule}\n❯ \n${rule}\n  ⏵⏵ bypass permissions on\n`;
  const door = {
    listPanes: () => [{ id: "%21", window: 0, pane: 0, command: "claude", active: true }],
    capture: () => screen,
    sendLiteral: (target, text) => typed.push([target, text]),
    sendEnter: () => (screen = `> Also record the account in mission_status.\n✽ Cerebrating… (1s)\n${rule}\n❯ \n${rule}\n  esc to interrupt\n`),
    available: () => true,
  };
  const factoryTmux = new Proxy({}, { get: () => () => assert.fail("the factory's own tmux is not used for another account") });
  const accounts = [];
  const result = await executeApproved(steer, approver, deps([grant, steer], dir, { steerSettleMs: 0, tmux: factoryTmux, accountTmux: (a) => (accounts.push(a), door) }));
  assert.deepEqual(accounts, ["jgi"]);
  assert.deepEqual(typed, [["t8-connector:0.0", "Also record the account in mission_status."]]);
  assert.ok(result.outcome !== "failed", result.message);
});

test("1282: mission_status looks for the session on its own account, and says unknown without a door", async () => {
  const approved = run({ completion_receipt: { decision: "approve", decided_by: { person_id: "p0", name: "Guillaume" }, decided_at: "2026-12-13T21:05:00Z", outcome: "queued", to: "t8-connector" } });
  const base = { projectOf: (r) => projectRequest(r, { queue: { state: "delivered" } }), queueOf: () => ({ state: "delivered" }) };
  const seen = [];
  const s = await missionStatus(approved.id, [approved], {
    ...base,
    tmuxSessions: () => assert.fail("the factory's sessions say nothing of another account"),
    accountSessions: (a) => (seen.push(a), ["t8-connector"]),
    paneBusy: () => assert.fail("the factory's panes are not peeked for another account"),
  });
  assert.deepEqual(seen, ["jgi"]);
  const target = s.sessions.find((x) => x.association === "brief_target");
  assert.equal(target.account, "jgi");
  assert.equal(target.live, "running");
  const unknown = await missionStatus(approved.id, [approved], { ...base, tmuxSessions: () => [] });
  assert.equal(unknown.sessions.find((x) => x.association === "brief_target").live, "unknown", "never absent because the factory's own tmux lacks it");
});

test("1282: a request naming only its session goes where that session's agent runs, from the approver's sessions in Miadi", async () => {
  const row = (user, session, command) => ({ account: { host: "gaia", user }, session_name: session, pane_id: `%${user.length}${command.length}`, command });
  const miadi = (rows) => ({ request: async (token, method, path) => (path === "/api/tide/terminals" ? rows : {}) });
  const S = "t8-coaia";
  // The case of run_request:e29207ee: a shell of that name on the factory's account, the agent on jgi's.
  assert.equal(await inferSessionAccount(miadi([row("mia", S, "bash"), row("jgi", S, "claude")]), "tok", S, "mia"), "jgi");
  assert.equal(await inferSessionAccount(miadi([row("mia", S, "claude"), row("jgi", S, "claude")]), "tok", S, "mia"), null, "an agent on the factory's own account keeps it there");
  assert.equal(await inferSessionAccount(miadi([row("jgi", S, "claude"), row("ava", S, "claude")]), "tok", S, "mia"), null, "two other accounts: nothing is guessed");
  assert.equal(await inferSessionAccount(miadi([row("jgi", S, "bash")]), "tok", S, "mia"), "jgi", "only jgi holds it");
  assert.equal(await inferSessionAccount(miadi([row("mia", S, "bash"), row("jgi", S, "bash")]), "tok", S, "mia"), null);
  assert.equal(await inferSessionAccount(miadi([]), "tok", S, "mia"), null, "a new session opens on the factory's account as before");
  assert.equal(await inferSessionAccount({ request: async () => { throw new MiadiError(0, "/api/tide/terminals", {}); } }, "tok", S, "mia"), null);

  const dir = mkdtempSync(join(tmpdir(), "connector-1282-infer-"));
  const legacy = run({ body: { task: "Adopt the contract.", session: S, resolved_provider: "claude" } });
  const reached = [];
  const ok = await executeApproved(legacy, approver, deps([legacy], dir, {
    sessionAccount: async (p, session, own) => (assert.equal(own, "mia"), session === S ? "jgi" : null),
    accountReach: async (p, account, session) => (reached.push([account, session]), { ok: true, pane: "%20" }),
  }));
  assert.equal(ok.outcome, "queued", ok.message);
  assert.equal(ok.account, "jgi");
  assert.equal(ok.account_found, "the approver's sessions in Miadi");
  assert.deepEqual(reached, [["jgi", S]], "the approver's write reach is still checked");
  assert.match(readFileSync(join(dir, "queue", ok.file), "utf8"), /<input to="t8-coaia" account="jgi" status="send"/);
});

test("1282: a Mission's account is the request's, else its approval's, else its delivery's", async () => {
  assert.equal(missionAccountOf({ body: { account: "jgi" } }, undefined, "mia"), "jgi");
  assert.equal(missionAccountOf({ body: {}, completion_receipt: { account: "jgi" } }, undefined, "mia"), "jgi");
  assert.equal(missionAccountOf({ body: {} }, { account: "jgi" }, "mia"), "jgi");
  assert.equal(missionAccountOf({ body: {} }, {}, "mia"), null);
  assert.equal(missionAccountOf({ body: { account: "mia" } }, undefined, "mia"), null);

  const legacy = run({ body: { task: "x", session: "t8-coaia", resolved_provider: "claude" }, completion_receipt: { decision: "approve", outcome: "queued", to: "t8-coaia" } });
  const receipt = { key: "k", at: "2026-12-13T21:36:30.050Z", record: legacy.id, tmux_session: "t8-coaia", created: false, pane_id: "%20", account: "jgi" };
  const s = await missionStatus(legacy.id, [legacy], {
    projectOf: (r) => projectRequest(r, { queue: { state: "delivered" } }),
    queueOf: () => ({ state: "delivered" }),
    ownAccount: "mia",
    factoryReceiptsOf: () => [receipt],
    tmuxSessions: () => assert.fail("a shell of the same name on the factory's account says nothing"),
    accountSessions: (a) => (assert.equal(a, "jgi"), ["t8-coaia"]),
    panePresent: () => assert.fail("the factory's panes are not read for jgi's session"),
  });
  const bound = s.sessions.find((x) => x.association === "factory_receipt");
  assert.equal(bound.account, "jgi");
  assert.equal(bound.live, "running");
});

// A new session in another account (jgwill/Miadi#1301).
const KNOWN = { state: "known", accounts: [{ account: "jgi", owner: "Guillaume", own: true, factory: false }, { account: "mia", owner: "Mia", own: false, factory: true }] };
const LYN = { id: "person:lyn", name: "Lyn", api_tier: "write", token: "l".repeat(20) };

test("1301: a session named in an account where it does not run opens there under that name, for a person who may start there", async () => {
  const dir = mkdtempSync(join(tmpdir(), "connector-1301-new-"));
  const absent = async () => ({ ok: false, absent: true, why: "Miadi lists no session t8-connector in account jgi for you." });
  const ok = await executeApproved(run(), approver, deps([run()], dir, { accountReach: absent, startAccounts: async () => KNOWN }));
  assert.equal(ok.outcome, "queued", ok.message);
  assert.equal(ok.account, "jgi");
  assert.match(readFileSync(join(dir, "queue", ok.file), "utf8"), /<input to="new:t8-connector" account="jgi" status="send"/);

  const none = mkdtempSync(join(tmpdir(), "connector-1301-none-"));
  const refused = await executeApproved(run(), LYN, deps([run()], none, { accountReach: absent, startAccounts: async () => ({ state: "known", accounts: [{ account: "lyn", own: true, factory: false }] }) }));
  assert.equal(refused.outcome, "failed");
  assert.match(refused.message, /Miadi lists no session t8-connector in account jgi/);
  assert.deepEqual(queued(none), []);

  const dotted = run({ body: { ...run().body, session: "t8.connector" } });
  const named = await executeApproved(dotted, approver, deps([dotted], none, { accountReach: absent, startAccounts: async () => KNOWN }));
  assert.match(named.message, /opens a session named with/);
});

test("1301: a session listed but refused to the approver is never opened a second time beside it", async () => {
  const dir = mkdtempSync(join(tmpdir(), "connector-1301-listed-"));
  const out = await executeApproved(run(), approver, deps([run()], dir, { accountReach: async () => ({ ok: false, why: "Miadi refuses you writing to t8-connector of account jgi (403)." }), startAccounts: async () => KNOWN }));
  assert.equal(out.outcome, "failed");
  assert.deepEqual(queued(dir), []);
});

test("1301: a reading job stays on the factory's account and asks Miadi nothing about accounts", async () => {
  const dir = mkdtempSync(join(tmpdir(), "connector-1301-reading-"));
  const r = run({ body: { task: "read", resolved_provider: "claude", reading: { id: "x" } } });
  const { placeMission } = await import("../dist/mission-account.js");
  const place = await placeMission(r, approver, { own: "mia", chosen: "jgi" }, { sessions: [], accounts: async () => assert.fail("asked"), reach: async () => assert.fail("asked"), infer: async () => assert.fail("asked") });
  assert.deepEqual(place, { account: "mia", by: "factory", existing: false });
  assert.deepEqual(queued(dir), []);
});

test("1301: Miadi's listing may be minutes old, so a session not in it is looked for again before it counts as absent", async () => {
  const asked = [];
  const row = { account: { user: "jgi" }, session_name: "t8-connector", pane_id: "%9" };
  const miadi = { request: async (_t, method, path) => (asked.push(path), path.endsWith("fresh=1") ? [row] : path === "/api/tide/terminals" ? [] : {}) };
  const reached = await approverReaches(miadi, approver.token, "jgi", "t8-connector");
  assert.equal(reached.ok, true, JSON.stringify(reached));
  assert.ok(asked.includes("/api/tide/terminals?fresh=1"));
  const gone = await approverReaches({ request: async () => [] }, approver.token, "jgi", "t8-connector");
  assert.equal(gone.absent, true);
});

test("1301: choosing another account for a request that names a session says the running one is left as it is", async () => {
  const { accountChoiceOf } = await import("../dist/mission-account.js");
  const named = accountChoiceOf(run(), approver, KNOWN, { own: "mia" });
  assert.equal(named.line, "As requested it goes to t8-connector in account jgi, and opens it there when it does not run there.");
  assert.equal(named.choices[0].line, "With your changes it goes to t8-connector in account mia, and opens it there when it does not run there. A t8-connector running in another account is left as it is.");
  const free = accountChoiceOf(run({ body: { task: "x", session: "t8-connector", default_account: "jgi" } }), approver, KNOWN, { own: "mia" });
  assert.equal(free.line, "As requested it goes to t8-connector where it runs. When it does not run, it opens in account jgi, where your missions open.");
});
