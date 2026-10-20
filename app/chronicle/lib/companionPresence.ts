/**
 * Whether a Mia seat listens in an episode, read from the heartbeat its listener writes.
 *
 * `mia-listen` (jgwill/miadi-orchestration-kit, `claude/mia-episode-companion`) keeps one
 * file per episode, `<state>/<episode folder>.listening.json`, where `<state>` is
 * `MIADI_MIA_COMPANION_STATE_DIR`, else `$XDG_STATE_HOME/miadi-mia-companion`, else
 * `~/.local/state/miadi-mia-companion`. The rule below is `listenerState` in that kit's
 * `phone-capture/server.mjs`, so the room and the phone page say the same thing:
 *
 *   listening  the listener polls. Stale after two minutes, or when its process is gone.
 *   answering  the listener woke on a take and the seat is drafting. Stale after fifteen minutes.
 *   answered   the reply is posted and the seat re-arms next. Stale after two minutes.
 *   away       no file, an unreadable one, or a stale one: nobody listens.
 *
 * Two differences: a process that exists but belongs to another user (EPERM) counts as
 * alive here, since the room may run under another account than the seat; and a heartbeat
 * without a readable `at` is away, since its age cannot be told.
 *
 * Only the state leaves this module; the pid and the takes stay on the host.
 */

import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"

export type CompanionPresence = "listening" | "answering" | "answered" | "away"

export const LISTENER_STALE_MS = 120_000
export const ANSWERING_STALE_MS = 15 * 60 * 1000

const EPISODE_FOLDER = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export function companionStateDir(env: NodeJS.ProcessEnv = process.env, home: string = homedir()): string {
  return env.MIADI_MIA_COMPANION_STATE_DIR?.trim() || join(env.XDG_STATE_HOME?.trim() || join(home, ".local", "state"), "miadi-mia-companion")
}

function processAlive(pid: unknown): boolean {
  if (typeof pid !== "number" || !Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM"
  }
}

export interface PresenceOptions {
  now?: number
  alive?: (pid: unknown) => boolean
}

export function readCompanionPresence(dir: string, episodeFolder: string, options: PresenceOptions = {}): CompanionPresence {
  if (!EPISODE_FOLDER.test(episodeFolder)) return "away"
  const now = options.now ?? Date.now()
  const alive = options.alive ?? processAlive
  try {
    const beat = JSON.parse(readFileSync(join(dir, `${episodeFolder}.listening.json`), "utf8")) as Record<string, unknown>
    const age = now - Date.parse(String(beat.at))
    if (!Number.isFinite(age)) return "away"
    if (beat.state === "answering") return age > ANSWERING_STALE_MS ? "away" : "answering"
    if (age > LISTENER_STALE_MS) return "away"
    if (beat.state === "answered") return "answered"
    return alive(beat.pid) ? "listening" : "away"
  } catch {
    return "away"
  }
}
