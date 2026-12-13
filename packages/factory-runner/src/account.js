// A session in another local account on this host (jgwill/Miadi#1282).
//
// The runner runs as the factory's account and cannot open another account's tmux server. The host
// gives the factory one door to it: /usr/local/sbin/miadi-local-account, run with `sudo -n`, whose
// tide-read and tide-act verbs act as that account (jgwill/Miadi#1165, H8). A block naming
// account="<user>" goes through that door: the session and its pane from `tide-read terminals`, the
// agent's state and the prompts it received from `tide-read transcript`, the line typed with
// `tide-act type` and submitted with `tide-act key Enter`. Nothing in that account's home is read
// here, and who may reach the account was decided before the brief was written (at approval).

import { execFileSync } from "node:child_process";
import { userInfo } from "node:os";

import { sleep } from "./tmux.js";

export const LOCAL_ACCOUNT_DOOR = "/usr/local/sbin/miadi-local-account";
export const ACCOUNT_NAME = /^[a-z_][a-z0-9_-]{0,31}$/;

/** The account the runner runs as. */
export const runnerAccount = () => userInfo().username;

/** The account a block names when it is not the runner's own, else null. */
export const otherAccountOf = (attrs, own = runnerAccount()) => (attrs.account && attrs.account !== own ? attrs.account : null);

/** The door to one account, as an object a test can replace. */
export function accountDoor(user, { door = process.env.MIADI_LOCAL_ACCOUNT_DOOR || LOCAL_ACCOUNT_DOOR, exec = execFileSync } = {}) {
  if (!ACCOUNT_NAME.test(user)) throw new Error(`not an account name: ${user}`);
  const run = (args, input) =>
    exec("sudo", ["-n", door, ...args], { encoding: "utf8", timeout: 30_000, ...(input === undefined ? { stdio: ["ignore", "pipe", "pipe"] } : { input }) });
  const terminals = () => {
    const rows = JSON.parse(run(["tide-read", user, "terminals"]));
    return Array.isArray(rows) ? rows : [];
  };
  return {
    account: user,
    /** The panes of one session, the one running an agent first. */
    panes(name) {
      const rows = terminals().filter((r) => r.session_name === name && typeof r.pane_id === "string");
      return [...rows.filter((r) => r.command === "claude"), ...rows.filter((r) => r.command !== "claude")].map((r) => r.pane_id);
    },
    /** The agent in a pane and the last prompts it received. */
    transcript(pane, limit = 20) {
      const t = JSON.parse(run(["tide-read", user, "transcript", pane, String(limit)]));
      return { agent: t.agent ?? null, entries: Array.isArray(t.entries) ? t.entries : [] };
    },
    type(pane, text) {
      run(["tide-act", user, "type", pane], text);
    },
    enter(pane) {
      run(["tide-act", user, "key", pane, "Enter"]);
    },
  };
}

const squeeze = (s) => String(s ?? "").replace(/\s+/g, "");

/** The line arrived as the person's prompt (or queued behind one) since `since`. */
export function landedAsPrompt(entries, text, since) {
  const needle = squeeze(text);
  return entries.some((e) => e.role === "human" && (e.kind === "prompt" || e.kind === "queued") && (!e.at || Date.parse(e.at) >= since) && squeeze(e.text).includes(needle));
}

/**
 * Deliver the brief line to a session of another account: once its agent is idle, typed, then
 * Enter until the agent turns busy or the transcript holds the line as a prompt. The same proof
 * deliverToExisting asks on the runner's own account, read through the door.
 */
export async function deliverToAccount({ name, briefPath, line, door, readyTimeoutMs = 30_000, stepMs = 2000, tries = 5, waitMs = 3000 }) {
  const account = door.account;
  let pane;
  try {
    pane = door.panes(name)[0];
  } catch (error) {
    return { sent: false, account, why: `the door to account ${account} did not answer: ${error instanceof Error ? error.message.split("\n")[0] : error}` };
  }
  if (!pane) return { sent: false, account, why: `no tmux session ${name} in account ${account}` };
  let agent = null;
  for (const end = Date.now() + readyTimeoutMs; ; ) {
    const a = door.transcript(pane, 1).agent;
    if (a && (a.status === "idle" || a.status === "shell")) {
      agent = a;
      break;
    }
    if (Date.now() >= end) break;
    await sleep(stepMs);
  }
  if (!agent) return { sent: false, account, pane, why: `no idle Claude Code agent in ${name} of account ${account} (busy, absent, or another provider)` };
  const text = line(briefPath);
  const since = Date.now() - 1000;
  door.type(pane, text);
  for (let i = 0; i < tries; i++) {
    await sleep(i === 0 ? Math.min(1000, waitMs) : waitMs);
    door.enter(pane);
    for (const end = Date.now() + waitMs; Date.now() < end; ) {
      await sleep(Math.min(500, waitMs));
      const now = door.transcript(pane, 20);
      if (now.agent?.status === "busy" || landedAsPrompt(now.entries, text, since)) {
        return { sent: true, account, pane, session_id: now.agent?.session_id ?? agent.session_id, enters: i + 1 };
      }
    }
  }
  return { sent: false, account, pane, session_id: agent.session_id, why: `the line was typed into ${pane} of account ${account} but ${tries} Enters did not submit it` };
}
