// A mission names the capabilities it reaches, and a completion names the ones its commits changed
// (jgwill/Miadi#993, C6 to C10). The registry and the commits are real: jgwill/Miadi@eebdcd82 changed
// the connector, the mapper, hooks-interpreter and the miadi-repomap CLI, and jgwill/Miadi@591b9f74
// changed app/ alone, so its answer is empty. A test that needs a commit this clone does not hold skips.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { impactOf, readPackages } from "@miadi/relational-git-repository-mapper";

import { createConnectorApp } from "../dist/index.js";
import {
  capabilitiesLine,
  changedOf,
  chipsOf,
  commitOutputsOf,
  completionEffect,
  declaredOf,
  landHoldings,
  missionsOfCapability,
  readChangedCapabilities,
  resolveCapabilities,
} from "../dist/capabilities.js";
import { CAPABILITY_CSS, capabilitiesSection } from "../dist/capabilities-html.js";
import { current } from "../dist/records.js";
import { isRerunnable } from "../dist/approve.js";

const ADMIN = "person-token-admin-0123456789abcdef";
const READER = "person-token-reader-0123456789abcdef";
const PEOPLE = {
  [ADMIN]: { id: "person:guillaume", name: "Guillaume", role: "admin", api_tier: "write", permissions: ["*"] },
  [READER]: { id: "person:contributor", name: "A contributor", role: "participant", api_tier: "read", permissions: [] },
};
const SID = "0b8f6f2e-1d2c-4b3a-9c4d-5e6f708192a3";
const CONNECTOR = "miadi-capability://jgwill/Miadi/package/@miadi/connector";
const MAPPER = "miadi-capability://jgwill/Miadi/package/@miadi/relational-git-repository-mapper";
const HOOKS = "miadi-capability://jgwill/Miadi/package/@miadi/hooks-interpreter";
const REPOMAP = "miadi-capability://jgwill/Miadi/cli/miadi-repomap";
const NEW = "miadi-capability://jgwill/Miadi/package/@miadi/not-yet-in-the-registry";

const top = execFileSync("git", ["-C", dirname(fileURLToPath(import.meta.url)), "rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim();
const holds = (sha) => {
  try {
    execFileSync("git", ["-C", top, "cat-file", "-e", `${sha}^{commit}`], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};
const haveCommits = holds("eebdcd82") && holds("591b9f74");
const originIsMiadi = (() => {
  try {
    return /jgwill\/Miadi(\.git)?$/i.test(execFileSync("git", ["-C", top, "remote", "get-url", "origin"], { encoding: "utf8" }).trim());
  } catch {
    return false;
  }
})();
const canRead = haveCommits && originIsMiadi;

// ── 1. what a mission names ─────────────────────────────────────────────────

test("an address the registry holds is kept as the registry spells it, and one it does not hold is refused by name", () => {
  const ok = resolveCapabilities([
    { address: "miadi-capability:jgwill/miadi/package/@miadi/connector", relation: "revises" },
    { address: REPOMAP, relation: "uses" },
  ]);
  assert.deepEqual(ok.refused, []);
  assert.deepEqual(ok.declared.map((d) => [d.address, d.relation, d.in_registry]), [
    [CONNECTOR.replace("jgwill/Miadi", "jgwill/miadi"), "revises", true],
    [REPOMAP, "uses", true],
  ]);

  const bad = resolveCapabilities([
    { address: "miadi-capability://jgwill/Miadi/package/@miadi/nope", relation: "uses" },
    { address: "miadi-capability://jgwill/Miadi/package/@miadi/nope-either", relation: "revises" },
    { address: "not an address", relation: "uses" },
    { address: CONNECTOR, relation: "uses" },
    { address: CONNECTOR, relation: "revises" },
  ]);
  assert.deepEqual(bad.refused.map((r) => [r.address, r.code]), [
    ["miadi-capability://jgwill/Miadi/package/@miadi/nope", "not_in_registry"],
    ["miadi-capability://jgwill/Miadi/package/@miadi/nope-either", "not_in_registry"],
    ["not an address", "not_an_address"],
    [CONNECTOR, "named_twice"],
  ]);
  assert.match(bad.refused[0].message, /@miadi\/nope/, "the refusal names the address");

  // brings-into-being names a capability that has no row yet.
  const made = resolveCapabilities([{ address: NEW, relation: "brings-into-being" }]);
  assert.deepEqual(made.refused, []);
  assert.deepEqual(made.declared.map((d) => [d.address, d.in_registry]), [[NEW, false]]);
});

test("a registry that cannot be read refuses what it cannot check, and never stores it", () => {
  const throws = () => {
    throw new Error("the host's capabilities file is torn");
  };
  const r = resolveCapabilities([{ address: CONNECTOR, relation: "uses" }, { address: NEW, relation: "brings-into-being" }], throws);
  assert.deepEqual(r.refused.map((x) => [x.address, x.code]), [[CONNECTOR, "registry_unreadable"]]);
  assert.equal(r.declared.length, 1, "a brings-into-being address needs no row");
});

test("a revised package shows how many dependents a minor bump reaches, and a used one shows none", () => {
  const { declared } = resolveCapabilities([
    { address: MAPPER, relation: "revises" },
    { address: CONNECTOR, relation: "uses" },
    { address: REPOMAP, relation: "revises" },
  ]);
  const chips = chipsOf(declared);
  const expected = impactOf("@miadi/relational-git-repository-mapper", readPackages().packages, "minor", { repository: "repository:jgwill/Miadi" })?.consumers.length;
  assert.ok(typeof expected === "number" && expected >= 1, "the mapper has at least one consumer: the connector, once it depends on it");
  assert.equal(chips[0].dependents, expected);
  assert.equal(chips[1].dependents, undefined, "a package the mission only uses shows no count");
  assert.equal(chips[2].dependents, undefined, "a CLI is no package");
  assert.equal(chips[0].route, "/capabilities/jgwill/Miadi/package/%40miadi/relational-git-repository-mapper", "the route capabilityPageRoute gives");
  assert.equal(capabilitiesLine(declared), `revises ${MAPPER}, uses ${CONNECTOR}, revises ${REPOMAP}`);
});

// ── 2. what a completion's commits changed ──────────────────────────────────

const cloneOf = () => top;

test("the commits a completion names are read, and set against what the mission declared", { skip: !canRead && "this clone does not hold jgwill/Miadi@eebdcd82 and @591b9f74" }, () => {
  const { declared } = resolveCapabilities([
    { address: CONNECTOR, relation: "revises" },
    { address: HOOKS, relation: "uses" },
    { address: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "uses" },
    { address: "miadi-capability://jgwill/Miadi/package/@miadi/reference-ui", relation: "revises" },
    { address: NEW, relation: "brings-into-being" },
  ]);
  const mission = { id: "work_proposal:f7b8a699-d86b-449c-abc0-0bbad0e9e95a", kind: "work_proposal", refs: ["jgwill/Miadi#993", "miadi-chronicle://568"], body: { capabilities: declared } };
  const answer = readChangedCapabilities({
    outputs: [
      { ref: "https://github.com/jgwill/Miadi/commit/eebdcd82", git_sha: "eebdcd82" },
      { ref: "https://github.com/jgwill/Miadi/commit/591b9f74", git_sha: "591b9f74" },
      { ref: "https://github.com/jgwill/Miadi/commit/eebdcd82" },
      { ref: "https://github.com/jgwill/other/commit/abcdef1", git_sha: "abcdef1" },
      { ref: "https://github.com/jgwill/Miadi/blob/main/README.md", git_sha: "0123456789abcdef0123456789abcdef01234567" },
    ],
    sessionId: SID,
    mission,
    clones: cloneOf,
  });
  assert.equal(answer.commits.length, 3, "a commit named twice is read once, and a file's blob sha is no commit");
  const [changed, appOnly, elsewhere] = answer.commits;
  assert.equal(changed.state, "read");
  assert.deepEqual(changed.capabilities.map((c) => [c.address, c.version]).sort(), [
    [CONNECTOR, "0.1.32"],
    [HOOKS, "0.10.0"],
    [REPOMAP, "0.6.0"],
    [MAPPER, "0.6.0"],
  ].sort(), "each carries the version its manifest names at the commit");
  assert.equal(appOnly.state, "no capability row", "jgwill/Miadi@591b9f74 touched app/ alone");
  assert.equal(elsewhere.state, "unread");
  assert.match(elsewhere.reason, /another repository's|origin/);
  assert.ok(!/\/a\/src|\/home\//.test(JSON.stringify(answer)), "no host path reaches the record");
  assert.equal(answer.complete, false, "an unread commit leaves the comparison partial");

  assert.deepEqual(answer.declared_and_changed.map((x) => [x.address, x.relation]).sort(), [[CONNECTOR, "revises"], [HOOKS, "uses"]].sort());
  assert.deepEqual(answer.declared_not_changed.map((x) => [x.address, x.relation]).sort(), [
    ["miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", "uses"],
    ["miadi-capability://jgwill/Miadi/package/@miadi/reference-ui", "revises"],
    [NEW, "brings-into-being"],
  ].sort());
  assert.deepEqual(answer.changed_not_declared.map((x) => x.address).sort(), [MAPPER, REPOMAP].sort());

  // The episode the mission names, and what approving files in it.
  assert.equal(answer.episode, "miadi-chronicle://568");
  const byCapability = Object.fromEntries(answer.holdings.map((h) => [h.capability, h]));
  assert.equal(byCapability[CONNECTOR].relation, "revises");
  assert.equal(byCapability[CONNECTOR].version, "0.1.32");
  assert.ok(byCapability[CONNECTOR].evidence.some((e) => /^jgwill\/Miadi@eebdcd82[0-9a-f]*$/.test(e)), "the commit is the evidence");
  assert.ok(byCapability[CONNECTOR].evidence.includes(`session:${SID}`), "and the session");
  assert.equal(byCapability[HOOKS].relation, "revises", "declared as used, and a commit changed it: the commits say revises");
  assert.equal(byCapability[MAPPER].relation, "revises", "changed and not declared");
  assert.equal(byCapability["miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave"].relation, "uses", "declared as used and not changed stays used");
  assert.equal(byCapability[NEW].relation, "brings-into-being");
  assert.equal(byCapability["miadi-capability://jgwill/Miadi/package/@miadi/reference-ui"], undefined, "declared as revised and shown by no commit is not filed");
  assert.deepEqual(answer.not_filed.map((x) => x.address), ["miadi-capability://jgwill/Miadi/package/@miadi/reference-ui"]);
  for (const h of answer.holdings) for (const e of h.evidence) assert.match(e, /^[^\s]{1,200}$/, "evidence is one reference without spaces, as the episode door requires");

  const sentence = completionEffect({ body: { changed_capabilities: answer } }, "Approving records the ending.");
  assert.match(sentence, /files 6 capability holdings in miadi-chronicle:\/\/568/);
  assert.match(sentence, /revises @miadi\/connector 0\.1\.32/);
});

test("a completion whose mission names no episode, or two, files nothing and says why", { skip: !canRead && "needs the commits" }, () => {
  const outputs = [{ ref: "https://github.com/jgwill/Miadi/commit/eebdcd82", git_sha: "eebdcd82" }];
  const none = readChangedCapabilities({ outputs, sessionId: SID, mission: { id: "run_request:a", kind: "run_request", refs: ["jgwill/Miadi#993"], body: {} }, clones: cloneOf });
  assert.deepEqual(none.holdings, []);
  assert.match(none.episode_note, /names no episode/);
  assert.equal(none.changed_not_declared.length, 4, "with nothing declared, everything that changed is undeclared");
  const two = readChangedCapabilities({ outputs, sessionId: SID, mission: { id: "run_request:a", kind: "run_request", refs: ["miadi-chronicle://568", "miadi-chronicle://564"], body: {} }, clones: cloneOf });
  assert.deepEqual(two.holdings, []);
  assert.match(two.episode_note, /2 episodes/);
  assert.equal(completionEffect({ body: { changed_capabilities: two } }, "Base."), "Base.", "nothing is filed, so nothing is promised");
});

test("a commit whose clone is absent is stored unread with the reason, and an output that is no commit is not read at all", () => {
  const answer = readChangedCapabilities({ outputs: [{ ref: "https://github.com/jgwill/Miadi/commit/eebdcd82", git_sha: "eebdcd82" }], sessionId: SID, clones: () => undefined });
  assert.deepEqual(answer.commits.map((c) => [c.state, c.reason_code]), [["unread", "no-clone"]]);
  assert.match(answer.commits[0].reason, /no clone of jgwill\/Miadi/);
  assert.equal(readChangedCapabilities({ outputs: [{ ref: "miadi-chronicle://568/README.md" }, { ref: "https://example.org/x", git_sha: "abcdef1" }], sessionId: SID, clones: cloneOf }), undefined);
  assert.deepEqual(
    commitOutputsOf([{ ref: "jgwill/Miadi@591b9f74" }, { ref: "https://github.com/jgwill/Miadi/pull/1007", git_sha: "8be60ef3" }, { ref: "https://github.com/jgwill/Miadi/pull/1007" }]).map((c) => [c.repository, c.sha]),
    [["jgwill/Miadi", "591b9f74"], ["jgwill/Miadi", "8be60ef3"]],
    "owner/repo@sha, and a pull request carrying the sha of its commit",
  );
});

test("a holding the door refuses is reported and the others still land", async () => {
  const changed = {
    read_at: "2026-11-12T00:00:00Z",
    commits: [],
    complete: true,
    declared_and_changed: [],
    declared_not_changed: [],
    changed_not_declared: [],
    episode: "miadi-chronicle://568",
    not_filed: [],
    holdings: [
      { capability: CONNECTOR, relation: "revises", version: "0.1.32", evidence: ["jgwill/Miadi@eebdcd82", `session:${SID}`], basis: "changed" },
      { capability: HOOKS, relation: "uses", evidence: [`session:${SID}`], basis: "declared" },
    ],
  };
  const posted = [];
  const out = await landHoldings(changed, async (path, body) => {
    posted.push([path, body]);
    if (body.capability === CONNECTOR) throw Object.assign(new Error("Miadi answered 503"), { status: 503, body: { message: "the episode door is restarting" } });
  });
  assert.equal(out.episode, "miadi-chronicle://568");
  assert.deepEqual(posted.map(([p]) => p), ["/api/chronicle/episodes/568/capabilities", "/api/chronicle/episodes/568/capabilities"]);
  assert.deepEqual(out.failed.map((f) => [f.capability, f.status, f.message]), [[CONNECTOR, 503, "the episode door is restarting"]]);
  assert.deepEqual(out.landed.map((f) => f.capability), [HOOKS]);
});

// ── 3. a capability's missions ──────────────────────────────────────────────

test("a capability lists the missions that declared it and the completions whose commits changed it, with their approval state", () => {
  const request = (id, relation, approval_state) => ({ id, kind: "run_request", created_at: id.endsWith("1") ? "2026-11-10T00:00:00Z" : "2026-11-12T00:00:00Z", refs: [], body: { task: "Do it.", capabilities: [{ address: CONNECTOR, relation, kind: "package", name: "@miadi/connector", in_registry: true }] }, approval_state });
  const completion = {
    id: "session_completion_proposal:3",
    kind: "session_completion_proposal",
    created_at: "2026-11-12T01:00:00Z",
    refs: [],
    approval_state: "approved",
    body: { reason: "Done.", mission: "run_request:2", changed_capabilities: { commits: [{ ref: "r", commit: "jgwill/Miadi@eebdcd82", state: "read", capabilities: [{ address: CONNECTOR.replace("jgwill/Miadi", "JGWILL/miadi"), kind: "package", name: "@miadi/connector", files: ["x"] }] }], holdings: [], mission: "run_request:2" } },
  };
  const other = { id: "run_request:4", kind: "run_request", created_at: "2026-11-12T02:00:00Z", refs: [], body: { task: "Elsewhere.", capabilities: [{ address: HOOKS, relation: "uses", kind: "package", name: "@miadi/hooks-interpreter", in_registry: true }] }, approval_state: "awaiting_approval" };
  const missions = missionsOfCapability([request("run_request:1", "uses", "declined"), request("run_request:2", "revises", "approved"), completion, other], CONNECTOR);
  assert.deepEqual(missions.map((m) => [m.record, m.declared ?? "changed", m.approval_state]), [
    ["session_completion_proposal:3", "changed", "approved"],
    ["run_request:2", "revises", "approved"],
    ["run_request:1", "uses", "declined"],
  ]);
  assert.equal(missions[0].mission, "run_request:2");
});

// ── 4. the approval page ────────────────────────────────────────────────────

test("the approval page lists each capability as a row that links its page, with its relation", () => {
  const { declared } = resolveCapabilities([{ address: MAPPER, relation: "revises" }, { address: NEW, relation: "brings-into-being" }]);
  const html = capabilitiesSection({ kind: "run_request", body: { capabilities: declared } }, "https://miadi.example");
  assert.match(html, /href="https:\/\/miadi\.example\/capabilities\/jgwill\/Miadi\/package\/%40miadi\/relational-git-repository-mapper"/);
  assert.match(html, /revises · \d+ dependents?/);
  assert.match(html, /brings into being · no row yet/);
  assert.match(html, /aria-hidden="true"/, "each row's icons are decoration");
  assert.ok(CAPABILITY_CSS.includes("prefers-reduced-motion"));
  assert.equal(capabilitiesSection({ kind: "run_request", body: {} }, "https://miadi.example"), "", "a mission that names none shows no section");
});

// ── 5. the tools, the ledger and the approval, end to end ───────────────────

let server;
let base;
let stateDir;
let factory;
const posted = [];
let doorDown = 0;

async function fakeFetch(url, init = {}) {
  const u = new URL(String(url));
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  if (u.host === "miadi.test") {
    const m = /^\/api\/chronicle\/episodes\/([^/]+)\/capabilities$/.exec(u.pathname);
    if (m && init.method === "POST") {
      const body = JSON.parse(init.body);
      posted.push({ episode: m[1], auth: init.headers?.authorization, body });
      if (doorDown > 0) {
        doorDown--;
        return json(503, { error: "unavailable", message: "the episode door is restarting" });
      }
      return json(201, { ok: true, entry: { capability: body.capability, relation: body.relation, version: body.version } });
    }
    return json(404, { error: "not_found" });
  }
  return fetch(url, init);
}

before(async () => {
  stateDir = mkdtempSync(join(tmpdir(), "miadi-connector-caps-state-"));
  factory = mkdtempSync(join(tmpdir(), "miadi-connector-caps-factory-"));
  const config = { publicUrl: "http://127.0.0.1:0", host: "127.0.0.1", port: 0, miadiUrl: "http://miadi.test", miadiPublicUrl: "https://miadi.example", reviewUrl: "http://reviews.test", stateDir, decisionWaitMs: 1000 };
  const deps = {
    identify: async (token) => (PEOPLE[token] ? { ...PEOPLE[token], token } : null),
    draftReviewEnv: {},
    fetchImpl: fakeFetch,
    factoryDir: factory,
    tmuxSessions: () => [],
    tokenAttemptsPerWindow: 1000,
    providersProbe: { which: (cli) => (cli === "claude" ? "/usr/bin/claude" : null), versionOf: () => undefined, exists: (path) => path.endsWith(".claude"), home: "/home/test" },
    modelOf: () => "opus",
    steerSettleMs: 0,
    clones: cloneOf,
    log: () => {},
  };
  const probe = await new Promise((resolve) => {
    const s = createConnectorApp({ ...config }, deps).app.listen(0, "127.0.0.1", function () {
      resolve(this);
    });
  });
  const port = probe.address().port;
  await new Promise((r) => probe.close(r));
  config.publicUrl = `http://127.0.0.1:${port}`;
  config.port = port;
  server = await new Promise((resolve) => {
    const s = createConnectorApp(config, deps).app.listen(port, "127.0.0.1", () => resolve(s));
  });
  base = config.publicUrl;
});

after(() => new Promise((r) => server.close(r)));

let rpcId = 0;
async function call(token, name, args = {}) {
  const res = await fetch(`${base}/mcp`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${token}` },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name, arguments: args } }),
  });
  assert.equal(res.status, 200, `${name}: ${res.status}`);
  const result = (await res.json()).result;
  return { isError: Boolean(result.isError), data: JSON.parse(result.content[0].text) };
}

const decide = (url, fields) => fetch(url, { method: "POST", body: new URLSearchParams({ person_token: ADMIN, ...fields }) });

test("request_authorized_run, propose_work and revise_pending_request take capabilities, and refuse by name what the registry does not hold", async () => {
  const caps = [{ address: CONNECTOR, relation: "revises" }, { address: MAPPER, relation: "uses" }, { address: NEW, relation: "brings-into-being" }];
  const run = await call(ADMIN, "request_authorized_run", { task: "Name the capabilities.", circle: "engineering", refs: ["jgwill/Miadi#993", "miadi-chronicle://568"], capabilities: caps });
  assert.equal(run.isError, false, JSON.stringify(run.data));
  assert.ok(run.data.body, JSON.stringify(run.data).slice(0, 700));
  assert.deepEqual(run.data.body.capabilities.map((c) => [c.address, c.relation, c.in_registry]), [[CONNECTOR, "revises", true], [MAPPER, "uses", true], [NEW, "brings-into-being", false]]);

  const before = (await call(ADMIN, "list_records", { kind: "run_request" })).data.records.length;
  const refused = await call(ADMIN, "request_authorized_run", { task: "Name one that is not there.", circle: "engineering", capabilities: [{ address: "miadi-capability://jgwill/Miadi/package/@miadi/nope", relation: "revises" }, { address: HOOKS, relation: "uses" }] });
  assert.equal(refused.isError, true);
  assert.equal(refused.data.error, "unknown_capability");
  assert.match(refused.data.message, /@miadi\/nope/);
  assert.match(refused.data.message, /Nothing was stored/);
  assert.equal((await call(ADMIN, "list_records", { kind: "run_request" })).data.records.length, before, "nothing was stored");

  const many = Array.from({ length: 21 }, () => ({ address: CONNECTOR, relation: "uses" }));
  const tooMany = await fetch(`${base}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${ADMIN}` }, body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method: "tools/call", params: { name: "request_authorized_run", arguments: { task: "x", circle: "engineering", capabilities: many } } }) });
  assert.match(JSON.stringify(await tooMany.json()), /too_big|at most 20|Too big/i, "twenty at most");

  const proposal = await call(ADMIN, "propose_work", { title: "A proposal", desired_outcome: "Something exists.", circle: "engineering", capabilities: [{ address: HOOKS, relation: "uses" }] });
  assert.equal(proposal.isError, false, JSON.stringify(proposal.data));
  assert.equal(proposal.data.body.capabilities[0].address, HOOKS);

  // A revision names a new whole list, an unknown address is refused and the version stays, and an empty list names none.
  const revised = await call(ADMIN, "revise_pending_request", { request_id: run.data.id, expected_version: 1, reason: "It reaches the hooks interpreter too.", changes: { capabilities: [{ address: HOOKS, relation: "uses" }, { address: CONNECTOR, relation: "revises" }] } });
  assert.equal(revised.isError, false, JSON.stringify(revised.data));
  assert.equal(revised.data.version, 2);
  assert.deepEqual(revised.data.revised.changed, ["capabilities"]);
  const bad = await call(ADMIN, "revise_pending_request", { request_id: run.data.id, expected_version: 2, reason: "Wrong.", changes: { capabilities: [{ address: "miadi-capability://jgwill/Miadi/skill/nothing-here", relation: "uses" }] } });
  assert.equal(bad.data.error, "unknown_capability");
  assert.equal((await call(ADMIN, "get_request_history", { request_id: run.data.id })).data.version, 2, "a refused revision stores nothing");
  const cleared = await call(ADMIN, "revise_pending_request", { request_id: run.data.id, expected_version: 2, reason: "None after all.", changes: { capabilities: [] } });
  assert.equal(cleared.data.version, 3);
  const seen = (await call(ADMIN, "get_run_result", { record_id: run.data.id })).data;
  assert.equal(seen.record.body.capabilities, undefined);
});

test("a completion stores what its commits changed, the approval page shows it, approving files the holdings, and a refused door can be run again", { skip: !canRead && "needs the commits" }, async () => {
  const caps = [{ address: CONNECTOR, relation: "revises" }, { address: HOOKS, relation: "uses" }, { address: "miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", relation: "uses" }, { address: NEW, relation: "brings-into-being" }];
  const mission = await call(ADMIN, "request_authorized_run", { task: "Reach the registry.", circle: "engineering", refs: ["jgwill/Miadi#993", "miadi-chronicle://568"], capabilities: caps });
  assert.equal(mission.isError, false, JSON.stringify(mission.data));

  const ending = await call(ADMIN, "propose_session_completion", {
    session_id: SID,
    ending: "exit",
    reason: "Done.",
    mission: mission.data.id,
    result: { summary: "Two commits.", outputs: [{ ref: "https://github.com/jgwill/Miadi/commit/eebdcd82", git_sha: "eebdcd82" }, { ref: "https://github.com/jgwill/Miadi/commit/591b9f74", git_sha: "591b9f74" }] },
  });
  assert.equal(ending.isError, false, JSON.stringify(ending.data));
  const stored = ending.data.body.changed_capabilities;
  assert.deepEqual(stored.commits.map((c) => c.state), ["read", "no capability row"]);
  assert.equal(stored.complete, true);
  assert.deepEqual(stored.declared_and_changed.map((x) => x.address).sort(), [CONNECTOR, HOOKS].sort());
  assert.deepEqual(stored.declared_not_changed.map((x) => x.address).sort(), ["miadi-capability://jgwill/Miadi/package/@miadi/inquiry-weave", NEW].sort());
  assert.deepEqual(stored.changed_not_declared.map((x) => x.address).sort(), [MAPPER, REPOMAP].sort());

  // A completion with no commit among its outputs stores no reading.
  const plain = await call(ADMIN, "propose_session_completion", { session_id: "11111111-2222-4333-8444-555555555555", ending: "record_only", reason: "Note.", result: { summary: "Nothing to commit.", outputs: [{ ref: "miadi-chronicle://568/notes.md" }] } });
  assert.equal(plain.data.body.changed_capabilities, undefined);

  // The signed-in page shows the three lists and what approving does, before the click.
  const page = await (await decide(ending.data.approval_url, {})).text();
  assert.match(page, /What its commits changed/);
  assert.match(page, /Declared and changed \(2\)/);
  assert.match(page, /Declared and not changed \(2\)/);
  assert.match(page, /Changed and not declared \(2\)/);
  assert.match(page, /no capability row/);
  assert.match(page, /files 6 capability holdings in miadi-chronicle:\/\/568/);
  const missionPage = await (await decide(mission.data.approval_url, {})).text();
  assert.match(missionPage, /Capabilities it reaches \(4\)/);
  assert.match(missionPage, /href="https:\/\/miadi\.example\/capabilities\/jgwill\/Miadi\/package\/%40miadi\/connector"/);
  assert.match(missionPage, /revises · \d+ dependents?/);

  // Approving while the episode door is down records the ending, reports what was not filed and allows running it again.
  doorDown = 1;
  const approved = await decide(ending.data.approval_url, { decision: "approve", version: "1" });
  assert.equal(approved.status, 200);
  const first = (await call(ADMIN, "get_run_result", { record_id: ending.data.id })).data;
  assert.equal(first.record.approval_state, "approved");
  assert.equal(first.record.completion_receipt.outcome, "failed");
  assert.equal(first.record.completion_receipt.episode_capabilities.failed.length, 1);
  assert.equal(first.record.completion_receipt.episode_capabilities.landed.length, 5);
  assert.ok(posted.every((p) => p.episode === "568" && p.auth === `Bearer ${ADMIN}`), "each is filed through the episode door, as the approver");
  const landedBefore = posted.length;

  const rerun = await decide(ending.data.approval_url, { decision: "rerun" });
  assert.equal(rerun.status, 200);
  const done = (await call(ADMIN, "get_run_result", { record_id: ending.data.id })).data;
  assert.equal(done.record.completion_receipt.outcome, "decided");
  assert.equal(done.record.completion_receipt.episode_capabilities.failed.length, 0);
  assert.equal(posted.length, landedBefore + 6, "running it again files every holding once more; the episode keeps what it already holds");
  const connectorHolding = posted.filter((p) => p.body.capability === CONNECTOR).at(-1).body;
  assert.deepEqual([connectorHolding.relation, connectorHolding.version], ["revises", "0.1.32"]);
  assert.ok(connectorHolding.evidence.includes(`session:${SID}`) && connectorHolding.evidence.some((e) => e.startsWith("jgwill/Miadi@eebdcd82")));
  assert.equal(isRerunnable(current([done.record])[0]), false);
});

test("a person without the write tier reads no mission's capabilities through the approval page", async () => {
  const run = await call(ADMIN, "request_authorized_run", { task: "Private.", circle: "engineering", capabilities: [{ address: CONNECTOR, relation: "uses" }] });
  const res = await fetch(run.data.approval_url, { method: "POST", body: new URLSearchParams({ person_token: READER }) });
  assert.equal(res.status, 403);
  assert.ok(!(await res.text()).includes("@miadi/connector"));
});
