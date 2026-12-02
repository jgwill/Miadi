/**
 * The folders a new session is offered to start in, for the cockpit's New session part
 * (jgwill/Miadi#1022). Guillaume, 2026-11-14: "There's also the folder that we choose. I think the
 * pre-filling of the contextual repositories, or there really is something there for choosing from
 * which folder to start the session."
 *
 * A place is a folder with what makes it a likely one for a team: it is the team's own
 * (teams.json), a session of the team works there now, or sessions of the team started there
 * before (the binding line, `terminal_bindings.jsonl`). Each is named by the repository it is a
 * checkout of, read from the folder's own git config.
 *
 * `rankPlaces` and its types are pure. What reads the disk is below them, and the page imports
 * the types alone.
 */

import fs from "node:fs"
import os from "node:os"
import path from "node:path"

export interface StartPlace {
  folder: string
  /** `owner/name` of the checkout the folder is in, or null when it is in none or its checkout names no origin. */
  repository: string | null
  /** Where the folder is inside its checkout: "" at its root, a path below it, null when it is in none. */
  within: string | null
  /** The team names it in its own list. */
  own: boolean
  /** Sessions of the team that work there now. */
  live: number
  /** Sessions of the team that started there, by the binding line. */
  started: number
  /** The day the last of them started, `yyyy-mm-dd`, or null. */
  last: string | null
  /** The checkout this app runs from. */
  checkout: boolean
}

export interface PlaceHistory {
  started: number
  /** ISO time of the last start. */
  last: string
}

export const PLACES_MAX = 12

/**
 * The places of one team, the likeliest first: its own folders in their order, then where it
 * works now, then where it started before (the latest first), then the app's checkout. A folder
 * appears once. The first place is what the form is filled with, so it is one of the team's own
 * or the checkout, never a folder known from a session alone: a session may sit in a home
 * directory, and the agent starts there with permissions bypassed.
 */
export function rankPlaces(input: {
  own: readonly string[]
  live: readonly string[]
  history: ReadonlyMap<string, PlaceHistory> | Record<string, PlaceHistory>
  checkout?: string | null
  checkoutOf?: (folder: string) => { repository: string | null; within: string } | null
  max?: number
}): StartPlace[] {
  const history = input.history instanceof Map ? input.history : new Map(Object.entries(input.history))
  const liveCount = new Map<string, number>()
  for (const folder of input.live) liveCount.set(folder, (liveCount.get(folder) ?? 0) + 1)
  const seen = new Set<string>()
  const place = (folder: string): StartPlace => {
    const was = history.get(folder)
    const inside = input.checkoutOf?.(folder) ?? null
    return {
      folder,
      repository: inside?.repository ?? null,
      within: inside ? inside.within : null,
      own: input.own.includes(folder),
      live: liveCount.get(folder) ?? 0,
      started: was?.started ?? 0,
      last: was?.last ? was.last.slice(0, 10) : null,
      checkout: Boolean(input.checkout) && folder === input.checkout,
    }
  }
  const out: StartPlace[] = []
  const add = (folder: string) => {
    if (!folder || seen.has(folder)) return
    seen.add(folder)
    out.push(place(folder))
  }
  for (const folder of input.own) add(folder)
  // With no folder of its own, a team starts in the checkout, as before.
  if (input.own.length === 0 && input.checkout) add(input.checkout)
  for (const folder of [...liveCount.keys()].sort((a, b) => liveCount.get(b)! - liveCount.get(a)!)) add(folder)
  const before = [...history.entries()].sort((a, b) => b[1].last.localeCompare(a[1].last) || b[1].started - a[1].started)
  for (const [folder] of before) add(folder)
  if (input.checkout) add(input.checkout)
  return out.slice(0, input.max ?? PLACES_MAX)
}

// ── What reads the disk ──────────────────────────────────────────────────────

/** The binding line, as the hooks and `mct` resolve it. */
export function bindingsFile(env: NodeJS.ProcessEnv = process.env): string {
  for (const name of ["CLAUDE_SESSIONDATA_ROOT", "MIADI_SESSION_DIR", "MIADI_SESSIONDATA_ROOT", "SESSION_DATA_ROOT"]) {
    const value = env[name]?.trim()
    if (value) return path.join(value, "data", "terminal_bindings.jsonl")
  }
  return "/src/_sessiondata/data/terminal_bindings.jsonl"
}

/** A folder as one name: through its symbolic links when it exists, without a trailing slash. Null when it is not a folder. */
export function realFolder(folder: string): string | null {
  try {
    const real = fs.realpathSync(folder)
    return fs.statSync(real).isDirectory() ? real : null
  } catch {
    return null
  }
}

let historyCache: { key: string; byTeam: Map<string, Map<string, PlaceHistory>> } | null = null

/**
 * Where each team's sessions started, by the binding line: per team id, per folder that still
 * exists, how many started there and when the last did. The home directory and the root are left
 * out: they are where a session lands by default, not a place a team works in. Read again only
 * when the file changed. A file that cannot be read gives no history.
 */
export function teamHistory(file: string = bindingsFile(), home: string = os.homedir()): Map<string, Map<string, PlaceHistory>> {
  let stat: fs.Stats
  try {
    stat = fs.statSync(/*turbopackIgnore: true*/ file)
  } catch {
    return new Map()
  }
  const key = `${file}:${stat.mtimeMs}:${stat.size}`
  if (historyCache?.key === key) return historyCache.byTeam
  const raw = new Map<string, Map<string, PlaceHistory>>()
  let text = ""
  try {
    text = fs.readFileSync(/*turbopackIgnore: true*/ file, "utf8")
  } catch {
    return new Map()
  }
  for (const line of text.split("\n")) {
    // A cheap test first: most of a line is the agent's command line.
    if (!line.includes('"team"') || !line.includes('"cwd"')) continue
    let row: { at?: unknown; cwd?: unknown; team?: { id?: unknown } }
    try {
      row = JSON.parse(line)
    } catch {
      continue
    }
    const team = typeof row.team?.id === "string" ? row.team.id : ""
    const cwd = typeof row.cwd === "string" ? row.cwd : ""
    const at = typeof row.at === "string" ? row.at : ""
    if (!team || !cwd.startsWith("/") || !at) continue
    const folders = raw.get(team) ?? new Map<string, PlaceHistory>()
    const was = folders.get(cwd)
    folders.set(cwd, { started: (was?.started ?? 0) + 1, last: was && was.last > at ? was.last : at })
    raw.set(team, folders)
  }
  const realHome = realFolder(home)
  const resolved = new Map<string, string | null>()
  const byTeam = new Map<string, Map<string, PlaceHistory>>()
  for (const [team, folders] of raw) {
    const kept = new Map<string, PlaceHistory>()
    for (const [cwd, was] of folders) {
      if (!resolved.has(cwd)) resolved.set(cwd, realFolder(cwd))
      const real = resolved.get(cwd)
      if (!real || real === "/" || real === realHome) continue
      const merged = kept.get(real)
      kept.set(real, merged ? { started: merged.started + was.started, last: merged.last > was.last ? merged.last : was.last } : was)
    }
    byTeam.set(team, kept)
  }
  historyCache = { key, byTeam }
  return byTeam
}

const checkoutCache = new Map<string, { at: number; found: { repository: string | null; within: string } | null }>()

/** `owner/name` from a remote's URL: git@host:owner/name.git, https://host/owner/name, ssh://user@host:/srv/git/owner/name.git. */
export function repositoryOfUrl(url: string): string | null {
  const m = /([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/.exec(url.trim())
  return m ? `${m[1]}/${m[2]}` : null
}

/**
 * The checkout a folder is in: the repository its `origin` remote names, and where the folder is
 * inside it ("" at its root). Read from the git config of the nearest folder that has one, so no
 * process is started per folder. Null when the folder is in no checkout. Kept for a minute.
 */
export function checkoutOf(folder: string, now: number = Date.now()): { repository: string | null; within: string } | null {
  const cached = checkoutCache.get(folder)
  if (cached && now - cached.at < 60_000) return cached.found
  let found: { repository: string | null; within: string } | null = null
  try {
    let at = folder
    for (let depth = 0; depth < 40; depth++) {
      const dotGit = path.join(at, ".git")
      let config: string | null = null
      try {
        const stat = fs.statSync(dotGit)
        if (stat.isDirectory()) config = path.join(dotGit, "config")
        else {
          // A worktree or a submodule: `.git` is a file naming its git folder, whose `commondir` names the shared one.
          const gitdir = /^gitdir:\s*(.+)$/m.exec(fs.readFileSync(dotGit, "utf8"))?.[1]?.trim()
          if (gitdir) {
            const own = path.resolve(at, gitdir)
            let common = own
            try {
              common = path.resolve(own, fs.readFileSync(path.join(own, "commondir"), "utf8").trim())
            } catch {}
            config = path.join(common, "config")
          }
        }
      } catch {}
      if (config) {
        const origin = /\[remote "origin"\][^[]*?^\s*url\s*=\s*(.+)$/m.exec(fs.readFileSync(config, "utf8"))?.[1]
        found = { repository: origin ? repositoryOfUrl(origin) : null, within: path.relative(at, folder) }
        break
      }
      const up = path.dirname(at)
      if (up === at) break
      at = up
    }
  } catch {
    found = null
  }
  checkoutCache.set(folder, { at: now, found })
  return found
}

/** The repository a folder is a checkout of, or null. */
export function repositoryOf(folder: string, now: number = Date.now()): string | null {
  return checkoutOf(folder, now)?.repository ?? null
}

/**
 * The places of one team on this host. `history` is given only to a viewer who may write: a
 * session's folder stays on the host for anyone else (jgwill/Miadi#769, A5).
 */
export function teamPlaces(team: { id: string; folders: readonly string[] }, live: readonly string[], opts: { history?: Map<string, Map<string, PlaceHistory>>; checkout?: string } = {}): StartPlace[] {
  const real = (folders: readonly string[]) => folders.map((f) => realFolder(f)).filter((f): f is string => f !== null)
  return rankPlaces({
    own: real(team.folders),
    live: real(live),
    history: opts.history?.get(team.id) ?? new Map(),
    checkout: opts.checkout ? realFolder(opts.checkout) : null,
    checkoutOf,
  })
}
