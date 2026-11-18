/**
 * A drafting space for an episode (`W`): the words of a session not yet started, written with
 * completion, then handed to a `mctgo-<yyMMddHHmm>` tmux session the way `mctdraft` leaves one,
 * typed at its prompt and not sent. tide keeps, versions and labels that line like every other
 * draft, and `mct new` starts its agent with the id chosen here (Episode 548, D5, D7, D9, D10).
 *
 * Tab completes the word being written:
 * - a path on this host: `/…`, `~/…`, `./…`, `../…`, `$NAME/…`;
 * - a Miadi address in the reference-ui grammar: `miadi-…` offers the schemes, then
 *   `miadi-chronicle://` an episode, `miadi-foundation://` a foundation packet, `miadi-circle://`
 *   and `miadi-ceremony://` what the reader sees on the wheel, `miadi-review://` a review the
 *   episode holds, `miadi-tmux://` a tmux session on this host, `miadi-person://` a person of the
 *   factory by the wheel's id (jgwill/Miadi#1058);
 * - `@`: a person of the factory, human or agent, as the wheel names them, then the folders
 *   where the browser runs (`@app/tide`, the form tide reads as a path).
 *
 * The words are kept on this host while they are written (0600, under the browser's state
 * directory) and dropped once they are typed into the session. They never go to the app from here.
 */

import { execFile } from "node:child_process"
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { MiadiApi } from "./api.js"
import type { EpisodeRow } from "./model.js"
import { fileKey } from "./resume.js"
import { tmuxEnv } from "./sessions.js"

/** The schemes a draft may name, from the `@miadi/reference-ui` grammar, with what each names. */
export const DRAFT_SCHEMES: ReadonlyArray<{ scheme: string; names: string }> = [
  { scheme: "miadi-chronicle://", names: "an episode" },
  { scheme: "miadi-foundation://", names: "a foundation packet" },
  { scheme: "miadi-circle://", names: "a talking circle" },
  { scheme: "miadi-ceremony://", names: "a ceremony" },
  { scheme: "miadi-review://", names: "a Miadi review" },
  { scheme: "miadi-tmux://", names: "a tmux session" },
  { scheme: "miadi-person://", names: "a person of the factory" },
  { scheme: "miadi-notebook://", names: "a Deep Diver notebook" },
  { scheme: "miadi-prototype://", names: "a prototype" },
  { scheme: "miadi-tracing://", names: "a trace, a prompt" },
  { scheme: "miadi-capability://", names: "what a repository provides" },
  { scheme: "rise://", names: "a specification" },
]

/** How many candidates a completion offers at most. */
export const MAX_CANDIDATES = 60

export interface DraftCandidate {
  /** What replaces the word being written. Ends in a space when the word is whole, in `/` for a folder. */
  insert: string
  /** What the list shows. */
  label: string
  /** Beside it, dimmed: a title, human or agent. */
  detail?: string
}

/** A person of the factory as the wheel's directory names them. */
export interface DraftPerson {
  name: string
  being: "human" | "agent"
  /** The wheel's node id, the id a `miadi-person://` address carries. */
  id?: string
}

/** Something on the wheel the reader sees, by its id. */
export interface DraftNamed {
  id: string
  label: string
}

/** What completion reads. Every source but the folders is optional and fills in as it arrives. */
export interface DraftSources {
  episodes: readonly EpisodeRow[]
  people?: readonly DraftPerson[]
  circles?: readonly DraftNamed[]
  ceremonies?: readonly DraftNamed[]
  reviews?: readonly DraftNamed[]
  foundations?: readonly string[]
  tmux?: { account: string; host: string; sessions: readonly string[] }
  /** The folder `./`, `../` and `@` paths are read from. */
  cwd: string
  env?: NodeJS.ProcessEnv
  home?: string
}

/** The word being written: what follows the last space, bracket, comma or quote. */
export function wordAtEnd(value: string): string {
  return /[^\s()[\]{},'"]*$/.exec(value)?.[0] ?? ""
}

/** `@` and the name as the wheel holds it, its part in parentheses dropped and spaces as hyphens: `@Ava`, `@Jerry`, `@Miadi-Factory`. */
export function mentionOf(name: string): string {
  const word = name
    .replace(/\([^)]*\)/g, " ")
    .trim()
    .replace(/[^\p{L}\p{N}._-]+/gu, "-")
    .replace(/^-+|-+$/g, "")
  return `@${word || "someone"}`
}

/** The longest start every candidate shares. */
export function sharedStart(inserts: readonly string[]): string {
  if (!inserts.length) return ""
  let end = inserts[0]!.length
  for (const insert of inserts) {
    let at = 0
    while (at < end && at < insert.length && insert[at] === inserts[0]![at]) at += 1
    end = at
  }
  return inserts[0]!.slice(0, end)
}

/** The text with its last word replaced by what was chosen. */
export function applyCandidate(value: string, word: string, insert: string): string {
  return value.slice(0, value.length - word.length) + insert
}

const lower = (text: string) => text.toLowerCase()

function episodes(rest: string, rows: readonly EpisodeRow[]): DraftCandidate[] {
  const query = lower(rest)
  const numeric = /^\d+$/.test(rest)
  return rows
    .filter((row) => {
      if (!rest) return true
      if (numeric) return row.number !== undefined && String(row.number).startsWith(rest)
      return lower(row.title).includes(query) || lower(row.name).includes(query)
    })
    .map((row) => {
      const ref = row.number !== undefined ? String(row.number) : row.name
      return { insert: `miadi-chronicle://${ref} `, label: `miadi-chronicle://${ref}`, detail: row.title }
    })
}

function named(scheme: string, rest: string, items: readonly DraftNamed[] | undefined): DraftCandidate[] {
  const query = lower(rest)
  return (items ?? [])
    .filter((item) => !rest || lower(item.id).startsWith(query) || lower(item.label).includes(query))
    .map((item) => ({ insert: `${scheme}${item.id} `, label: `${scheme}${item.id}`, detail: item.label }))
}

function addresses(scheme: string, rest: string, sources: DraftSources): DraftCandidate[] {
  switch (scheme) {
    case "miadi-chronicle://":
      return episodes(rest, sources.episodes)
    case "miadi-foundation://":
      return (sources.foundations ?? [])
        .filter((slug) => slug.startsWith(rest))
        .map((slug) => ({ insert: `${scheme}${slug} `, label: `${scheme}${slug}` }))
    case "miadi-circle://":
      return named(scheme, rest, sources.circles)
    case "miadi-ceremony://":
      return named(scheme, rest, sources.ceremonies)
    case "miadi-review://":
      return named(scheme, rest, sources.reviews)
    case "miadi-person://": {
      const query = lower(rest)
      return (sources.people ?? [])
        .filter((person) => person.id && (!rest || person.id.startsWith(query) || lower(person.name).includes(query)))
        .map((person) => ({ insert: `${scheme}${person.id} `, label: `${scheme}${person.id}`, detail: `${person.name} · ${person.being}` }))
    }
    case "miadi-tmux://": {
      if (!sources.tmux) return []
      const { account, host } = sources.tmux
      const query = lower(rest)
      return sources.tmux.sessions
        .map((session) => `${account}@${host}:${session}`)
        .filter((address) => !rest || lower(address).startsWith(query) || lower(address.slice(address.indexOf(":") + 1)).includes(query))
        .map((address) => ({ insert: `${scheme}${address} `, label: `${scheme}${address}` }))
    }
    default:
      return []
  }
}

function people(query: string, list: readonly DraftPerson[] | undefined): DraftCandidate[] {
  const q = lower(query)
  return (list ?? [])
    .filter((person) => !q || lower(mentionOf(person.name)).startsWith(`@${q}`) || lower(person.name).includes(q))
    .map((person) => ({ insert: `${mentionOf(person.name)} `, label: mentionOf(person.name), detail: `${person.name} · ${person.being}` }))
}

/** Where a written folder is on this host, or null when the word names none. */
function folderOf(written: string, sources: DraftSources, relative: boolean): string | null {
  const home = sources.home ?? os.homedir()
  const env = sources.env ?? process.env
  if (relative) return path.resolve(sources.cwd, written || ".")
  if (written.startsWith("~/")) return path.join(home, written.slice(2))
  if (written.startsWith("$")) {
    const match = /^\$(\w+)(\/.*)?$/.exec(written)
    const value = match ? env[match[1]!]?.trim() : undefined
    return value ? path.join(value, match![2] ?? "") : null
  }
  if (written.startsWith("/")) return written
  if (written.startsWith("./") || written.startsWith("../")) return path.resolve(sources.cwd, written)
  return null
}

function isFolder(dir: string, entry: fs.Dirent): boolean {
  if (entry.isDirectory()) return true
  if (!entry.isSymbolicLink()) return false
  try {
    return fs.statSync(path.join(dir, entry.name)).isDirectory()
  } catch {
    return false
  }
}

/** The folders and files a path word may continue with; `prefix` is `@` for the form tide reads as a path. */
function paths(word: string, sources: DraftSources, prefix: "" | "@"): DraftCandidate[] {
  const relative = prefix === "@"
  if (!relative) {
    if (word === "~") return [{ insert: "~/", label: "~/" }]
    if (word === "." || word === "..") return [{ insert: `${word}/`, label: `${word}/` }]
    if (/^\$\w*$/.test(word)) {
      // `$NAME` alone: the variables whose value is a folder.
      const env = sources.env ?? process.env
      return Object.entries(env)
        .filter(([key, value]) => key.startsWith(word.slice(1)) && value && path.isAbsolute(value) && safeIsDir(value))
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, value]) => ({ insert: `$${key}/`, label: `$${key}/`, detail: value }))
    }
  }
  const slash = word.lastIndexOf("/")
  const written = slash >= 0 ? word.slice(0, slash + 1) : ""
  const partial = word.slice(slash + 1)
  const dir = folderOf(written, sources, relative)
  if (!dir) return []
  let entries: fs.Dirent[]
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return []
  }
  return entries
    .filter((entry) => entry.name.startsWith(partial) && (partial.startsWith(".") || !entry.name.startsWith(".")))
    .map((entry) => ({ entry, folder: isFolder(dir, entry) }))
    .sort((a, b) => Number(b.folder) - Number(a.folder) || a.entry.name.localeCompare(b.entry.name))
    .map(({ entry, folder }) => {
      const whole = `${prefix}${written}${entry.name}`
      return folder ? { insert: `${whole}/`, label: `${whole}/` } : { insert: `${whole} `, label: whole }
    })
}

function safeIsDir(value: string): boolean {
  try {
    return fs.statSync(value).isDirectory()
  } catch {
    return false
  }
}

/** What the word being written may become, nearest first. Empty when nothing completes it. */
export function completeWord(word: string, sources: DraftSources): DraftCandidate[] {
  return candidatesFor(word, sources).slice(0, MAX_CANDIDATES)
}

function candidatesFor(word: string, sources: DraftSources): DraftCandidate[] {
  if (word.startsWith("@")) return [...people(word.slice(1), sources.people), ...paths(word.slice(1), sources, "@")]
  // `miadi-chronicle:548` as people type it: the address is written with `//`.
  const typed = /^(miadi-[a-z]+|rise):(?!\/\/)/i.test(word) ? word.replace(":", "://") : word
  const scheme = DRAFT_SCHEMES.find((s) => lower(typed).startsWith(s.scheme))
  if (scheme) return addresses(scheme.scheme, typed.slice(scheme.scheme.length), sources)
  const start = lower(word)
  if (start.length >= 2 && (start.startsWith("miadi") || "miadi-".startsWith(start) || "rise:".startsWith(start) || start.startsWith("rise"))) {
    return DRAFT_SCHEMES.filter((s) => s.scheme.startsWith(start)).map((s) => ({ insert: s.scheme, label: s.scheme, detail: s.names }))
  }
  return paths(word, sources, "")
}

// ── the sources ─────────────────────────────────────────────────────────────

/** The people the wheel's directory shows any signed-in reader (`GET /api/identity/people`), active ones only. */
export async function loadPeople(api: MiadiApi): Promise<DraftPerson[]> {
  const answer = await api.get<{ people?: Array<{ id?: string; name?: string; being?: string; status?: string }> }>("/api/identity/people?status=active&limit=1000")
  return (answer.people ?? [])
    .filter((person) => typeof person.name === "string" && person.name.trim() && person.status !== "deactivated")
    .map((person) => ({
      name: person.name!.trim(),
      being: person.being === "agent" ? ("agent" as const) : ("human" as const),
      ...(typeof person.id === "string" && /^node:[a-z]+:\d+:[a-z0-9]+$/.test(person.id) ? { id: person.id } : {}),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** The foundation packets on this host: `MIADI_FOUNDATIONS_ROOT`, else `$MIADI_SRC/foundations`. */
export function foundationSlugs(env: NodeJS.ProcessEnv = process.env): string[] {
  const root = env.MIADI_FOUNDATIONS_ROOT?.trim() || (env.MIADI_SRC?.trim() ? path.join(env.MIADI_SRC.trim(), "foundations") : "")
  if (!root) return []
  try {
    return fs
      .readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && !entry.name.startsWith(".") && !entry.name.startsWith("_"))
      .map((entry) => entry.name)
      .sort()
  } catch {
    return []
  }
}

/** The reviews an episode holds (`reviews:` in its `episode.yaml`), read line by line: their id and title. */
export function episodeReviews(manifest: string): DraftNamed[] {
  const found: DraftNamed[] = []
  let inReviews = false
  let current: DraftNamed | null = null
  for (const line of manifest.split("\n")) {
    if (/^\S/.test(line)) {
      inReviews = /^reviews:\s*$/.test(line)
      current = null
      continue
    }
    if (!inReviews) continue
    const id = /^\s*-\s+id:\s*['"]?([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/.exec(line)
    if (id) {
      current = { id: id[1]!, label: "" }
      found.push(current)
      continue
    }
    const title = /^\s+title:\s*(.+)$/.exec(line)
    if (title && current && !current.label) current.label = title[1]!.trim().replace(/^['"]|['"]$/g, "")
  }
  return found.map((review) => ({ id: review.id, label: review.label || "a Miadi review" }))
}

// ── the words kept while they are written ───────────────────────────────────

const keptFile = (dir: string, episode: string, instance: string) => path.join(dir, "drafts", `${fileKey(episode)}.${instance}.json`)

/** Keep the words of a draft for an episode, written by one browser; empty words drop them. */
export function keepDraft(dir: string, episode: string, instance: string, text: string): void {
  const file = keptFile(dir, episode, instance)
  if (!text.trim()) return void fs.rmSync(file, { force: true })
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify({ episode, text, savedAt: new Date().toISOString() }, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(temporary, file)
}

/** The words this browser kept for the episode, if any. */
export function keptDraft(dir: string, episode: string, instance: string): string | undefined {
  try {
    const kept = JSON.parse(fs.readFileSync(keptFile(dir, episode, instance), "utf8")) as { text?: unknown }
    return typeof kept.text === "string" && kept.text.trim() ? kept.text : undefined
  } catch {
    return undefined
  }
}

export function dropDraft(dir: string, episode: string, instance: string): void {
  fs.rmSync(keptFile(dir, episode, instance), { force: true })
}

// ── the line and the session it is typed in ─────────────────────────────────

/** Text in single quotes for a shell: a quote inside is closed, escaped and reopened, so it never stays open. */
export function shellQuote(text: string): string {
  return `'${text.replace(/'/g, `'\\''`)}'`
}

/** The line `mctdraft` leaves a person to finish: `mctgo <team> <session> '<words>'`. */
export function mctgoLine(team: string, session: string, text: string): string {
  return `mctgo ${team} ${session} ${shellQuote(text.trim())}`
}

/** The tmux session a draft is typed in: `mctgo-<yyMMddHHmm>`, the name tide reads as a draft's own. */
export function draftSessionName(minute: string): string {
  return `mctgo-${minute}`
}

export type TmuxRun = (args: string[]) => Promise<string>

const realTmux =
  (env: NodeJS.ProcessEnv): TmuxRun =>
  (args) =>
    new Promise((resolve, reject) => {
      execFile("tmux", args, { env, timeout: 10_000, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
        if (error) reject(new Error(String(stderr || error.message).trim()))
        else resolve(stdout)
      })
    })

export interface ParkedDraft {
  /** The tmux session that holds the line. */
  session: string
  /** The agent's session id, chosen now (`MIADI_DRAFT_SESSION_ID`, D7). */
  id: string
  line: string
}

/**
 * Open `mctgo-<minute>` in `cwd` with the agent's id in its environment, wait for its shell's
 * prompt, and type the line without Enter: what `mctdraft` does, with the words already written.
 * An existing session of that name is never touched.
 */
export async function parkDraft(options: {
  team: string
  session: string
  text: string
  cwd: string
  minute: string
  /** How long the shell may take to show its prompt (a banner, conda). */
  waitMs?: number
  run?: TmuxRun
  sleep?: (ms: number) => Promise<void>
}): Promise<ParkedDraft> {
  const run = options.run ?? realTmux(tmuxEnv())
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)))
  const session = draftSessionName(options.minute)
  const exists = await run(["has-session", "-t", `=${session}`]).then(
    () => true,
    () => false,
  )
  if (exists) throw new Error(`${session} already holds a draft, so this minute is taken. In a minute, y types this one there; your words stay here.`)
  const id = crypto.randomUUID()
  const line = mctgoLine(options.team, options.session, options.text)
  await run(["new-session", "-d", "-s", session, "-c", options.cwd, "-e", `MIADI_DRAFT_SESSION_ID=${id}`])
  const waitMs = options.waitMs ?? 30_000
  for (let waited = 0; ; waited += 250) {
    const screen = await run(["capture-pane", "-p", "-t", `=${session}:`]).catch(() => "")
    const last = screen.split("\n").filter((row) => row.trim()).at(-1) ?? ""
    if (/[$#] ?$/.test(last)) break
    if (waited >= waitMs) throw new Error(`${session} is open, but its shell showed no prompt in ${Math.round(waitMs / 1000)} s, so nothing was typed in it. Your words stay here.`)
    await sleep(250)
  }
  await run(["send-keys", "-t", `=${session}:`, "-l", line])
  return { session, id, line }
}
