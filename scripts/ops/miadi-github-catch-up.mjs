#!/usr/bin/env node
// Finds the pull request events that GitHub sent while this host did not answer (jgwill/Miadi#1461,
// rispecs/events/04-a-seat-hears-its-ceremony.spec.md, S10).
//
// GitHub sends each event to the site once. When the site or its tunnel is down, GitHub writes the delivery down as
// failed and does not send it again. Its list of deliveries is open to an administrator of the repository only, so this
// program reads what anybody may read: the pull requests that changed since it last looked, and the acts that GitHub
// keeps for each. An act that the event ledger does not hold is recorded as the same fact the site would have recorded,
// with the time it happened and the account that acted, and handed to the seats that asked for it.
//
// It looks only at the repositories that a seat subscribed to, and only from the time of the subscription. It also
// hands on a pull request fact that was recorded and never reached a seat.
//
// What it cannot find again: a change of a pull request's text. GitHub keeps no public trace of it.
//
//   MIADI_EVENTS_DIR        the ledger's folder, and this program's state (default /srv/miadi/events)
//   MIADI_SEAT_EVENTS_DIR   the seats' folder (default .companion-events beside MIADI_CHRONICLE_ROOT)
//
//   miadi-github-catch-up.mjs
//
// It reads GitHub with `gh`, in the account that runs it. Exit 0 when everything was read, 1 when something was not: the
// next run looks at the same time again. Run every ten minutes by scripts/ops/etc/miadi-github-catch-up.user.timer.

import { execFile } from "node:child_process";
import { mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const require = createRequire(import.meta.url);
const { PULL_REQUEST_EVENTS, normalizeGitHubPullRequest } = require("@miadi/hooks-core");
const { JsonlLedger, readSeats, receiveEnvelope, seatPublisher } = require("@miadi/hooks-gateway");

const MINUTE = 60_000;
/** An act this recent may still be on its way through the site's door. */
const LEAVE_TO_THE_DOOR_MS = 3 * MINUTE;
/** Each look begins this long before the last one ended: two clocks, and the acts left to the door. */
const LOOK_BACK_MS = 15 * MINUTE;
/** The door's fact and GitHub's list may give one act two times that are this far apart. */
const SAME_ACT_MS = 5_000;
/** A fact that no seat's folder could take is tried again for this long. */
const HAND_ON_FOR_MS = 7 * 24 * 60 * MINUTE;
const PAGE = 100;
const MAX_PAGES = 10;

const REPOSITORY = /^([A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100})(?:#\d+)?$/;
const ACTIONS = { closed: "closed", reopened: "reopened", ready_for_review: "ready_for_review", convert_to_draft: "converted_to_draft" };
const time = (value) => Date.parse(value ?? "");

export function settingsOf(env = process.env) {
  let chronicle = env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle";
  try { chronicle = realpathSync(chronicle); } catch { /* a host with no chronicle has no seats' folder either */ }
  return {
    events: env.MIADI_EVENTS_DIR || "/srv/miadi/events",
    seats: env.MIADI_SEAT_EVENTS_DIR || join(dirname(chronicle), ".companion-events"),
  };
}

/** Each repository whose pull requests a seat hears, with the time of the first subscription. */
export function repositoriesOf(seats) {
  const since = new Map();
  for (const seat of seats) {
    for (const line of seat.hears) {
      if (line.ended_at || !line.events.some((event) => PULL_REQUEST_EVENTS.includes(event))) continue;
      for (const about of line.about) {
        const repository = REPOSITORY.exec(about)?.[1].toLowerCase();
        if (repository) since.set(repository, Math.min(since.get(repository) ?? Infinity, time(line.since)));
      }
    }
  }
  return since;
}

/** What GitHub's timeline says was done to a pull request, new commits apart. Oldest first. */
export function actsOf(pull, timeline) {
  const kinds = timeline.filter((one) => one.event === "ready_for_review" || one.event === "convert_to_draft");
  const acts = [{
    action: "opened", at: pull.created_at, by: pull.user?.login, head: null, merged: false,
    // As it was when it opened: the first change says what it was before.
    draft: kinds.length ? kinds[0].event === "ready_for_review" : pull.draft === true,
  }];
  let draft = acts[0].draft;
  let head = null;
  for (const one of timeline) {
    if (one.event === "committed" && one.sha) head = one.sha;
    if (one.event === "head_ref_force_pushed" && one.commit_id) head = one.commit_id;
    if (one.event === "ready_for_review") draft = false;
    if (one.event === "convert_to_draft") draft = true;
    if (acts[0].head === null && head && time(one.created_at ?? one.submitted_at) > time(pull.created_at)) acts[0].head = head;
    if (!Object.hasOwn(ACTIONS, one.event)) continue;
    const merged = one.event === "closed" && timeline.some((other) => other.event === "merged" && Math.abs(time(other.created_at) - time(one.created_at)) <= SAME_ACT_MS);
    acts.push({ action: ACTIONS[one.event], at: one.created_at, by: one.actor?.login, head, draft, merged });
  }
  return acts.map((act) => ({ ...act, head: act.head ?? pull.head.sha }));
}

export async function catchUp(settings, { read, now = Date.now, log = (line) => console.log(line) }) {
  const started = now();
  const stateFile = join(settings.events, "producers", "github.repositories", "catch-up.json");
  let state = { looked_until: {} };
  try {
    const kept = JSON.parse(readFileSync(stateFile, "utf8"));
    if (kept?.looked_until && typeof kept.looked_until === "object") state = { looked_until: kept.looked_until };
  } catch { /* a first look, or a lost state: from the subscription on. What was told is in the ledger. */ }

  const { seats, problems } = readSeats(settings.seats);
  for (const problem of problems) log(`seats: ${problem}`);
  const repositories = repositoriesOf(seats);
  const ledger = new JsonlLedger(join(settings.events, "ledger"));
  const at = () => new Date(now()).toISOString();
  const receive = (envelope) => receiveEnvelope(envelope, { ledger, now: at, publishers: [seatPublisher(settings.seats, { now, onProblem: (problem) => log(problem) })] });

  let failed = 0;
  const found = [];
  const heard = [];
  for (const entry of await ledger.list()) {
    const pull = entry.envelope.payload?.pull_request;
    if (!PULL_REQUEST_EVENTS.includes(entry.envelope.canonical_event) || !pull) continue;
    heard.push({ repository: pull.repository.toLowerCase(), number: pull.number, action: pull.action, head: pull.head, at: time(entry.envelope.payload.heard.happened_at) });
    const age = started - time(entry.first_received_at);
    if (entry.dispatched !== false || age < LEAVE_TO_THE_DOOR_MS || age > HAND_ON_FOR_MS) continue;
    try {
      await receive(entry.envelope);
      log(`handed on: ${entry.envelope.payload.heard.subject}, ${entry.envelope.payload.heard.what}, recorded ${entry.first_received_at}`);
    } catch (error) {
      failed += 1;
      log(`not handed on: ${entry.envelope.payload.heard.subject}: ${error.message}`);
    }
  }

  const pages = async (path, enough = () => false) => {
    const all = [];
    for (let page = 1; page <= MAX_PAGES; page += 1) {
      const some = await read(`${path}${path.includes("?") ? "&" : "?"}per_page=${PAGE}&page=${page}`);
      if (!Array.isArray(some)) throw new Error("GitHub's answer is not a list");
      all.push(...some);
      if (some.length < PAGE || enough(some)) return all;
    }
    throw new Error(`more than ${MAX_PAGES * PAGE} entries in ${path}`);
  };

  for (const [repository, since] of repositories) {
    const until = time(state.looked_until[repository]);
    const from = Number.isNaN(until) ? since : Math.max(since, until - LOOK_BACK_MS);
    try {
      const pulls = await pages(`repos/${repository}/pulls?state=all&sort=updated&direction=desc`, (some) => time(some.at(-1).updated_at) < from);
      for (const pull of pulls.filter((one) => time(one.updated_at) >= from)) {
        const known = heard.filter((one) => one.repository === repository && one.number === pull.number);
        const acts = actsOf(pull, await pages(`repos/${repository}/issues/${pull.number}/timeline`));
        const missing = acts.filter((act) => !known.some((one) => one.action === act.action && Math.abs(one.at - time(act.at)) <= SAME_ACT_MS));
        // The commit at its head was in no fact, and no act above brings it: somebody pushed. GitHub keeps who and when
        // with the branch, which may be in another repository.
        if (time(pull.created_at) < started - LEAVE_TO_THE_DOOR_MS && !known.some((one) => one.head === pull.head.sha) && pull.head.repo && pull.head.ref) {
          const pushes = await read(`repos/${pull.head.repo.full_name}/activity?ref=${encodeURIComponent(`refs/heads/${pull.head.ref}`)}&per_page=${PAGE}`);
          const push = pushes.find((one) => one.after === pull.head.sha && ["push", "force_push"].includes(one.activity_type));
          if (push && time(push.timestamp) > time(pull.created_at) + SAME_ACT_MS) {
            missing.push({ action: "synchronize", at: push.timestamp, by: push.actor?.login, head: pull.head.sha, draft: pull.draft === true, merged: false });
          }
        }
        for (const act of missing.sort((a, b) => time(a.at) - time(b.at))) {
          if (!(time(act.at) >= since) || time(act.at) > started - LEAVE_TO_THE_DOOR_MS) continue;
          const fact = normalizeGitHubPullRequest(
            {
              action: act.action,
              repository: { full_name: pull.base.repo.full_name, private: pull.base.repo.private },
              pull_request: { number: pull.number, title: pull.title, updated_at: act.at, draft: act.draft, merged: act.merged, head: { sha: act.head, ref: pull.head.ref } },
              sender: { login: act.by },
            },
            { event: "pull_request", received_at: at(), captured_by: "miadi-github-catch-up" },
          );
          if (!fact.envelope) throw new Error(`#${pull.number}, ${act.action}: ${fact.error ?? fact.ignored}`);
          const received = await receive(fact.envelope);
          if (received.problems) throw new Error(received.problems.join("; "));
          if (received.receipt.status !== "accepted") continue;
          const { heard: told } = fact.envelope.payload;
          found.push(told);
          log(`found: ${told.subject}, ${told.what}, ${told.happened_at}, by ${told.by.account}`);
        }
      }
      state.looked_until[repository] = new Date(started).toISOString();
    } catch (error) {
      failed += 1;
      log(`${repository}: not read to the end, looked at again next time: ${error.message}`);
    }
  }

  for (const repository of Object.keys(state.looked_until)) if (!repositories.has(repository)) delete state.looked_until[repository];
  mkdirSync(dirname(stateFile), { recursive: true, mode: 0o750 });
  writeFileSync(`${stateFile}.part`, `${JSON.stringify(state, null, 2)}\n`, { mode: 0o640 });
  renameSync(`${stateFile}.part`, stateFile);
  return { found, failed, repositories: repositories.size };
}

async function main() {
  const gh = promisify(execFile);
  const read = async (path) => {
    try {
      return JSON.parse((await gh("gh", ["api", path], { timeout: 45_000, maxBuffer: 64 * 1024 * 1024 })).stdout);
    } catch (error) {
      throw new Error(`gh api ${path}: ${String(error.stderr || error.message).trim().split("\n")[0].slice(0, 200)}`);
    }
  };
  const { found, failed, repositories } = await catchUp(settingsOf(), { read });
  console.log(`${repositories} repositories, ${found.length} events found that this host had not heard${failed ? `, ${failed} not read or not handed on` : ""}`);
  process.exitCode = failed ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
