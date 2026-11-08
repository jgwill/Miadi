// tmux, as the runner uses it. Every call goes through this adapter so tests can pass a fake.

import { execFileSync } from "node:child_process";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const run = (...args) => execFileSync("tmux", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

export const tmux = {
  exists(name) {
    try {
      run("has-session", "-t", `=${name}`);
      return true;
    } catch {
      return false;
    }
  },
  newSession(name, cwd) {
    run("new-session", "-d", "-s", name, "-c", cwd);
  },
  firstPane(name) {
    return run("list-panes", "-t", `=${name}`, "-F", "#{pane_id}").split("\n").filter(Boolean)[0];
  },
  capture(pane) {
    return run("capture-pane", "-p", "-t", pane);
  },
  /** Literal text, no Enter. */
  type(pane, text) {
    run("send-keys", "-t", pane, "-l", text);
  },
  enter(pane) {
    run("send-keys", "-t", pane, "Enter");
  },
  /** This server's socket: a pane number is unique only within its server. */
  socket() {
    try {
      return run("list-sessions", "-F", "#{socket_path}").split("\n").filter(Boolean)[0] ?? null;
    } catch {
      return null;
    }
  },
};

export const SHELL_PROMPT = /[$#%❯]\s*$/;

/**
 * A command typed while the shell is still loading its profile is swallowed (seen 2026-10-09:
 * the banner printed after it and the prompt came back empty). Wait for the same prompt line
 * twice in a row, one second apart.
 */
export async function waitShellPrompt(pane, { t = tmux, timeoutMs = 30_000, stepMs = 1000 } = {}) {
  const end = Date.now() + timeoutMs;
  let previous = null;
  while (Date.now() < end) {
    const rows = t.capture(pane).split("\n").filter((r) => r.trim());
    const last = rows.at(-1) ?? "";
    if (SHELL_PROMPT.test(last) && last === previous) return true;
    previous = SHELL_PROMPT.test(last) ? last : null;
    await sleep(stepMs);
  }
  return false;
}
