// deliver — a brief reaches its session.
//
//   to="<tmux session>"  one typed line, once its Claude Code agent is idle and the pane guard
//                        (if configured) says nobody is typing
//   to="new:<name>"      a new tmux session <name> opens in cwd, the launcher for the brief's
//                        provider starts, its session-start steps run (Remote Control for
//                        Claude Code), then the line goes in
//
// The line asks the session to read a brief file holding the block's words exactly, so one
// line never splits into several submissions. Each block is delivered once: the ledger is
// keyed by the block's identity (file name, opening tag without status, first body line).

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";

import { parseBlocks, validateBrief } from "./brief.js";
import { agentRecord, transcriptExists, waitIdle } from "./claude.js";
import { expandHome } from "./config.js";
import { remoteControlLine, resolveLauncher } from "./launchers.js";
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
// is submitted when the agent turns busy or its transcript exists. Until then, Enter again.
export async function submitLine(name, pane, text, { cfg, t = tmux, tries = 5, waitMs = 3000 }) {
  const before = agentRecord(name, cfg.claudeDir);
  t.type(pane, text);
  for (let i = 0; i < tries; i++) {
    await sleep(i === 0 ? 1000 : waitMs);
    t.enter(pane);
    const end = Date.now() + waitMs;
    while (Date.now() < end) {
      await sleep(500);
      const now = agentRecord(name, cfg.claudeDir);
      const sessionId = now?.sessionId ?? before?.sessionId;
      if (now?.status === "busy" || transcriptExists(sessionId, cfg.claudeDir)) return { submitted: true, enters: i + 1, session_id: sessionId };
    }
  }
  return { submitted: false, enters: tries, session_id: agentRecord(name, cfg.claudeDir)?.sessionId ?? before?.sessionId };
}

export async function deliverToExisting({ name, briefPath, line, cfg, t = tmux, readyTimeoutMs = 30_000 }) {
  if (!t.exists(name)) return { sent: false, why: `no tmux session ${name}` };
  const agent = await waitIdle(name, cfg.claudeDir, readyTimeoutMs);
  if (!agent) return { sent: false, why: `no idle Claude Code agent in ${name} (busy, absent, or another provider)` };
  const pane = t.firstPane(name);
  if (!guardClear(cfg, pane)) return { sent: false, why: `the pane guard says someone may be typing in ${pane}` };
  const submit = await submitLine(name, pane, line(briefPath), { cfg, t });
  if (!submit.submitted) return { sent: false, pane, session_id: submit.session_id, why: `the line was typed into ${pane} but ${submit.enters} Enters did not submit it` };
  return { sent: true, pane, session_id: submit.session_id, enters: submit.enters };
}

// A slash command does not turn the agent busy and writes no transcript, so submitLine's
// evidence does not apply. Type it, press Enter once, and wait for idle again before the brief
// goes in, so the brief never lands in whatever the command shows.
async function startRemoteControl(name, pane, command, { cfg, t, settleMs = 4000, idleTimeoutMs = 30_000 }) {
  t.type(pane, command);
  await sleep(500);
  t.enter(pane);
  await sleep(settleMs);
  const idle = await waitIdle(name, cfg.claudeDir, idleTimeoutMs);
  return { command, idle_after: Boolean(idle) };
}

export async function openNew({ name, cwd, launcher, attrs = {}, briefPath, line, cfg, t = tmux }) {
  if (t.exists(name)) return { sent: false, why: `tmux session ${name} already exists` };
  if (!existsSync(cwd)) return { sent: false, why: `no folder ${cwd}` };
  t.newSession(name, cwd);
  const pane = t.firstPane(name);
  if (!(await waitShellPrompt(pane, { t }))) return { sent: false, pane, created: true, why: "the new shell never showed its prompt; nothing was typed" };
  t.type(pane, launcher.command);
  t.enter(pane);
  const base = { pane, created: true, provider: launcher.provider, launcher: launcher.command };

  if (launcher.agent !== "claude") {
    // No record says when this agent is ready, so wait, send once, and say so.
    await sleep(launcher.settleSec * 1000);
    t.type(pane, line(briefPath));
    await sleep(1000);
    t.enter(pane);
    return { sent: true, ...base, submitted: "unverified", why: `${launcher.provider} leaves no session record; the line was sent once after ${launcher.settleSec}s` };
  }

  const readyMs = cfg.readyTimeoutSec * 1000;
  if (!(await waitIdle(name, cfg.claudeDir, readyMs))) return { sent: false, ...base, why: `the launcher did not reach an idle prompt within ${cfg.readyTimeoutSec}s; nothing else was typed` };
  await sleep(1500);
  const rc = remoteControlLine(name, launcher, cfg, attrs);
  const remote_control = rc ? await startRemoteControl(name, pane, rc, { cfg, t }) : { off: true };
  if (rc && !remote_control.idle_after) return { sent: false, ...base, remote_control, why: `${rc} was sent but the agent was not idle within 30s; the brief was not typed` };
  const submit = await submitLine(name, pane, line(briefPath), { cfg, t });
  if (!submit.submitted) return { sent: false, ...base, session_id: submit.session_id, remote_control, why: `the line was typed into ${pane} but ${submit.enters} Enters did not submit it` };
  return { sent: true, ...base, session_id: submit.session_id, enters: submit.enters, remote_control };
}

/**
 * Deliver every block of one file that its gate lets through. gate(block) → { send, why, ...extra }
 * may be async; a consumer passes its own (a readiness check, say). Returns one result per block
 * considered; a block already in the ledger, or whose status is not send or ready, is skipped.
 */
export async function deliverFile({ file, cfg, gate = sendGate, line = handoffLine, dry = false, t = tmux }) {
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
    let launcher = null;
    if (valid.target.kind === "new") {
      launcher = resolveLauncher(block.attrs, cfg);
      if (launcher.error) {
        results.push({ line: block.line, to, sent: false, why: launcher.error });
        continue;
      }
    }
    const briefPath = writeBrief(cfg, key, block, file);
    const outcome =
      valid.target.kind === "new"
        ? await openNew({ name: valid.target.name, cwd: expandHome(block.attrs.cwd) || cfg.defaultCwd, launcher, attrs: block.attrs, briefPath, line, cfg, t })
        : await deliverToExisting({ name: valid.target.name, briefPath, line, cfg, t });
    const entry = { key, at: new Date().toISOString(), file, line: block.line, to, status, type: block.attrs.type, record: block.attrs.record, brief: briefPath, rule: why, ...extra, ...outcome };
    if (outcome.sent) appendLedger(entry, cfg.ledger);
    results.push(entry);
  }
  return results;
}
