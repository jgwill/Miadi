// adapterInPane — which agent runs in a pane, for a provider that keeps no registry the runner can
// read (jgwill/Miadi#942). Its steering adapter writes <steering>/<session_id>/adapter.json at session
// start, with its pid and pane, and that file is the only claim the runner takes.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

export function processAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

/**
 * The one living adapter of this provider in this pane of this tmux server. A pane number is unique
 * only within its server, and a host runs several. None or two is no answer.
 */
export function adapterInPane(root, pane, provider, alive = processAlive, socket = null) {
  if (!existsSync(root)) return null;
  const here = [];
  for (const sessionId of readdirSync(root)) {
    const adapter = readJson(join(root, sessionId, "adapter.json"));
    if (adapter?.pane === pane && adapter.session_id === sessionId && adapter.provider === provider && typeof adapter.pid === "number" && alive(adapter.pid) && (!socket || adapter.tmux_socket === socket)) here.push(adapter);
  }
  return here.length === 1 ? here[0] : null;
}
