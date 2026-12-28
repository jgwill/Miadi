// node --test scripts/ops/miadi-github-catch-up.test.mjs
// GitHub is a table of answers here, in the shape its API gave on 2026-12-27. Each test has its own folders.

import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { actsOf, catchUp } from "./miadi-github-catch-up.mjs";

const require = createRequire(import.meta.url);
const { PULL_REQUEST_EVENTS, normalizeGitHubPullRequest } = require("@miadi/hooks-core");
const { JsonlLedger, receiveEnvelope } = require("@miadi/hooks-gateway");

const A = "a".repeat(40);
const B = "b".repeat(40);
const NOW = Date.parse("2026-12-28T06:00:00Z");
const REPO = { full_name: "maple/house", private: false };

function pullOf(more = {}) {
  return {
    number: 7, title: "A new song", draft: false, user: { login: "ben" }, created_at: "2026-12-28T02:00:00Z", updated_at: "2026-12-28T04:00:00Z",
    base: { repo: REPO }, head: { sha: A, ref: "song", repo: { full_name: "ben/house" } }, ...more,
  };
}

function world({ since = "2026-12-27T12:00:00Z", about = ["maple/house"], accounts = ["github:ben"] } = {}) {
  const root = mkdtempSync(join(tmpdir(), "catch-up-"));
  const settings = { events: join(root, "events"), seats: join(root, "seats") };
  mkdirSync(join(settings.seats, "subscriptions"), { recursive: true });
  mkdirSync(join(settings.seats, "inbox", "orpheus"), { recursive: true });
  const subscribe = (hears) => writeFileSync(join(settings.seats, "subscriptions", "orpheus.json"), JSON.stringify({ schema: "miadi.seat-subscriptions.v1", seat: "orpheus", renewed_at: "2026-12-27T12:00:00Z", hears }));
  subscribe(about.length ? [{ id: "h1", ceremony: "c", events: PULL_REQUEST_EVENTS, about, accounts, since }] : []);
  const github = { pulls: [], timelines: {}, activity: {}, asked: [], down: null };
  const read = async (path) => {
    github.asked.push(path);
    if (github.down?.(path)) throw new Error("no network");
    if (path.includes("/activity?")) return github.activity[/repos\/(.+)\/activity/.exec(path)[1]] ?? [];
    const timeline = /issues\/(\d+)\/timeline/.exec(path);
    return timeline ? github.timelines[timeline[1]] ?? [] : github.pulls;
  };
  const lines = [];
  return {
    root, settings, github, lines, subscribe,
    look: (now = NOW) => catchUp(settings, { read, now: () => now, log: (line) => lines.push(line) }),
    waiting: () => readdirSync(join(settings.seats, "inbox", "orpheus")).filter((name) => name.endsWith(".json"))
      .map((name) => JSON.parse(readFileSync(join(settings.seats, "inbox", "orpheus", name), "utf8")).payload.heard)
      .sort((a, b) => a.happened_at.localeCompare(b.happened_at)),
    /** What the site's door records. */
    door: async (action, at, { head = A, login = "ben", publishers = [] } = {}) => {
      const { envelope } = normalizeGitHubPullRequest({ action, repository: REPO, pull_request: { number: 7, title: "A new song", updated_at: at, draft: false, merged: action === "closed", head: { sha: head, ref: "song" } }, sender: { login } }, { event: "pull_request", received_at: at });
      await receiveEnvelope(envelope, { ledger: new JsonlLedger(join(settings.events, "ledger")), publishers, now: () => at });
    },
    end: () => rmSync(root, { recursive: true, force: true }),
  };
}

test("a pull request opened and merged while the host was off is told once, as it happened", async () => {
  const w = world({ accounts: ["github:ben", "github:mia"] });
  try {
    w.github.pulls = [pullOf()];
    w.github.timelines[7] = [
      { event: "committed", sha: A },
      { event: "merged", actor: { login: "mia" }, created_at: "2026-12-28T04:00:00Z" },
      { event: "closed", actor: { login: "mia" }, created_at: "2026-12-28T04:00:00Z" },
    ];
    assert.equal((await w.look()).found.length, 2);
    const told = w.waiting();
    assert.deepEqual(told.map((one) => [one.what, one.happened_at, one.by.account]), [
      ["opened", "2026-12-28T02:00:00.000Z", "github:ben"],
      ["merged", "2026-12-28T04:00:00.000Z", "github:mia"],
    ]);
    assert.equal(told[0].address, "https://github.com/maple/house/pull/7");
    assert.equal(told[0].outside.title, "A new song");
    assert.equal((await w.look(NOW + 600_000)).found.length, 0);
    // The site hears the same act later, when a person asks GitHub to send it again: the same fact.
    await w.door("opened", "2026-12-28T02:00:00Z");
    assert.equal(w.waiting().length, 2);
  } finally { w.end(); }
});

test("what the site heard is not told again, and the act that it missed is", async () => {
  const w = world();
  try {
    await w.door("opened", "2026-12-28T02:00:01Z");
    w.github.pulls = [pullOf()];
    w.github.timelines[7] = [{ event: "committed", sha: A }, { event: "closed", actor: { login: "ben" }, created_at: "2026-12-28T03:00:00Z" }, { event: "reopened", actor: { login: "ben" }, created_at: "2026-12-28T03:10:00Z" }];
    assert.deepEqual((await w.look()).found.map((one) => one.what), ["closed without merging", "opened again"]);
  } finally { w.end(); }
});

test("new commits are told by the account that pushed them", async () => {
  const w = world({ accounts: ["github:cedar"] });
  try {
    await w.door("opened", "2026-12-28T02:00:00Z");
    w.github.pulls = [pullOf({ head: { sha: B, ref: "song", repo: { full_name: "ben/house" } } })];
    w.github.timelines[7] = [{ event: "committed", sha: A }, { event: "committed", sha: B }];
    w.github.activity["ben/house"] = [{ after: B, activity_type: "push", timestamp: "2026-12-28T03:30:00Z", actor: { login: "cedar" } }];
    await w.look();
    assert.deepEqual(w.waiting().map((one) => [one.what, one.happened_at, one.by.account]), [["changed: new commits", "2026-12-28T03:30:00.000Z", "github:cedar"]]);
    assert.equal((await w.look(NOW + 600_000)).found.length, 0);
  } finally { w.end(); }
});

test("an act of the last three minutes is left to the site's door, then looked at again", async () => {
  const w = world();
  try {
    w.github.pulls = [pullOf({ created_at: "2026-12-28T05:58:30Z", updated_at: "2026-12-28T05:58:30Z" })];
    assert.equal((await w.look()).found.length, 0);
    assert.equal((await w.look(NOW + 600_000)).found.length, 1);
  } finally { w.end(); }
});

test("GitHub does not answer: nothing is said to be read, and the next look finds it", async () => {
  const w = world();
  try {
    await w.look(NOW - 3_600_000 * 5);
    w.github.pulls = [pullOf()];
    w.github.down = () => true;
    assert.equal((await w.look(NOW - 3_600_000)).failed, 1);
    // The list is read, and the acts of the pull request are not.
    w.github.down = (path) => path.includes("timeline");
    assert.equal((await w.look(NOW - 1_800_000)).failed, 1);
    assert.equal(w.waiting().length, 0);
    w.github.down = null;
    assert.equal((await w.look()).found.length, 1);
  } finally { w.end(); }
});

test("what happened before the subscription is not told, and with no subscription GitHub is not asked", async () => {
  const w = world({ since: "2026-12-28T03:00:00Z" });
  try {
    w.github.pulls = [pullOf()];
    w.github.timelines[7] = [{ event: "committed", sha: A }, { event: "closed", actor: { login: "ben" }, created_at: "2026-12-28T04:00:00Z" }];
    assert.deepEqual((await w.look()).found.map((one) => one.what), ["closed without merging"]);
    w.subscribe([]);
    w.github.asked.length = 0;
    assert.equal((await w.look(NOW + 600_000)).repositories, 0);
    assert.deepEqual(w.github.asked, []);
  } finally { w.end(); }
});

test("a fact that was recorded and reached no seat is handed on, once", async () => {
  const w = world();
  try {
    await assert.rejects(w.door("opened", "2026-12-28T02:00:00Z", { publishers: [() => { throw new Error("the disk is full"); }] }));
    assert.equal(w.waiting().length, 0);
    await w.look();
    assert.deepEqual(w.waiting().map((one) => one.what), ["opened"]);
    const lines = readFileSync(join(w.settings.events, "ledger", "ledger.jsonl"), "utf8").trim().split("\n").length;
    await w.look(NOW + 600_000);
    assert.equal(readFileSync(join(w.settings.events, "ledger", "ledger.jsonl"), "utf8").trim().split("\n").length, lines);
    assert.ok(existsSync(join(w.settings.events, "producers", "github.repositories", "catch-up.json")));
  } finally { w.end(); }
});

test("a draft is said to be a draft when it opened, whatever it is now", () => {
  const acts = actsOf(pullOf({ merged_at: "2026-12-28T04:00:00Z" }), [
    { event: "committed", sha: A },
    { event: "ready_for_review", actor: { login: "mia" }, created_at: "2026-12-28T03:00:00Z" },
    { event: "committed", sha: B },
    { event: "merged", actor: { login: "mia" }, created_at: "2026-12-28T04:00:00Z" },
    { event: "closed", actor: { login: "mia" }, created_at: "2026-12-28T04:00:00Z" },
  ]);
  assert.deepEqual(acts.map((act) => [act.action, act.draft, act.merged, act.head[0]]), [["opened", true, false, "a"], ["ready_for_review", false, false, "a"], ["closed", false, true, "b"]]);
});
