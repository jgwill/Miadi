/**
 * What an agent session did, read beside its live pane (jgwill/Miadi#769, A1;
 * `@miadi/hooks-interpreter` 0.5).
 *
 * The interpreter joins a session id to its live pane, team and episode from
 * the binding line and the live registry (`join --live`), and reads one
 * session from its prompts to the files it wrote, its commits and what it
 * published (`digest`). The browser runs its command in a child process, so a
 * large session never holds the screen, and passes it no token.
 *
 * Both read this host's session data (`/src/_sessiondata`, or
 * `MIADI_SESSIONDATA_ROOT`): what a session holds is the operator's, read
 * where the operator is, never sent anywhere.
 */

import { execFile } from "node:child_process"
import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { clean, cleanLine } from "./text.js"

/** The interpreter's command, from the package this browser depends on; null when it cannot be found. */
export function hooksCommand(): string | null {
  try {
    const main = fileURLToPath(import.meta.resolve("@miadi/hooks-interpreter"))
    let dir = path.dirname(main)
    for (let i = 0; i < 4; i++) {
      try {
        const pkg = JSON.parse(readFileSync(path.join(dir, "package.json"), "utf8")) as { name?: string; bin?: Record<string, string> }
        if (pkg.name === "@miadi/hooks-interpreter") return path.join(dir, pkg.bin?.["miadi-hooks-interpret"] ?? "dist/cli.js")
      } catch {
        // not this folder
      }
      dir = path.dirname(dir)
    }
  } catch {
    // not installed
  }
  return null
}

function run(args: string[], env: NodeJS.ProcessEnv, timeoutMs: number): Promise<unknown> {
  const command = hooksCommand()
  if (!command) return Promise.reject(new Error("@miadi/hooks-interpreter is not installed beside the browser."))
  return new Promise((resolve, reject) => {
    execFile(process.execPath, [command, ...args], { env, timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) return reject(new Error(cleanLine(String(stderr || error.message)).slice(0, 300)))
      try {
        resolve(JSON.parse(stdout))
      } catch {
        reject(new Error("The session reader answered something other than JSON."))
      }
    })
  })
}

/** A session the binding line and the live registry put in a pane now. */
export interface LiveAgent {
  sessionId: string
  agent?: string
  name?: string
  team?: string
  /** idle, running, … as the live registry says. */
  status?: string
  tmuxSession?: string
  paneId?: string
  episode?: string
  /** When the live registry last heard from it, and the binding line's newest record: later than a transcript's stamps. */
  updatedAt?: string
  lastSeen?: string
}

/** The latest of several ISO times, ignoring the missing and the unreadable. */
export function latestTime(...times: Array<string | null | undefined>): string | undefined {
  let best: string | undefined
  let bestAt = -Infinity
  for (const time of times) {
    const at = time ? Date.parse(time) : NaN
    if (!Number.isNaN(at) && at > bestAt) {
      best = time!
      bestAt = at
    }
  }
  return best
}

/** The agents running now, from `join --live`. */
export async function liveAgents(env: NodeJS.ProcessEnv): Promise<LiveAgent[]> {
  const joins = (await run(["join", "--live", "--json"], env, 15_000)) as Array<{
    session_id: string
    agent?: string
    name?: string
    team?: { id?: string }
    episode?: { id?: string }
    live?: { tmux_session?: string; pane_id?: string; status?: string; updated_at?: string } | null
    last_seen?: string
  }>
  return (Array.isArray(joins) ? joins : []).map((join) => ({
    sessionId: join.session_id,
    ...(join.agent ? { agent: cleanLine(join.agent) } : {}),
    ...(join.name ? { name: cleanLine(join.name) } : {}),
    ...(join.team?.id ? { team: cleanLine(join.team.id) } : {}),
    ...(join.live?.status ? { status: cleanLine(join.live.status) } : {}),
    ...(join.live?.tmux_session ? { tmuxSession: join.live.tmux_session } : {}),
    ...(join.live?.pane_id ? { paneId: join.live.pane_id } : {}),
    ...(join.episode?.id ? { episode: join.episode.id } : {}),
    ...(join.live?.updated_at ? { updatedAt: join.live.updated_at } : {}),
    ...(join.last_seen ? { lastSeen: join.last_seen } : {}),
  }))
}

/** The agent in a tmux session: the one in its active pane, else the only one in the session. */
export function agentOf(agents: readonly LiveAgent[], tmuxSession: string, paneId?: string): LiveAgent | undefined {
  const inPane = paneId ? agents.find((agent) => agent.paneId === paneId) : undefined
  if (inPane) return inPane
  const inSession = agents.filter((agent) => agent.tmuxSession === tmuxSession)
  return inSession.length === 1 ? inSession[0] : undefined
}

export interface AgentDigest {
  sessionId: string
  status?: string
  lastAt?: string
  /** The person's prompts in all, and the newest few, oldest first. */
  prompts: number
  asked: string[]
  typedLast?: { at?: string; text?: string }
  files: number
  /** The newest files it wrote, newest last. */
  wrote: string[]
  commits: number
  pushed: number
  published: string[]
  lastReply?: string
}

const SAID = 280

/** One session, from its prompts to what it published: `digest <id> --no-git`. */
export async function agentDigest(sessionId: string, env: NodeJS.ProcessEnv): Promise<AgentDigest> {
  if (!/^[A-Za-z0-9-]{8,80}$/.test(sessionId)) throw new Error(`Not a session id: ${JSON.stringify(sessionId)}`)
  const answer = (await run(["digest", sessionId, "--json", "--no-git"], env, 30_000)) as Record<string, unknown> | Array<Record<string, unknown>>
  const d = (Array.isArray(answer) ? answer[0] : answer) as {
    session_id: string
    state?: { status?: string; since?: string | null }
    window?: { last_at?: string | null }
    prompts?: { human?: number; recent?: Array<{ text?: string }> }
    typed_last?: { at?: string | null; text?: string | null }
    creations?: Array<{ path: string }>
    commits?: Array<{ pushed?: boolean; on_remote?: boolean }>
    pushes?: unknown[]
    published?: Array<{ kind?: string; ref?: string; url?: string; title?: string }>
    last_reply?: { text?: string } | null
  }
  const said = (text: string | undefined | null) => (text ? clean(text).replace(/\s+/g, " ").trim().slice(0, SAID) : undefined)
  const creations = d.creations ?? []
  return {
    sessionId: d.session_id,
    ...(d.state?.status ? { status: cleanLine(d.state.status) } : {}),
    // The transcript's window counts only records that carry their own stamp, and can lag days
    // behind the session (Episode 120's marks report, MF13): the last thing typed and the state's
    // own time are later when they are.
    ...(latestTime(d.window?.last_at, d.typed_last?.at, d.state?.since) ? { lastAt: latestTime(d.window?.last_at, d.typed_last?.at, d.state?.since)! } : {}),
    prompts: d.prompts?.human ?? 0,
    asked: (d.prompts?.recent ?? []).map((prompt) => said(prompt.text) ?? "").filter(Boolean),
    ...(d.typed_last?.text ? { typedLast: { at: d.typed_last.at ?? undefined, text: said(d.typed_last.text) } } : {}),
    files: creations.length,
    wrote: creations.slice(-3).map((creation) => cleanLine(creation.path)),
    commits: (d.commits ?? []).length,
    pushed: (d.pushes ?? []).length,
    published: (d.published ?? []).map((item) => cleanLine(item.title ?? item.ref ?? item.url ?? item.kind ?? "")).filter(Boolean),
    ...(d.last_reply?.text ? { lastReply: said(d.last_reply.text) } : {}),
  }
}
