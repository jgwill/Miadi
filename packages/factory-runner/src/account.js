// A session in another local account on this host (jgwill/Miadi#1282).
//
// The runner runs as the factory's account and cannot open another account's tmux server. The host
// gives the factory one door to it: /usr/local/sbin/miadi-local-account, run with `sudo -n`, whose
// tide-read and tide-act verbs act as that account (jgwill/Miadi#1165, H8). A block naming
// account="<user>" goes through that door: the session and its pane from `tide-read terminals`, the
// agent's state and the prompts it received from `tide-read transcript`, the line typed with
// `tide-act type` and submitted with `tide-act key Enter`. Nothing in that account's home is read
// here, and who may reach the account was decided before the brief was written (at approval).
//
// to="new:<name>" with account="<user>" opens the session there (jgwill/Miadi#1301): `tide-act
// session-new` gives a shell in that account's home, then the folder, the launcher and the brief
// line are typed as they would be on the runner's own account.

import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdtempSync, realpathSync, statSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { basename, dirname, join } from "node:path";

import { modelFlag, remoteControlFlag } from "./launchers.js";
import { SHELL_PROMPT, sleep, waitShellPrompt } from "./tmux.js";

export const LOCAL_ACCOUNT_DOOR = "/usr/local/sbin/miadi-local-account";
export const ACCOUNT_NAME = /^[a-z_][a-z0-9_-]{0,31}$/;
/** A session name the door opens: narrower than the runner's own (no dot, no leading _ or -). */
export const ACCOUNT_SESSION_NAME = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;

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
    /** What a pane runs and where, or null: { command, cwd }. */
    pane(id) {
      return terminals().find((r) => r.pane_id === id) ?? null;
    },
    /** A detached session with a shell in the account's home. The door refuses a name that exists. */
    newSession(name) {
      run(["tide-act", user, "session-new", name]);
    },
    /** The last lines on a pane's screen. */
    screen(pane, lines = 60) {
      const peek = JSON.parse(run(["tide-read", user, "peek", pane, String(lines)]));
      return typeof peek.content === "string" ? peek.content : "";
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

const reason = (error) => {
  const said = String(error?.stderr ?? "").trim().split("\n")[0];
  return said || (error instanceof Error ? error.message.split("\n")[0] : String(error));
};

/** The Claude Code agent in this pane once it waits for a prompt, or null when the time is up. */
async function waitAccountAgent(door, pane, timeoutMs, stepMs) {
  for (const end = Date.now() + timeoutMs; ; ) {
    const agent = door.transcript(pane, 1).agent;
    if (agent && (agent.status === "idle" || agent.status === "shell")) return agent;
    if (Date.now() >= end) return null;
    await sleep(stepMs);
  }
}

/** Type the line once, then Enter until the agent turns busy or its transcript holds the line as a prompt. */
async function submitThroughDoor(door, pane, agent, text, { tries, waitMs }) {
  const { account } = door;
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
    return { sent: false, account, why: `the door to account ${account} did not answer: ${reason(error)}` };
  }
  if (!pane) return { sent: false, account, why: `no tmux session ${name} in account ${account}` };
  const agent = await waitAccountAgent(door, pane, readyTimeoutMs, stepMs);
  if (!agent) return { sent: false, account, pane, why: `no idle Claude Code agent in ${name} of account ${account} (busy, absent, or another provider)` };
  return submitThroughDoor(door, pane, agent, line(briefPath), { tries, waitMs });
}

/** `cd` into a folder, as one shell word. `~/` stays that account's own home. */
export function cdCommand(cwd) {
  const quoted = (s) => `'${s.replace(/'/g, "'\\''")}'`;
  return cwd.startsWith("~/") ? `cd -- ~/${quoted(cwd.slice(2))}` : `cd -- ${quoted(cwd)}`;
}

function inFolder(at, cwd) {
  if (typeof at !== "string") return false;
  if (cwd.startsWith("~/")) return at.endsWith(cwd.slice(1).replace(/\/+$/, ""));
  let real = cwd;
  // A folder the runner cannot see is compared as it was written.
  try {
    real = realpathSync(cwd);
  } catch {}
  return at === real || at === cwd.replace(/(.)\/+$/, "$1");
}

/** The Remote Control address Claude Code shows on its screen once connected, or null. */
export function remoteControlUrl(screen) {
  return /https:\/\/claude\.ai\/code\/session_[A-Za-z0-9]+/.exec(screen)?.[0] ?? null;
}

/**
 * A new session in another local account, its launcher, then the brief line (jgwill/Miadi#1301).
 * The shell opens in that account's home, so the folder is entered first and seen before anything
 * starts. Remote Control is read from the screen, the one place the door shows it: an address not
 * seen there is recorded as unverified and the brief still goes in, since the agent is ready.
 */
export async function openInAccount({ name, cwd, launcher, attrs = {}, briefPath, line, cfg, door, stepMs = 1000, tries = 5, waitMs = 3000, remoteControlTimeoutMs = 60_000 }) {
  const { account } = door;
  if (!ACCOUNT_SESSION_NAME.test(name)) return { sent: false, account, why: `account ${account} opens a session named with A-Z a-z 0-9 _ - only, starting with a letter or a digit; ${name} is not` };
  let pane;
  try {
    if (door.panes(name).length) return { sent: false, account, why: `tmux session ${name} already exists in account ${account}` };
    door.newSession(name);
    pane = door.panes(name)[0];
  } catch (error) {
    return { sent: false, account, why: `the door to account ${account} did not open ${name}: ${reason(error)}` };
  }
  if (!pane) return { sent: false, account, created: true, why: `account ${account} opened ${name} but lists no pane for it; nothing was typed` };
  const base = { account, pane, created: true };
  const t = { capture: (p) => door.screen(p) };
  if (!(await waitShellPrompt(pane, { t, stepMs }))) return { sent: false, ...base, why: "the new shell never showed its prompt; nothing was typed" };
  door.type(pane, cdCommand(cwd));
  door.enter(pane);
  await waitShellPrompt(pane, { t, stepMs });
  if (!inFolder(door.pane(pane)?.cwd, cwd)) return { sent: false, ...base, why: `account ${account} cannot open the folder ${cwd}; no agent was started` };

  const flag = launcher.agent === "claude" ? remoteControlFlag(name, launcher, cfg, attrs) : null;
  const command = [launcher.command, modelFlag(launcher, attrs), flag].filter(Boolean).join(" ");
  const shell = door.pane(pane)?.command;
  door.type(pane, command);
  door.enter(pane);
  const started = { ...base, provider: launcher.provider, launcher: command };

  if (launcher.agent !== "claude") {
    // No record of this agent is read across accounts: it took the pane over from the shell, or it did not start.
    await sleep(launcher.settleSec * 1000);
    if (door.pane(pane)?.command === shell || SHELL_PROMPT.test(door.screen(pane).trimEnd().split("\n").at(-1) ?? "")) {
      return { sent: false, ...started, why: `${launcher.command} did not start in account ${account}; the brief was not typed` };
    }
    door.type(pane, line(briefPath));
    await sleep(Math.min(1000, waitMs));
    door.enter(pane);
    return { sent: true, ...started, submitted: "unverified", why: `${launcher.provider} leaves no record of taking a prompt; the line was sent once after ${launcher.settleSec}s` };
  }

  const agent = await waitAccountAgent(door, pane, cfg.readyTimeoutSec * 1000, stepMs);
  if (!agent) return { sent: false, ...started, why: `the launcher did not reach an idle prompt in account ${account} within ${cfg.readyTimeoutSec}s; nothing else was typed` };
  let remote_control = { off: true };
  if (flag) {
    let url = null;
    for (const end = Date.now() + remoteControlTimeoutMs; !(url = remoteControlUrl(door.screen(pane))) && Date.now() < end; ) await sleep(stepMs);
    remote_control = url ? { flag, active: true, url } : { flag, active: "unverified" };
  }
  await sleep(Math.min(1500, waitMs));
  const outcome = await submitThroughDoor(door, pane, agent, line(briefPath), { tries, waitMs });
  const model = attrs.model || attrs.model_source ? { requested: attrs.model ?? null, source: attrs.model_source ?? null, flag: modelFlag(launcher, attrs) } : null;
  return { ...started, ...outcome, remote_control, ...(model && outcome.sent ? { model } : {}) };
}

/** Whether an account reads a file, by the mode bits of the file and of every folder above it. */
export function accountReads(user, path, { ids = (flag) => execFileSync("id", [flag, user], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split(/\s+/).map(Number), stat = statSync } = {}) {
  const uid = ids("-u")[0];
  const gids = ids("-G");
  const has = (p, bit) => {
    const s = stat(p);
    const shift = s.uid === uid ? 6 : gids.includes(s.gid) ? 3 : 0;
    return ((s.mode >> shift) & bit) !== 0;
  };
  for (let dir = dirname(path); ; dir = dirname(dir)) {
    if (!has(dir, 1)) return false;
    if (dir === dirname(dir)) break;
  }
  return has(path, 4);
}

/**
 * The brief as the account can read it: the factory's own file when its groups reach it, else a
 * copy shared with that account alone. The factory's folder is never opened wider for it.
 */
export function briefForAccount(user, path, { reads = accountReads, share = (args) => execFileSync("setfacl", args, { stdio: ["ignore", "ignore", "pipe"] }) } = {}) {
  if (reads(user, path)) return path;
  const dir = mkdtempSync(join(tmpdir(), "miadi-brief-"));
  const copy = join(dir, basename(path));
  copyFileSync(path, copy);
  chmodSync(copy, 0o600);
  share(["-m", `u:${user}:x`, dir]);
  share(["-m", `u:${user}:r`, copy]);
  return copy;
}
