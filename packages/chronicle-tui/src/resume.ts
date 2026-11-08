/**
 * Where a miadi-chronicle is, and the notes it has not sent, kept on this host
 * so it comes back to them: after `q`, a crash or a reboot, `miadi-chronicle
 * --resume` in the same pane opens the same place with the note in its box.
 *
 * Many instances run at once, each marking its own session's reply, sometimes
 * the same one. None of them ever writes another's file:
 *
 * - `places/<instance>.json`: where one instance is (view, episode, the reply
 *   it marks, the block, the scroll, whether a note is open). An instance is
 *   keyed by where it runs: its tmux pane address (`session:window.pane`,
 *   which a tmux restore gives back), else `herdr`, else this terminal.
 * - `notes/<reply>/<block>.<instance>.json`: one unsent note, written by one
 *   instance on one block of one reply. Every instance reads them all, so a
 *   note being written in another pane shows beside its block, with where.
 * - `replies/<session>.json`: the replies fetched for a session, newest first,
 *   shared by all instances. Each fetch writes a new vessel in the app, so a
 *   reply the agent has not answered since is reused: its marks and the notes
 *   on it stay with it.
 *
 * The words of a note never leave this host from here. Directories are 0700
 * and files 0600, written whole (a temporary file, then a rename).
 */

import { execFile } from "node:child_process"
import crypto from "node:crypto"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import type { ReplyBlock, ReplyVessel } from "./marks.js"

export const STATE_DIR_ENV = "MIADI_CHRONICLE_STATE_DIR"
/** The pane option tide reads to resume what a pane held (`tide agents resume`). */
export const RESUME_NOTE_OPTION = "@miadi-resume"
/** How many replies of a session are kept. */
const KEPT_REPLIES = 5

/** `$MIADI_CHRONICLE_STATE_DIR`, else `$XDG_STATE_HOME/miadi-chronicle`, else `~/.local/state/miadi-chronicle`. */
export function stateDir(env: NodeJS.ProcessEnv = process.env): string {
  const own = env[STATE_DIR_ENV]?.trim()
  if (own) return own
  return path.join(env.XDG_STATE_HOME?.trim() || path.join(os.homedir(), ".local", "state"), "miadi-chronicle")
}

/** Where one miadi-chronicle runs. */
export interface Instance {
  /** The file-safe key its place and its notes are kept under. */
  key: string
  /** Where it runs, as a person reads it: `annotating-t2:0.0`, `herdr`, `this terminal`. */
  where: string
  mux: "tmux" | "herdr" | "terminal"
  /** Its tmux pane id while it runs (`%137`). */
  pane?: string
  pid: number
}

/** A name made safe for a file, with a short digest so two names never meet. */
export function fileKey(text: string): string {
  const readable = text.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[._]+/, "").slice(0, 60) || "x"
  return `${readable}-${crypto.createHash("sha256").update(text).digest("hex").slice(0, 10)}`
}

const tmuxAddress = (pane: string, env: NodeJS.ProcessEnv) =>
  new Promise<string>((resolve) => {
    execFile("tmux", ["display-message", "-p", "-t", pane, "#{session_name}:#{window_index}.#{pane_index}"], { env, timeout: 5_000 }, (error, stdout) =>
      resolve(error ? "" : stdout.trim()),
    )
  })

/** Where this instance runs: its tmux pane's address, else herdr, else this terminal. */
export async function thisInstance(env: NodeJS.ProcessEnv = process.env, address: (pane: string) => Promise<string> = (pane) => tmuxAddress(pane, env)): Promise<Instance> {
  const pid = process.pid
  if (env.TMUX && env.TMUX_PANE) {
    const at = await address(env.TMUX_PANE)
    if (at) return { key: fileKey(`tmux:${at}`), where: at, mux: "tmux", pane: env.TMUX_PANE, pid }
  }
  if (env.HERDR_ENV === "1") return { key: fileKey("herdr"), where: "herdr", mux: "herdr", pid }
  return { key: fileKey("terminal"), where: "this terminal", mux: "terminal", pid }
}

/** The process is still running (a note written by it is being written, not left). */
export function alive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM"
  }
}

function writeWhole(file: string, value: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const temporary = `${file}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(temporary, file)
}

function readJson<T>(file: string): T | null {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as T
  } catch {
    return null
  }
}

// ── places ──────────────────────────────────────────────────────────────────

/** The reply an instance was marking. */
export interface MarksPlace {
  session: string
  pane: string
  doc: string
  selected: number
  scroll?: number
  /** A note was open on the selected block. */
  writing?: boolean
}

export interface Place {
  version: 1
  instance: Instance
  savedAt: string
  view?: string
  episode?: string
  query?: string
  searchMode?: string
  marks?: MarksPlace
}

const placeFile = (dir: string, key: string) => path.join(dir, "places", `${key}.json`)

export function savePlace(dir: string, place: Omit<Place, "version" | "savedAt">): void {
  writeWhole(placeFile(dir, place.instance.key), { version: 1, savedAt: new Date().toISOString(), ...place })
}

export function loadPlace(dir: string, key: string): Place | null {
  const place = readJson<Place>(placeFile(dir, key))
  return place && place.version === 1 && place.instance?.key === key ? place : null
}

// ── replies ─────────────────────────────────────────────────────────────────

export interface SavedReply extends ReplyVessel {
  session: string
  savedAt: string
}

const repliesFile = (dir: string, session: string) => path.join(dir, "replies", `${fileKey(session)}.json`)

/** The replies fetched for a session, newest first. */
export function loadReplies(dir: string, session: string): SavedReply[] {
  const replies = readJson<SavedReply[]>(repliesFile(dir, session))
  return Array.isArray(replies) ? replies.filter((reply) => reply && typeof reply.doc === "string" && Array.isArray(reply.blocks)) : []
}

const sameBlocks = (a: readonly ReplyBlock[], b: readonly ReplyBlock[]) =>
  a.length === b.length && a.every((block, index) => block.index === b[index]!.index && block.kind === b[index]!.kind && block.text === b[index]!.text)

/**
 * The reply to mark, given the one just fetched: the newest kept one when the
 * agent has not answered since (same pane, same blocks), so its marks and the
 * notes on it are still there; else the new one, kept first.
 */
export function rememberReply(dir: string, session: string, fetched: ReplyVessel): { reply: ReplyVessel; reused: boolean } {
  const kept = loadReplies(dir, session)
  const newest = kept[0]
  if (newest && newest.pane === fetched.pane && sameBlocks(newest.blocks, fetched.blocks)) return { reply: newest, reused: true }
  writeWhole(repliesFile(dir, session), [{ ...fetched, session, savedAt: new Date().toISOString() }, ...kept.filter((reply) => reply.doc !== fetched.doc)].slice(0, KEPT_REPLIES))
  return { reply: fetched, reused: false }
}

export function findReply(dir: string, session: string, doc: string): SavedReply | undefined {
  return loadReplies(dir, session).find((reply) => reply.doc === doc)
}

// ── unsent notes ────────────────────────────────────────────────────────────

export interface UnsentNote {
  doc: string
  session: string
  block: number
  text: string
  author?: string
  savedAt: string
  instance: Instance
}

const notesDir = (dir: string, doc: string) => path.join(dir, "notes", fileKey(doc))
const noteFile = (dir: string, doc: string, block: number, key: string) => path.join(notesDir(dir, doc), `${block}.${key}.json`)

export function saveNote(dir: string, note: Omit<UnsentNote, "savedAt">): void {
  writeWhole(noteFile(dir, note.doc, note.block, note.instance.key), { ...note, savedAt: new Date().toISOString() })
}

export function dropNote(dir: string, doc: string, block: number, key: string): void {
  fs.rmSync(noteFile(dir, doc, block, key), { force: true })
}

/** Every unsent note on a reply, from every instance, oldest first. */
export function readNotes(dir: string, doc: string): UnsentNote[] {
  let names: string[]
  try {
    names = fs.readdirSync(notesDir(dir, doc)).filter((name) => name.endsWith(".json"))
  } catch {
    return []
  }
  return names
    .map((name) => readJson<UnsentNote>(path.join(notesDir(dir, doc), name)))
    .filter((note): note is UnsentNote => Boolean(note && note.doc === doc && typeof note.text === "string" && Number.isInteger(note.block) && note.instance?.key))
    .sort((a, b) => a.savedAt.localeCompare(b.savedAt))
}

/** Replies of a session older than `doc` that hold unsent notes, newest first. */
export function earlierWithNotes(dir: string, session: string, doc: string): Array<{ reply: SavedReply; notes: UnsentNote[] }> {
  return loadReplies(dir, session)
    .filter((reply) => reply.doc !== doc)
    .map((reply) => ({ reply, notes: readNotes(dir, reply.doc) }))
    .filter((entry) => entry.notes.length > 0)
}

// ── the pane note tide resumes from ─────────────────────────────────────────

const shellWord = (word: string) => (/^[A-Za-z0-9._:/=@%+-]+$/.test(word) ? word : `'${word.replace(/'/g, `'\\''`)}'`)

/** Arguments that say who reads and from where; the episode, filters and view come back from the place. */
const KEPT_OPTIONS = new Set(["--env", "--url", "--root"])

/** The command that brings this instance back: who reads and from where, then `--resume`. */
export function resumeCommand(argv: readonly string[]): string {
  const kept: string[] = []
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]!
    if (KEPT_OPTIONS.has(arg) && argv[index + 1] !== undefined) kept.push(arg, argv[++index]!)
    else if (arg === "--search" || arg === "--filter") index++
  }
  return ["miadi-chronicle", ...kept, "--resume"].map(shellWord).join(" ")
}

const tmuxSet = (args: string[], env: NodeJS.ProcessEnv) =>
  new Promise<void>((resolve) => {
    execFile("tmux", args, { env, timeout: 5_000 }, () => resolve())
  })

/**
 * Note on the pane how to bring this instance back, for `tide agents resume`
 * after a crash. It carries no `session_id`, so tide's restore never takes it
 * for an agent that exited. A quit removes it: leaving was chosen.
 */
export function noteResume(pane: string, command: string, env: NodeJS.ProcessEnv): Promise<void> {
  return tmuxSet(["set-option", "-p", "-t", pane, RESUME_NOTE_OPTION, JSON.stringify({ kind: "miadi-chronicle", command })], env)
}

export function clearResume(pane: string, env: NodeJS.ProcessEnv): Promise<void> {
  return tmuxSet(["set-option", "-p", "-u", "-t", pane, RESUME_NOTE_OPTION], env)
}
