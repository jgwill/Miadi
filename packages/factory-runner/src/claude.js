// What Claude Code itself records about a session, read to know when its agent is ready.
// <claudeDir>/sessions/<pid>.json carries "tmux": "<session>:@<window>.%<pane>",
// "status": idle | busy | shell, "sessionId" and "updatedAt".

import { existsSync, readdirSync, readFileSync } from "node:fs";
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
