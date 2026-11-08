/**
 * tmux sessions beside the chronicle (jgwill/Miadi#706, P4).
 *
 * Inside tmux, a session opens in a split of the browser's own window: tmux
 * draws it, a nested client of the same server (`env -u TMUX tmux attach`), so
 * the agent's session stays where it is and goes on when the split closes. Its
 * own keys take the prefix twice; the prefix once moves between the panes.
 * Outside tmux, the browser hands the terminal to `tmux attach` and takes it
 * back when the person detaches.
 *
 * Only the person's keys reach the session. The browser never types into it.
 */

import { execFile, spawnSync } from "node:child_process"
import path from "node:path"
import type { EpisodeRow } from "./model.js"

export interface TmuxSession {
  name: string
  /** Clients attached to it now. */
  attached: number
  /** Last activity, seconds since the epoch. */
  activity: number
  /** What its active pane runs. */
  command: string
  /** Where its active pane is. */
  path: string
  paneId: string
}

/** A session name the browser passes to tmux; anything else is listed but not opened. */
export const SESSION_NAME = /^[A-Za-z0-9._:@+-]{1,200}$/

/** The environment a tmux command gets: no token and no secret, whatever the browser holds. */
export function tmuxEnv(env: NodeJS.ProcessEnv = process.env, withheld: readonly string[] = []): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = {}
  for (const [key, value] of Object.entries(env)) {
    if (/TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIAL|API_KEY|PRIVATE_KEY/i.test(key) || withheld.includes(key)) continue
    out[key] = value
  }
  return out
}

/** The browser runs inside tmux, in a pane it can split. */
export function insideTmux(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.TMUX && env.TMUX_PANE)
}

function tmux(args: string[], env: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("tmux", args, { env, timeout: 10_000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) reject(new Error(String(stderr || error.message).trim()))
      else resolve(stdout)
    })
  })
}

const FORMAT = ["#{session_name}", "#{session_attached}", "#{session_activity}", "#{pane_current_command}", "#{pane_current_path}", "#{pane_id}", "#{window_active}", "#{pane_active}"].join("\t")

/** One row per session, from its active pane: `tmux list-panes -a` with FORMAT. */
export function parseSessions(stdout: string): TmuxSession[] {
  const sessions = new Map<string, TmuxSession>()
  for (const line of stdout.split("\n")) {
    const [name, attached, activity, command, where, paneId, windowActive, paneActive] = line.split("\t")
    if (!name || windowActive !== "1" || paneActive !== "1" || sessions.has(name)) continue
    sessions.set(name, { name, attached: Number(attached) || 0, activity: Number(activity) || 0, command: command ?? "", path: where ?? "", paneId: paneId ?? "" })
  }
  return [...sessions.values()]
}

/** The sessions on this machine's tmux server, most recently active first. None when no server runs. */
export async function listSessions(env: NodeJS.ProcessEnv = tmuxEnv()): Promise<TmuxSession[]> {
  try {
    return parseSessions(await tmux(["list-panes", "-a", "-F", FORMAT], env)).sort((a, b) => b.activity - a.activity)
  } catch {
    return []
  }
}

/** The session the browser itself runs in, so it is never opened inside itself. */
export async function ownSession(env: NodeJS.ProcessEnv = process.env): Promise<string | undefined> {
  if (!insideTmux(env)) return undefined
  try {
    return (await tmux(["display-message", "-p", "-t", env.TMUX_PANE!, "#{session_name}"], tmuxEnv(env))).trim() || undefined
  } catch {
    return undefined
  }
}

/**
 * The episode a session works in: the vessel its active pane is in, else the
 * number its name carries (`episode-339-mia-companion`, `ep140-bosf`) when
 * exactly one visible episode has it.
 */
export function sessionEpisode(session: Pick<TmuxSession, "name" | "path">, rows: readonly EpisodeRow[], root: string): string | undefined {
  const relative = path.relative(root, session.path)
  if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) {
    const folder = relative.split(path.sep)[0]
    if (rows.some((row) => row.name === folder)) return folder
  }
  const number = /^ep(?:isode)?[-_]?0*(\d+)(?:\D|$)/i.exec(session.name)?.[1]
  if (!number) return undefined
  const matches = rows.filter((row) => row.number === Number(number))
  return matches.length === 1 ? matches[0]!.name : undefined
}

/**
 * Open a session in a split beside `pane` (the browser's own, by default),
 * leaving the focus where it is. Returns the split's pane id.
 */
export async function openBeside(
  name: string,
  options: { pane?: string; size?: string; below?: boolean; env?: NodeJS.ProcessEnv } = {},
): Promise<string> {
  if (!SESSION_NAME.test(name)) throw new Error(`The browser opens sessions named with letters, digits and ._:@+- only: ${JSON.stringify(name)}`)
  const env = options.env ?? tmuxEnv()
  const pane = options.pane ?? process.env.TMUX_PANE
  if (!pane) throw new Error("Not inside tmux: there is no pane to split.")
  // More than one argument after the options: tmux runs them as they are, with no shell between.
  const out = await tmux(
    // Beside: to the right of `pane`. Below: under it (a second session on the right).
    ["split-window", options.below ? "-v" : "-h", "-d", "-l", options.size ?? (options.below ? "50%" : "60%"), "-t", pane, "-P", "-F", "#{pane_id}", "env", "-u", "TMUX", "tmux", "attach-session", "-t", `=${name}`],
    env,
  )
  return out.trim()
}

/** How to come back from inside the split, written on its border. The prefix once goes to the outer tmux; twice reaches the session's client. */
export const DETACH_HINT = "prefix prefix d: detach, back to the chronicle"

/** What the browser's window had before the split's border was written, so closing it puts that back ("" when inherited). */
export interface SplitMark {
  windowId: string
  status: string
  format: string
}

/**
 * Write on the split's border which session it shows and how to come back.
 * The text is an option of the split pane; the border is shown on the
 * browser's own window only, and `unmarkSplit` restores that window as it was.
 */
export async function markSplit(paneId: string, session: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<SplitMark> {
  const mark = await markWindow(paneId, env)
  await labelSplit(paneId, session, { env })
  return mark
}

/** Show pane borders on the browser's window, keeping what the window had so `unmarkSplit` restores it. */
export async function markWindow(paneId: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<SplitMark> {
  const windowId = (await tmux(["display-message", "-p", "-t", paneId, "#{window_id}"], env)).trim()
  const own = async (name: string) => (await tmux(["show-options", "-wqv", "-t", windowId, name], env).catch(() => "")).replace(/\n$/, "")
  const mark: SplitMark = { windowId, status: await own("pane-border-status"), format: await own("pane-border-format") }
  await tmux(["set-option", "-w", "-t", windowId, "pane-border-status", "top"], env)
  await tmux(["set-option", "-w", "-t", windowId, "pane-border-format", " #{?@miadi_beside,#{@miadi_beside},#{pane_title}} "], env)
  return mark
}

/**
 * Name a split on its border, with how to come back: the return key when it is
 * bound, and the detach inside it. `returnTo` is the browser's pane, which the
 * return key selects.
 */
export async function labelSplit(
  paneId: string,
  session: string,
  options: { returnTo?: string; returnKey?: string; env?: NodeJS.ProcessEnv } = {},
): Promise<void> {
  const env = options.env ?? tmuxEnv()
  // With a return key, it comes back and the prefix detaches; without one, the detach is the way back.
  const hint = options.returnKey ? `${keyLabel(options.returnKey)}: back to the chronicle · prefix prefix d: detach` : DETACH_HINT
  await tmux(["set-option", "-p", "-t", paneId, "@miadi_beside", `⇆ ${session} · ${hint}`], env)
  if (options.returnTo) await tmux(["set-option", "-p", "-t", paneId, "@miadi_return", options.returnTo], env)
}

/** The key that brings the focus back from a split: `MIADI_CHRONICLE_RETURN_KEY`, `M-s` by default, none when "none". */
export function returnKey(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const key = (env.MIADI_CHRONICLE_RETURN_KEY ?? "M-s").trim()
  return key && key !== "none" && /^[A-Za-z0-9-]{1,20}$/.test(key) ? key : undefined
}

/** `M-s` as people read it: Alt+s. */
export function keyLabel(key: string): string {
  return key.replace(/^M-/, "Alt+").replace(/^C-/, "Ctrl+")
}

const RETURN_MARK = "@miadi_return"

/** What `key` does in tmux's root table, or "" when nothing. `list-keys -T root <key>` prints nothing on 3.7, so the table is read whole. */
async function rootBinding(key: string, env: NodeJS.ProcessEnv): Promise<string> {
  const table = await tmux(["list-keys", "-T", "root"], env).catch(() => "")
  return table.split("\n").find((line) => /^bind-key\s+(?:-r\s+)?-T\s+root\s+(\S+)\s/.exec(line)?.[1] === key) ?? ""
}

/**
 * Bind the return key in tmux's root table, so it works while typing in a
 * split: in a pane that carries `@miadi_return` it selects that pane (the
 * browser's), anywhere else it passes the key on unchanged. A key already bound
 * to something else is left alone. Returns whether the key now returns.
 */
export async function bindReturnKey(key: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<boolean> {
  const bound = await rootBinding(key, env)
  if (bound && !bound.includes(RETURN_MARK)) return false
  await tmux(
    ["bind-key", "-n", key, "if-shell", "-F", `#{${RETURN_MARK}}`, `run-shell -C 'select-pane -t #{${RETURN_MARK}}'`, `send-keys ${key}`],
    env,
  )
  return true
}

/** Remove the return key, unless another split (of this or another browser) still uses it. */
export async function unbindReturnKey(key: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<void> {
  const marks = (await tmux(["list-panes", "-a", "-F", `#{${RETURN_MARK}}`], env).catch(() => "")).split("\n").filter((line) => line.trim())
  if (marks.length) return
  if ((await rootBinding(key, env)).includes(RETURN_MARK)) await tmux(["unbind-key", "-n", key], env).catch(() => {})
}

/** Put the browser's window back as it was before the split's border was written. */
export async function unmarkSplit(mark: SplitMark, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<void> {
  for (const [name, value] of [["pane-border-status", mark.status], ["pane-border-format", mark.format]] as const) {
    const args = value ? ["set-option", "-w", "-t", mark.windowId, name, value] : ["set-option", "-wu", "-t", mark.windowId, name]
    await tmux(args, env).catch(() => {})
  }
}

/** The split is still there. */
export async function paneAlive(paneId: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<boolean> {
  try {
    return (await tmux(["display-message", "-p", "-t", paneId, "#{pane_id}"], env)).trim() === paneId
  } catch {
    return false
  }
}

export async function focusPane(paneId: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<void> {
  await tmux(["select-pane", "-t", paneId], env)
}

/** Close the split: the nested client goes, the session it showed goes on. */
export async function closePane(paneId: string, env: NodeJS.ProcessEnv = tmuxEnv()): Promise<void> {
  await tmux(["kill-pane", "-t", paneId], env).catch(() => {})
}

/** Outside tmux: attach in this terminal until the person detaches. */
export function attachHere(name: string, env: NodeJS.ProcessEnv = tmuxEnv()): { ok: boolean; message?: string } {
  if (!SESSION_NAME.test(name)) return { ok: false, message: `Not a session name the browser opens: ${JSON.stringify(name)}` }
  const result = spawnSync("tmux", ["attach-session", "-t", `=${name}`], { stdio: "inherit", env })
  return result.status === 0 ? { ok: true } : { ok: false, message: result.error?.message ?? `tmux attach ended with ${result.status}` }
}

/** "12s", "4m", "3h", "2d" since the last activity. */
export function idleFor(activity: number, now: number = Date.now() / 1000): string {
  const seconds = Math.max(0, Math.round(now - activity))
  if (seconds < 60) return `${seconds}s`
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`
  if (seconds < 86_400) return `${Math.floor(seconds / 3600)}h`
  return `${Math.floor(seconds / 86_400)}d`
}

export interface SessionRow {
  session: TmuxSession
  /** The episode it works in, when one is known. */
  episode?: string
  /** It works in the episode in focus. */
  here: boolean
  /** It is the browser's own session. */
  own: boolean
}

/** The sessions as the overlay lists them: the episode in focus's first, then the rest, each most recent first. */
export function orderSessions(sessions: readonly TmuxSession[], rows: readonly EpisodeRow[], root: string, focus?: string, own?: string): SessionRow[] {
  const listed = sessions.map((session) => {
    const episode = sessionEpisode(session, rows, root)
    return { session, episode, here: Boolean(focus && episode === focus), own: session.name === own }
  })
  return [...listed.filter((row) => row.here), ...listed.filter((row) => !row.here)]
}
