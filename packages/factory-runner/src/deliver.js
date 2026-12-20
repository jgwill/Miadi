// deliver — a brief reaches its session.
//
//   to="<tmux session>"  one typed line, once its Claude Code agent is idle and the pane guard
//                        (if configured) says nobody is typing
//   to="<session>" account="<user>"
//                        a session another local account runs: the same line, through the host's door to
//                        that account (./account.js, jgwill/Miadi#1282)
//   to="new:<name>"      a new tmux session <name> opens in cwd, the launcher for the brief's
//                        provider starts (Claude Code with --remote-control <name>, and --model
//                        when the brief names one), and once its record says Remote Control is
//                        connected, the line goes in
//   to="new:<name>" account="<user>"
//                        the same, in another local account, through the same door (jgwill/Miadi#1301)
//
// The line asks the session to read a brief file holding the block's words exactly, so one
// line never splits into several submissions. Each block is delivered once: the ledger is
// keyed by the block's identity (file name, opening tag without status, first body line).

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { adapterInPane } from "./adapters.js";
import { accountDoor, briefForAccount, deliverToAccount, openInAccount, otherAccountOf } from "./account.js";
import { parseBlocks, validateBrief } from "./brief.js";
import { agentRecord, lineInTranscript, waitIdle, waitRemoteControl } from "./claude.js";
import { expandHome } from "./config.js";
import { modelFlag, modelGuard, providerGuard, remoteControlFlag, resolveLauncher } from "./launchers.js";
import { sleep, tmux, waitShellPrompt } from "./tmux.js";

export function blockKey(file, block) {
  const opening = Object.entries(block.attrs)
    .filter(([k]) => k !== "status")
    .map(([k, v]) => `${k}=${v}`)
    .sort()
    .join(" ");
  const first = block.body.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  return createHash("sha256").update(`${basename(file)}\n${opening}\n${first}`).digest("hex").slice(0, 16);
}

export function readLedger(path) {
  const map = new Map();
  if (!existsSync(path)) return map;
  for (const line of readFileSync(path, "utf8").split("\n").filter(Boolean)) {
    try {
      const r = JSON.parse(line);
      if (r.sent) map.set(r.key, r);
    } catch {}
  }
  return map;
}

export function appendLedger(entry, path) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${JSON.stringify(entry)}\n`);
}

export function writeBrief(cfg, key, block, file) {
  mkdirSync(cfg.briefsDir, { recursive: true });
  const path = join(cfg.briefsDir, `brief-${new Date().toISOString().slice(2, 10).replace(/-/g, "")}-${key}.md`);
  writeFileSync(path, `<!-- from ${file}, block at line ${block.line}, delivered by @miadi/factory-runner -->\n${block.body.trim()}\n`);
  return path;
}

export function handoffLine(briefPath) {
  return `From the Miadi factory queue: read ${briefPath} whole first and do what it asks.`;
}

/** The runner's own rule: "send" goes; anything else needs a consumer that decides it. */
export function sendGate(block) {
  if (block.attrs.status === "send") return { send: true, why: "status=send" };
  return { send: false, why: `status=${block.attrs.status ?? "none"}: only "send" is delivered without a readiness check` };
}

function guardClear(cfg, pane) {
  if (!cfg.paneGuard) return true;
  try {
    execFileSync(cfg.paneGuard, [pane], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

// A typed line is not a submission. From 2026-10-22 to 2026-10-29 every new session kept the
// line in Claude Code's input box with its Enter lost, while the ledger recorded sent. The line
// is submitted when the agent turns busy or the transcript holds it as a prompt. Until then,
// Enter again. A transcript that only exists proves nothing (Remote Control writes one before
// any prompt), and a slash command that took the line as its arguments is a failure, not a
// submission: on 2026-11-04 `/remote-control <name>` swallowed the brief line that way.
export async function submitLine(name, pane, text, { cfg, t = tmux, tries = 5, waitMs = 3000 }) {
  const before = agentRecord(name, cfg.claudeDir);
  const since = Date.now() - 1000;
  t.type(pane, text);
  for (let i = 0; i < tries; i++) {
    await sleep(i === 0 ? 1000 : waitMs);
    t.enter(pane);
    const end = Date.now() + waitMs;
    while (Date.now() < end) {
      await sleep(500);
      const now = agentRecord(name, cfg.claudeDir);
      const sessionId = now?.sessionId ?? before?.sessionId;
      const landed = lineInTranscript(sessionId, cfg.claudeDir, text, since);
      if (landed === "command") return { submitted: false, swallowed: true, enters: i + 1, session_id: sessionId };
      if (now?.status === "busy" || landed === "prompt") return { submitted: true, enters: i + 1, session_id: sessionId };
    }
  }
  return { submitted: false, enters: tries, session_id: agentRecord(name, cfg.claudeDir)?.sessionId ?? before?.sessionId };
}

function notSubmitted(submit, pane) {
  return submit.swallowed
    ? `the line typed into ${pane} was taken as a slash command's arguments; the session did not receive it`
    : `the line was typed into ${pane} but ${submit.enters} Enters did not submit it`;
}

/** The adapter in this pane, as soon as it says so, or null when the time is up. */
async function waitAdapter(root, pane, provider, ms, socket) {
  const end = Date.now() + ms;
  for (;;) {
    const adapter = adapterInPane(root, pane, provider, undefined, socket);
    if (adapter || Date.now() >= end) return adapter;
    await sleep(500);
  }
}

export async function deliverToExisting({ name, briefPath, line, cfg, t = tmux, readyTimeoutMs = 30_000 }) {
  if (!t.exists(name)) return { sent: false, why: `no tmux session ${name}` };
  const agent = await waitIdle(name, cfg.claudeDir, readyTimeoutMs);
  if (!agent) return { sent: false, why: `no idle Claude Code agent in ${name} (busy, absent, or another provider)` };
  const pane = t.firstPane(name);
  if (!guardClear(cfg, pane)) return { sent: false, why: `the pane guard says someone may be typing in ${pane}` };
  const submit = await submitLine(name, pane, line(briefPath), { cfg, t });
  if (!submit.submitted) return { sent: false, pane, session_id: submit.session_id, why: notSubmitted(submit, pane) };
  return { sent: true, pane, session_id: submit.session_id, enters: submit.enters };
}

export async function openNew({ name, cwd, launcher, attrs = {}, briefPath, line, cfg, t = tmux, remoteControlTimeoutMs = 60_000 }) {
  if (t.exists(name)) return { sent: false, why: `tmux session ${name} already exists` };
  if (!existsSync(cwd)) return { sent: false, why: `no folder ${cwd}` };
  t.newSession(name, cwd);
  const pane = t.firstPane(name);
  if (!(await waitShellPrompt(pane, { t }))) return { sent: false, pane, created: true, why: "the new shell never showed its prompt; nothing was typed" };
  const flag = launcher.agent === "claude" ? remoteControlFlag(name, launcher, cfg, attrs) : null;
  const command = [launcher.command, modelFlag(launcher, attrs), flag].filter(Boolean).join(" ");
  const launchedAt = Date.now();
  t.type(pane, command);
  t.enter(pane);
  const base = { pane, created: true, provider: launcher.provider, launcher: command };

  if (launcher.agent !== "claude") {
    // Its steering adapter, when one loaded, says who this agent is (jgwill/Miadi#942). Without it no
    // record says when the agent is ready, so wait, send once, and say so.
    const root = join(cfg.factoryDir, "steering");
    const socket = t.socket?.() ?? null;
    let adapter = await waitAdapter(root, pane, launcher.provider, launcher.settleSec * 1000, socket);
    t.type(pane, line(briefPath));
    await sleep(1000);
    t.enter(pane);
    // Codex runs its SessionStart hook with the first prompt, so its adapter may answer only now.
    if (!adapter && launcher.settleSec > 0) adapter = await waitAdapter(root, pane, launcher.provider, 30_000, socket);
    const steering = adapter
      ? { adapter: adapter.adapter, version: adapter.adapter_version, ready_at: adapter.ready_at, guarantee: adapter.guarantee?.level }
      : { adapter: null, why: "no steering adapter announced itself in this pane" };
    return {
      sent: true,
      ...base,
      ...(adapter ? { session_id: adapter.session_id } : {}),
      steering,
      submitted: "unverified",
      why: `${launcher.provider} leaves no record of taking a prompt; the line was sent once${adapter ? " after its adapter announced itself" : ` after ${launcher.settleSec}s`}`,
    };
  }

  const readyMs = cfg.readyTimeoutSec * 1000;
  if (!(await waitIdle(name, cfg.claudeDir, readyMs))) return { sent: false, ...base, why: `the launcher did not reach an idle prompt within ${cfg.readyTimeoutSec}s; nothing else was typed` };
  let remote_control = { off: true };
  if (flag) {
    // The brief goes in only once the session's own record names its Remote Control session,
    // so the person can follow the mission from its first turn.
    const rc = await waitRemoteControl(name, cfg.claudeDir, remoteControlTimeoutMs, 1000, launchedAt);
    if (!rc) {
      remote_control = { flag, active: false };
      return { sent: false, ...base, remote_control, why: `${flag} was given but the session did not report Remote Control connected within ${Math.round(remoteControlTimeoutMs / 1000)}s; the brief was not typed` };
    }
    remote_control = { flag, active: true, bridge_session_id: rc.bridgeSessionId, url: `https://claude.ai/code/${rc.bridgeSessionId}` };
  }
  await sleep(1500);
  const submit = await submitLine(name, pane, line(briefPath), { cfg, t });
  if (!submit.submitted) return { sent: false, ...base, session_id: submit.session_id, remote_control, why: notSubmitted(submit, pane) };
  // What the launch asked of the model (jgwill/Miadi#943). Which model answered is read from the session's transcript when someone asks: the first answer may be minutes away, and this pass and its ledger line do not wait for it.
  const model = attrs.model || attrs.model_source ? { requested: attrs.model ?? null, source: attrs.model_source ?? null, flag: modelFlag(launcher, attrs) } : null;
  return { sent: true, ...base, session_id: submit.session_id, enters: submit.enters, remote_control, ...(model ? { model } : {}) };
}

/**
 * Deliver every block of one file that its gate lets through. gate(block) → { send, why, ...extra }
 * may be async; a consumer passes its own (a readiness check, say). Returns one result per block
 * considered; a block already in the ledger, or whose status is not send or ready, is skipped.
 */
export async function deliverFile({ file, cfg, gate = sendGate, line = handoffLine, dry = false, t = tmux, doorFor = accountDoor, briefFor = briefForAccount, accountTiming = {} }) {
  const done = readLedger(cfg.ledger);
  const results = [];
  for (const block of parseBlocks(readFileSync(file, "utf8"))) {
    const status = block.attrs.status;
    if (status !== "send" && status !== "ready") continue;
    const key = blockKey(file, block);
    if (done.has(key)) continue;
    const to = block.attrs.to;
    const valid = validateBrief(block.attrs);
    if (!valid.ok) {
      results.push({ line: block.line, to, sent: false, why: valid.errors.join("; ") });
      continue;
    }
    const { send, why, ...extra } = await gate(block);
    if (!send || dry) {
      results.push({ line: block.line, to, sent: false, why: dry && send ? "dry run: would send" : why });
      continue;
    }
    // A block for another local account goes through the host's door to it (jgwill/Miadi#1282, #1301).
    const account = otherAccountOf(block.attrs);
    let launcher = null;
    if (valid.target.kind === "new") {
      launcher = resolveLauncher(block.attrs, cfg);
      if (launcher.error) {
        results.push({ line: block.line, to, sent: false, why: launcher.error });
        continue;
      }
      // Checked at the launch itself: the connector checked it at approval and dispatch (jgwill/Miadi#926).
      const refused = providerGuard(block.attrs, launcher);
      if (refused) {
        results.push({ line: block.line, to, record: block.attrs.record, sent: false, refused: "provider_not_authorized", provider: launcher.provider, why: refused });
        continue;
      }
      const wrongModel = modelGuard(block.attrs, launcher);
      if (wrongModel) {
        results.push({ line: block.line, to, record: block.attrs.record, sent: false, refused: "model_provider_mismatch", provider: launcher.provider, why: wrongModel });
        continue;
      }
    } else if (block.attrs.model) {
      results.push({ line: block.line, to, record: block.attrs.record, sent: false, refused: "model_not_applicable", why: `session ${valid.target.name} is already running on its own model, so ${block.attrs.model} cannot apply; nothing was typed (jgwill/Miadi#943)` });
      continue;
    }
    const written = writeBrief(cfg, key, block, file);
    let briefPath = written;
    if (account) {
      try {
        briefPath = briefFor(account, written);
      } catch (error) {
        results.push({ line: block.line, to, record: block.attrs.record, account, sent: false, why: `the brief could not be shared with account ${account}: ${error instanceof Error ? error.message.split("\n")[0] : error}` });
        continue;
      }
    }
    const name = valid.target.name;
    const opening = { name, launcher, attrs: block.attrs, briefPath, line, cfg };
    const outcome =
      valid.target.kind === "new"
        ? account
          ? await openInAccount({ ...opening, cwd: block.attrs.cwd || cfg.defaultCwd, door: doorFor(account), ...accountTiming })
          : await openNew({ ...opening, cwd: expandHome(block.attrs.cwd) || cfg.defaultCwd, t })
        : account
          ? await deliverToAccount({ name, briefPath, line, door: doorFor(account) })
          : await deliverToExisting({ name, briefPath, line, cfg, t });
    const entry = { key, at: new Date().toISOString(), file, line: block.line, to, status, type: block.attrs.type, record: block.attrs.record, brief: briefPath, rule: why, ...extra, ...outcome };
    if (outcome.sent) appendLedger(entry, cfg.ledger);
    results.push(entry);
  }
  return results;
}
