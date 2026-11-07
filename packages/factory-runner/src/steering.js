// wakeIdleSteers — a correction nobody is awake to read (jgwill/Miadi#930).
//
// A person's correction waits in the session's own inbox, <factory>/steering/<session_id>/pending/,
// and the agent's hooks present it at its next continuation. A seat that went idle before one came
// has no continuation coming: its Stop hook ran before the correction landed. This pass, on the
// runner's existing timer, gives that seat a prompt, and the seat's own UserPromptSubmit hook
// presents the correction with it. The line carries none of the correction's words, each envelope
// is woken once, and a prompt with someone's words in it is left alone until the next pass.
//
// Each provider wakes by its own door (jgwill/Miadi#942). Pi's and Copilot's adapters start a turn
// themselves, so this pass leaves them alone. Codex takes the line through `codex queue`, its own
// door for a message to a thread, so nothing is typed. Claude Code has no such door, so its line is
// typed into its bound pane, under the pane guard.

import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

import { processAlive } from "./adapters.js";
import { submitLine } from "./deliver.js";
import { tmux } from "./tmux.js";

export const WAKE_LINE = "A person's steering correction is waiting in this session's inbox. It arrives with this prompt: read it and act on it.";

/** Providers whose adapter starts a turn by itself: nothing here needs to wake them. */
const SELF_WAKING = new Set(["pi", "copilot"]);

/** Codex's own door to one thread. It types nothing, and it fails with no pane touched. */
export function codexQueue(sessionId, line, exec = execFileSync) {
  exec("codex", ["queue", "--thread", sessionId, "--message", line], { stdio: "ignore", timeout: 30_000 });
  return { submitted: true };
}

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

function runningSession(claudeDir, sessionId, alive) {
  const dir = join(claudeDir, "sessions");
  if (!existsSync(dir)) return null;
  for (const name of readdirSync(dir).filter((n) => /^\d+\.json$/.test(n))) {
    const r = readJson(join(dir, name));
    if (r?.sessionId === sessionId && alive(r.pid)) return r;
  }
  return null;
}

export async function wakeIdleSteers({ cfg, root = join(cfg.factoryDir, "steering"), dry = false, log = console.log, t = tmux, submit = submitLine, queue = codexQueue, alive = processAlive, now = Date.now() }) {
  if (!existsSync(root)) return [];
  const results = [];
  for (const sessionId of readdirSync(root)) {
    const dir = join(root, sessionId);
    const pendingDir = join(dir, "pending");
    if (!existsSync(pendingDir) || !existsSync(join(dir, "adapter.json"))) continue;
    const waiting = readdirSync(pendingDir).filter((n) => n.endsWith(".json")).sort();
    if (!waiting.length) continue;
    // Once per envelope: a marker beside it, written before the keys.
    const wokenDir = join(dir, "woken");
    const fresh = waiting.filter((n) => !existsSync(join(wokenDir, n)) && !(Date.parse(readJson(join(pendingDir, n))?.expires_at ?? "") <= now));
    if (!fresh.length) continue;
    const adapter = readJson(join(dir, "adapter.json"));
    const provider = adapter?.provider ?? "claude";
    if (SELF_WAKING.has(provider)) continue;
    if (provider === "codex") {
      // Its adapter's Stop hook said it went idle, and its process lives.
      if (readJson(join(dir, "seat.json"))?.status !== "idle" || typeof adapter.pid !== "number" || !alive(adapter.pid)) continue;
      if (dry) {
        log(`STEER dry · ${sessionId} codex queue · ${fresh.length} waiting`);
        results.push({ session_id: sessionId, sent: false, why: "dry" });
        continue;
      }
      const steers = fresh.map((n) => readJson(join(pendingDir, n))?.steer ?? n);
      mkdirSync(wokenDir, { recursive: true, mode: 0o700 });
      for (const n of fresh) writeFileSync(join(wokenDir, n), `${new Date(now).toISOString()}\n`, { mode: 0o600 });
      let submitted = false;
      try {
        submitted = Boolean(queue(sessionId, WAKE_LINE).submitted);
      } catch {
        submitted = false;
      }
      // Not woken after all: the next pass tries again.
      if (!submitted) for (const n of fresh) rmSync(join(wokenDir, n), { force: true });
      for (const steer of steers) {
        appendFileSync(join(dir, "receipts.jsonl"), `${JSON.stringify({ at: new Date(now).toISOString(), source: "factory_runner", steer, state: submitted ? "woken" : "wake_not_submitted", via: "codex queue" })}\n`, { mode: 0o600 });
      }
      log(`STEER ${submitted ? "woken" : "not submitted"} · ${sessionId} codex queue · ${fresh.length} waiting`);
      results.push({ session_id: sessionId, sent: submitted, via: "codex queue", waiting: fresh.length });
      continue;
    }
    if (provider !== "claude") continue;
    const seat = runningSession(cfg.claudeDir, sessionId, alive);
    if (!seat || seat.status !== "idle") continue;
    const m = /^(.*):@\d+\.(%\d+)$/.exec(seat.tmux ?? "");
    if (!m) continue;
    const [, name, pane] = m;
    if (cfg.paneGuard) {
      try {
        execFileSync(cfg.paneGuard, [pane], { stdio: "ignore" });
      } catch {
        results.push({ session_id: sessionId, sent: false, why: "the pane guard says someone may be typing" });
        continue;
      }
    }
    if (dry) {
      log(`STEER dry · ${sessionId} ${pane} · ${fresh.length} waiting`);
      results.push({ session_id: sessionId, sent: false, why: "dry" });
      continue;
    }
    // Read before the line goes in: the seat's hook claims the envelope as soon as it does.
    const steers = fresh.map((n) => readJson(join(pendingDir, n))?.steer ?? n);
    mkdirSync(wokenDir, { recursive: true, mode: 0o700 });
    for (const n of fresh) writeFileSync(join(wokenDir, n), `${new Date(now).toISOString()}\n`, { mode: 0o600 });
    const sent = await submit(name, pane, WAKE_LINE, { cfg, t });
    // Not woken after all: the next pass tries again, once the pane guard reads the prompt clear.
    if (!sent.submitted) for (const n of fresh) rmSync(join(wokenDir, n), { force: true });
    for (const steer of steers) {
      appendFileSync(join(dir, "receipts.jsonl"), `${JSON.stringify({ at: new Date(now).toISOString(), source: "factory_runner", steer, state: sent.submitted ? "woken" : "wake_not_submitted", pane })}\n`, { mode: 0o600 });
    }
    log(`STEER ${sent.submitted ? "woken" : "not submitted"} · ${sessionId} ${pane} · ${fresh.length} waiting`);
    results.push({ session_id: sessionId, pane, sent: Boolean(sent.submitted), waiting: fresh.length });
  }
  return results;
}
