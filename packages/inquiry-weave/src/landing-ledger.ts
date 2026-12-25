/**
 * What a checkout's landings keep between processes: who is landing now, and what
 * is still owed (jgwill/Miadi#1229).
 *
 * The Chronicle is one checkout that the app, the phone service, the companions'
 * scripts and the MCP servers all write in, from two accounts. Both records live in
 * the checkout's own git folder, so every one of them sees the same state, a clone
 * starts with none, and nothing here can ever be committed:
 *
 *   <git dir>/miadi-landing/lock           one landing at a time, whatever the process
 *   <git dir>/miadi-landing/owed/<id>.json the files a door wrote and has not landed
 *
 * An owed record is written before the landing starts and removed once its files are
 * committed and pushed. So a door that fails, or a process that dies, leaves the
 * names of its files behind, and the next landing takes them.
 */

import { chmod, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises"
import { hostname } from "node:os"
import { join } from "node:path"

export const LANDING_DIR = "miadi-landing"
const LOCK_FILE = "lock"
const OWED_DIR = "owed"
const OWED_SCHEMA = "miadi.landing-owed.v1"
const OWED_ID = /^[0-9TZ-]+-[a-z0-9]+-[a-z0-9]+$/

/** How long a landing waits for another one before it says so. */
export const LOCK_WAIT_MS = 120_000
/** A lock older than this is taken over even when its process still runs: no landing lasts this long. */
export const LOCK_STALE_MS = 10 * 60_000
/** A lock whose holder cannot be read yet: it was created and its content is being written. */
const LOCK_UNREAD_MS = 10_000
const LOCK_POLL_MS = 100

export interface LockHolder {
  pid: number
  host: string
  at: string
}

export class LandingBusyError extends Error {
  readonly code = "landing_busy"
  constructor(
    readonly holder: LockHolder | null,
    waitedMs: number,
  ) {
    super(
      holder
        ? `another landing has held the chronicle since ${holder.at} (process ${holder.pid} on ${holder.host}); waited ${Math.round(waitedMs / 1000)} s`
        : `another landing has held the chronicle; waited ${Math.round(waitedMs / 1000)} s`,
    )
    this.name = "LandingBusyError"
  }
}

/** Two accounts land in one checkout: a folder made here is its group's to write in, whatever this account's umask is. */
async function sharedDir(dir: string): Promise<void> {
  if (await mkdir(dir, { recursive: true })) await chmod(dir, 0o2775)
}

const codeOf = (error: unknown) => (error as NodeJS.ErrnoException)?.code
const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Runs on this host now. Another account's process answers EPERM, which means it runs. */
function runs(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return codeOf(error) === "EPERM"
  }
}

interface SeenLock {
  holder: LockHolder | null
  stale: boolean
}

async function seeLock(file: string, staleMs: number): Promise<SeenLock | null> {
  let raw: string
  let age: number
  try {
    raw = await readFile(file, "utf8")
    age = Date.now() - (await stat(file)).mtimeMs
  } catch (error) {
    if (codeOf(error) === "ENOENT") return null
    throw error
  }
  let holder: LockHolder | null = null
  try {
    const value = JSON.parse(raw) as LockHolder
    if (Number.isInteger(value?.pid) && typeof value.host === "string") holder = value
  } catch {
    // Being written now, or damaged: only its age decides.
  }
  if (!holder) return { holder, stale: age > LOCK_UNREAD_MS }
  return { holder, stale: age > staleMs || (holder.host === hostname() && !runs(holder.pid)) }
}

/** Creates the file only when it is not there. False when another process has it. */
async function createOnly(file: string, content: string): Promise<boolean> {
  let handle: Awaited<ReturnType<typeof open>>
  try {
    handle = await open(file, "wx", 0o664)
  } catch (error) {
    if (codeOf(error) === "EEXIST") return false
    throw error
  }
  try {
    await handle.chmod(0o664)
    await handle.writeFile(content)
  } finally {
    await handle.close()
  }
  return true
}

/**
 * Removes a lock left by a process that is gone. Only one process does it at a time, and it looks
 * again once it is alone: the lock it judged may have been replaced by a landing that is running.
 */
async function removeStaleLock(file: string, staleMs: number): Promise<void> {
  const breaking = `${file}.breaking`
  if (!(await createOnly(breaking, `${process.pid}\n`))) {
    const age = await stat(breaking).then((s) => Date.now() - s.mtimeMs).catch(() => 0)
    if (age > LOCK_UNREAD_MS) await rm(breaking, { force: true })
    return
  }
  try {
    if ((await seeLock(file, staleMs))?.stale) await rm(file, { force: true })
  } finally {
    await rm(breaking, { force: true })
  }
}

/** Takes the checkout's landing lock and answers how to give it back. Throws LandingBusyError when it stays held. */
export async function takeLandingLock(
  gitDir: string,
  options: { waitMs?: number; staleMs?: number } = {},
): Promise<() => Promise<void>> {
  const waitMs = options.waitMs ?? LOCK_WAIT_MS
  const staleMs = options.staleMs ?? LOCK_STALE_MS
  const dir = join(gitDir, LANDING_DIR)
  await sharedDir(dir)
  const file = join(dir, LOCK_FILE)
  const mine = `${JSON.stringify({ pid: process.pid, host: hostname(), at: new Date().toISOString(), token: Math.random().toString(36).slice(2) })}\n`
  const started = Date.now()
  for (;;) {
    if (await createOnly(file, mine)) {
      return async () => {
        // Given back only when it is still this landing's: after a takeover it belongs to another.
        if ((await readFile(file, "utf8").catch(() => "")) === mine) await rm(file, { force: true })
      }
    }
    const seen = await seeLock(file, staleMs)
    if (seen?.stale) await removeStaleLock(file, staleMs)
    else if (seen && Date.now() - started >= waitMs) throw new LandingBusyError(seen.holder, waitMs)
    await pause(LOCK_POLL_MS + Math.floor(Math.random() * LOCK_POLL_MS))
  }
}

/** Who is landing now, or null. */
export async function landingNow(gitDir: string): Promise<LockHolder | null> {
  const seen = await seeLock(join(gitDir, LANDING_DIR, LOCK_FILE), LOCK_STALE_MS).catch(() => null)
  return seen && !seen.stale ? seen.holder : null
}

// ── What is owed ────────────────────────────────────────────────────────────

export interface OwedLanding {
  schema: typeof OWED_SCHEMA
  id: string
  /** When the door wrote the files. */
  at: string
  /** The door that wrote them, as a person can recognize it: a route, a service, a command. */
  door: string
  /** Who the door wrote them for, when it knows. */
  by?: string
  /** Paths from the checkout's root. */
  paths: string[]
  subject: string
  body: string
  /** False when the door asked for a commit without a push. */
  push?: boolean
  tries: number
  /** What the last try said. */
  last?: { at: string; observed: string }
}

export type OwedInput = Pick<OwedLanding, "door" | "paths" | "subject" | "body"> & Partial<Pick<OwedLanding, "by" | "push">>

/** A path of this checkout, written from its root: never absolute, never climbing, never git's own folder. */
export function isCheckoutPath(path: unknown): path is string {
  if (typeof path !== "string" || !path || path.startsWith("/") || path.includes("\0")) return false
  const parts = path.split("/")
  return !parts.includes("..") && parts[0] !== ".git"
}

const owedDir = (gitDir: string) => join(gitDir, LANDING_DIR, OWED_DIR)

async function writeOwed(gitDir: string, record: OwedLanding): Promise<void> {
  const file = join(owedDir(gitDir), `${record.id}.json`)
  const temporary = `${file}.${process.pid}.tmp`
  await writeFile(temporary, `${JSON.stringify(record, null, 2)}\n`, { encoding: "utf8" })
  await chmod(temporary, 0o664)
  await rename(temporary, file)
}

/** Writes down what a door wrote, before anything tries to land it. */
export async function keepOwed(gitDir: string, input: OwedInput): Promise<OwedLanding> {
  await sharedDir(join(gitDir, LANDING_DIR))
  await sharedDir(owedDir(gitDir))
  const at = new Date().toISOString()
  const record: OwedLanding = {
    schema: OWED_SCHEMA,
    id: `${at.replace(/[:.]/g, "-")}-${process.pid.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    at,
    door: input.door,
    ...(input.by ? { by: input.by } : {}),
    paths: [...new Set(input.paths)],
    subject: input.subject,
    body: input.body,
    ...(input.push === false ? { push: false } : {}),
    tries: 0,
  }
  await writeOwed(gitDir, record)
  return record
}

/** Every owed landing of this checkout, the oldest first. A record that does not read is left out. */
export async function listOwed(gitDir: string): Promise<OwedLanding[]> {
  const names = await readdir(owedDir(gitDir)).catch(() => [] as string[])
  const out: OwedLanding[] = []
  for (const name of names.filter((n) => n.endsWith(".json")).sort()) {
    try {
      const value = JSON.parse(await readFile(join(owedDir(gitDir), name), "utf8")) as OwedLanding
      if (value?.schema !== OWED_SCHEMA || `${value.id}.json` !== name || !OWED_ID.test(value.id)) continue
      if (!Array.isArray(value.paths) || !value.paths.length || !value.paths.every(isCheckoutPath)) continue
      if (typeof value.subject !== "string" || typeof value.body !== "string") continue
      out.push(value)
    } catch {
      // Removed by the landing that settled it, or not readable from this account.
    }
  }
  return out
}

/** Keeps what the last try said. Nothing is written for a record another landing settled meanwhile. */
export async function noteOwed(gitDir: string, record: OwedLanding, observed: string): Promise<void> {
  const file = join(owedDir(gitDir), `${record.id}.json`)
  if (!(await stat(file).catch(() => null))) return
  await writeOwed(gitDir, { ...record, tries: record.tries + 1, last: { at: new Date().toISOString(), observed: observed.replace(/\s+/g, " ").trim().slice(0, 1000) } })
}

export async function settleOwed(gitDir: string, record: Pick<OwedLanding, "id">): Promise<void> {
  if (OWED_ID.test(record.id)) await rm(join(owedDir(gitDir), `${record.id}.json`), { force: true })
}
