// What Claude Code itself records about a session, read to know when its agent is ready.
// <claudeDir>/sessions/<pid>.json carries "tmux": "<session>:@<window>.%<pane>",
// "status": idle | busy | shell, "sessionId", "updatedAt", and "bridgeSessionId" once Remote
// Control is connected.

import { closeSync, existsSync, openSync, readdirSync, readFileSync, readSync, statSync } from "node:fs";
import { join } from "node:path";

import { sleep } from "./tmux.js";

export function agentRecord(name, claudeDir) {
  const dir = join(claudeDir, "sessions");
  if (!existsSync(dir)) return null;
  let best = null;
  for (const file of readdirSync(dir).filter((f) => /^\d+\.json$/.test(f))) {
    try {
      const r = JSON.parse(readFileSync(join(dir, file), "utf8"));
      if (typeof r.tmux === "string" && r.tmux.startsWith(`${name}:`) && (!best || Number(r.updatedAt) > Number(best.updatedAt))) best = r;
    } catch {}
  }
  return best;
}

export async function waitIdle(name, claudeDir, timeoutMs = 120_000, stepMs = 2000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const r = agentRecord(name, claudeDir);
    if (r && (r.status === "idle" || r.status === "shell")) return r;
    await sleep(stepMs);
  }
  return null;
}

export function transcriptExists(sessionId, claudeDir) {
  const dir = join(claudeDir, "projects");
  if (!sessionId || !existsSync(dir)) return false;
  return readdirSync(dir).some((project) => existsSync(join(dir, project, `${sessionId}.jsonl`)));
}

/**
 * Wait until the session's own record says Remote Control is connected: idle, with a
 * bridgeSessionId. Idle comes first (seen 2026-11-04: idle at 6 s, the bridge at 10 s), so idle
 * alone is no proof. A record started before `sinceMs` belongs to an earlier session of the same
 * name and is not taken. Returns the record, or null at the timeout.
 */
export async function waitRemoteControl(name, claudeDir, timeoutMs = 60_000, stepMs = 1000, sinceMs = 0) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const r = agentRecord(name, claudeDir);
    const fresh = !sinceMs || Number(r?.startedAt ?? r?.updatedAt) >= sinceMs;
    if (fresh && r?.bridgeSessionId && r.status === "idle") return r;
    await sleep(stepMs);
  }
  return null;
}

function transcriptPath(sessionId, claudeDir) {
  const dir = join(claudeDir, "projects");
  if (!sessionId || !existsSync(dir)) return null;
  for (const project of readdirSync(dir)) {
    const p = join(dir, project, `${sessionId}.jsonl`);
    if (existsSync(p)) return p;
  }
  return null;
}

/** The last `bytes` of a file, whole lines only. A long session's transcript is read from its end. */
function tailLines(path, bytes = 1 << 20) {
  const size = statSync(path).size;
  const start = Math.max(0, size - bytes);
  const fd = openSync(path, "r");
  try {
    const buf = Buffer.alloc(size - start);
    readSync(fd, buf, 0, buf.length, start);
    const lines = buf.toString("utf8").split("\n");
    return start > 0 ? lines.slice(1) : lines;
  } catch {
    return [];
  } finally {
    closeSync(fd);
  }
}

/**
 * The model the session's own transcript says answered since `sinceMs`, or null. "<synthetic>" is
 * Claude Code's own line, and a sidechain is a subagent: neither is the session's model. This, not
 * the flag on the launch line, is the evidence of what ran (jgwill/Miadi#943).
 */
export function modelInTranscript(sessionId, claudeDir, sinceMs = 0) {
  const path = transcriptPath(sessionId, claudeDir);
  if (!path) return null;
  for (const line of tailLines(path)) {
    if (!line.includes('"assistant"')) continue;
    let r;
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    if (r.type !== "assistant" || r.isSidechain) continue;
    const model = r.message?.model;
    if (typeof model !== "string" || !model || model === "<synthetic>") continue;
    if (sinceMs && r.timestamp && Date.parse(r.timestamp) < sinceMs) continue;
    return model;
  }
  return null;
}

/** Wait for the session's first answer, and read which model gave it. Returns the model, or null at the timeout. */
export async function waitModel(sessionId, claudeDir, timeoutMs = 120_000, stepMs = 2000, sinceMs = 0) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const model = modelInTranscript(sessionId, claudeDir, sinceMs);
    if (model || Date.now() >= end) return model;
    await sleep(stepMs);
  }
}

/** Whether a model answered under a name: the name itself, or the alias of its family (opus answers as claude-opus-5-5). */
export function modelMatches(requested, observed) {
  if (!requested || !observed) return "unknown";
  return observed === requested || observed.startsWith(`claude-${requested}-`);
}

const squeeze = (s) => String(s).replace(/\s+/g, "");

function promptText(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((c) => (typeof c === "string" ? c : c?.type === "text" ? c.text : "")).join("");
  return "";
}

/**
 * Where a typed line landed in the transcript since `sinceMs`: "prompt" when the agent received
 * it as the person's message, "command" when a slash command took it as its arguments (the
 * 2026-11-04 failure), null when it is not there yet. A transcript that merely exists is not
 * evidence: Remote Control writes one before any prompt.
 */
export function lineInTranscript(sessionId, claudeDir, text, sinceMs = 0) {
  const path = transcriptPath(sessionId, claudeDir);
  if (!path) return null;
  const needle = squeeze(text);
  if (!needle) return null;
  let found = null;
  for (const line of tailLines(path)) {
    if (!line.includes("\"type\"")) continue;
    let r;
    try {
      r = JSON.parse(line);
    } catch {
      continue;
    }
    if (sinceMs && r.timestamp && Date.parse(r.timestamp) < sinceMs) continue;
    if (r.type === "user" && squeeze(promptText(r.message?.content)).includes(needle)) return "prompt";
    if (r.type === "system" && r.subtype === "local_command" && squeeze(r.content).includes(needle)) found = "command";
  }
  return found;
}
