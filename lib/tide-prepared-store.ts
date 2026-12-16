/**
 * Where prepared sessions are kept (jgwill/Miadi#1022): one JSON file per record and a ledger of
 * what was done to each, in a folder of the factory that no other account reads.
 *
 *   <dir>/<id>.json     the record, its first prompt included (mode 600)
 *   <dir>/ledger.jsonl  one line per record prepared, started or withdrawn: who, when, which
 *                       team and session. Never a prompt.
 *
 * `<dir>` is `MIADI_TIDE_PREPARED_DIR`, else `prepared-sessions` in the factory's data folder
 * (`MIADI_FACTORY_DIR`, default /srv/miadi/factory). A record holds a person's words for an agent,
 * so the folder is a private store: it must sit outside every root the /v viewer serves, and
 * every read and write here refuses a folder that does not. scripts/ops/miadi-doctor.mjs reports
 * the same rule for the host.
 */

import { randomBytes } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { PREPARED_ID, type PreparedActor, type PreparedInput, type PreparedSession } from "./tide-prepared"

export const PREPARED_LEDGER = "ledger.jsonl"

export class PreparedStoreError extends Error {}

export function preparedDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_TIDE_PREPARED_DIR?.trim() || path.join(env.MIADI_FACTORY_DIR?.trim() || "/srv/miadi/factory", "prepared-sessions")
}

/** The roots the /v viewer serves, as app/v/file-loader.ts reads them. */
export function viewRoots(env: NodeJS.ProcessEnv = process.env, cwd: string = process.cwd()): string[] {
  const override = env.MIADI_VIEW_ROOTS
  if (override && override.trim()) return override.split(":").map((r) => r.trim()).filter(Boolean)
  const roots = [cwd]
  const inquiry = env.MIADI_INQUIRY_ROOT || env.INQUIRY_ROOT
  if (inquiry && inquiry.startsWith("/")) roots.push(inquiry)
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(cwd, "config", "view-roots.json"), "utf8")) as { roots?: { path?: unknown }[] }
    for (const entry of parsed.roots ?? []) if (typeof entry?.path === "string" && entry.path.startsWith("/")) roots.push(entry.path)
  } catch {
    // No list: the viewer serves the checkout alone.
  }
  return roots
}

/** A path through its symbolic links. One that does not exist yet is resolved from its nearest folder that does. */
function real(target: string): string {
  let at = path.resolve(target)
  const rest: string[] = []
  for (;;) {
    try {
      return path.join(fs.realpathSync(at), ...rest)
    } catch {
      const up = path.dirname(at)
      if (up === at) return path.resolve(target)
      rest.unshift(path.basename(at))
      at = up
    }
  }
}

/** The view roots `dir` is in or below. A private store has none. */
export function viewRootsHolding(dir: string, roots: readonly string[]): string[] {
  const here = real(dir)
  return roots.filter((root) => {
    const rel = path.relative(real(root), here)
    return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel))
  })
}

function privateDir(dir: string, roots: readonly string[] = viewRoots()): string {
  const under = viewRootsHolding(dir, roots)
  if (under.length) throw new PreparedStoreError(`The prepared sessions' folder ${dir} is under a root the viewer serves (${under.join(", ")}). Name another with MIADI_TIDE_PREPARED_DIR.`)
  return dir
}

function fileOf(dir: string, id: string): string {
  if (!PREPARED_ID.test(id)) throw new PreparedStoreError("Not the id of a prepared session")
  return path.join(dir, `${id}.json`)
}

function write(dir: string, record: PreparedSession): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  // Ours alone, whatever it was made with.
  if (fs.statSync(dir).mode & 0o077) fs.chmodSync(dir, 0o700)
  const file = fileOf(dir, record.id)
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(tmp, file)
}

function ledger(dir: string, act: "prepared" | "started" | "withdrawn", record: PreparedSession, by: PreparedActor, at: string, more: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ at, act, id: record.id, team: record.team, session: record.session, by, ...more })
  fs.appendFileSync(path.join(dir, PREPARED_LEDGER), `${line}\n`, { mode: 0o600 })
}

/** An id nobody guesses: 128 random bits. */
export function newPreparedId(): string {
  return randomBytes(16).toString("hex")
}

export interface PreparedStoreOptions {
  now?: Date
  /** The viewer's roots, for a test. */
  roots?: readonly string[]
}

export function createPrepared(dir: string, input: PreparedInput, by: PreparedActor, opts: PreparedStoreOptions = {}): PreparedSession {
  privateDir(dir, opts.roots)
  const at = (opts.now ?? new Date()).toISOString()
  const record: PreparedSession = { id: newPreparedId(), ...input, prepared_by: by, created_at: at, state: "waiting" }
  write(dir, record)
  ledger(dir, "prepared", record, by, at, { shown_to: record.shown_to })
  return record
}

/** The record, or null when there is none with this id. */
export function readPrepared(dir: string, id: string, opts: PreparedStoreOptions = {}): PreparedSession | null {
  privateDir(dir, opts.roots)
  if (!PREPARED_ID.test(id)) return null
  try {
    const record = JSON.parse(fs.readFileSync(fileOf(dir, id), "utf8")) as PreparedSession
    return record && record.id === id ? record : null
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return null
    throw err
  }
}

/** Every record, the newest first. A file that cannot be read is left out and said on the server's log. */
export function listPrepared(dir: string, opts: PreparedStoreOptions = {}): PreparedSession[] {
  privateDir(dir, opts.roots)
  let names: string[]
  try {
    names = fs.readdirSync(dir)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return []
    throw err
  }
  const records: PreparedSession[] = []
  for (const name of names) {
    const id = name.endsWith(".json") ? name.slice(0, -5) : ""
    if (!PREPARED_ID.test(id)) continue
    try {
      const record = readPrepared(dir, id, opts)
      if (record) records.push(record)
    } catch (err) {
      console.error("[tide/prepared] a record could not be read", id, err instanceof Error ? err.message : err)
    }
  }
  return records.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

/**
 * The record after a start that named it: who started it, when, as which session. The ledger
 * takes its line whatever the record's state was, since the session runs. The record changes only
 * from waiting.
 */
export function markPreparedStarted(dir: string, id: string, started: { by: PreparedActor; session: string; pane: string | null; account?: string }, opts: PreparedStoreOptions = {}): PreparedSession | null {
  const record = readPrepared(dir, id, opts)
  if (!record) return null
  const at = (opts.now ?? new Date()).toISOString()
  ledger(dir, "started", record, started.by, at, { as: started.session, pane: started.pane, ...(started.account ? { account: started.account } : {}) })
  if (record.state !== "waiting") return record
  const next: PreparedSession = { ...record, state: "started", started: { at, ...started } }
  write(dir, next)
  return next
}

/** The record withdrawn, or null when it does not exist or no longer waits. Its file stays. */
export function withdrawPrepared(dir: string, id: string, by: PreparedActor, opts: PreparedStoreOptions = {}): PreparedSession | null {
  const record = readPrepared(dir, id, opts)
  if (!record || record.state !== "waiting") return null
  const at = (opts.now ?? new Date()).toISOString()
  const next: PreparedSession = { ...record, state: "withdrawn", withdrawn: { at, by } }
  write(dir, next)
  ledger(dir, "withdrawn", next, by, at)
  return next
}
