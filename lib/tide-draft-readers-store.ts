/**
 * Where it is kept who a draft is shown to and what its readers asked (jgwill/Miadi#1023): one
 * JSON file per draft and a ledger, in a folder of the factory that no other account reads.
 *
 *   <dir>/<draft id>.json  who the draft is shown to, and its implication requests (mode 600)
 *   <dir>/ledger.jsonl     one line per act: shown, unshown, asked, gate, approved, declined,
 *                          answered. Who, when, which draft. Never a wording, never a draft's words.
 *
 * `<dir>` is `MIADI_TIDE_DRAFT_READERS_DIR`, else `draft-readers` in the factory's data folder
 * (`MIADI_FACTORY_DIR`, default /srv/miadi/factory). A record names people and holds wording about
 * a person's unsent draft, so the folder is a private store, kept outside every root the /v viewer
 * serves as the prepared sessions' store is (lib/tide-prepared-store.ts, whose check is used here).
 */

import { randomBytes } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import {
  DRAFT_ID,
  REQUEST_ID,
  REQUESTS_MAX,
  SHOWN_TO_MAX,
  emptyReaders,
  type DraftReaders,
  type DraftShowing,
  type ImplicationRequest,
  type ReaderActor,
  type Transition,
} from "./tide-draft-readers"
import { viewRoots, viewRootsHolding } from "./tide-prepared-store"

export const READERS_LEDGER = "ledger.jsonl"

export class ReadersStoreError extends Error {}

export function readersDir(env: NodeJS.ProcessEnv = process.env): string {
  return env.MIADI_TIDE_DRAFT_READERS_DIR?.trim() || path.join(env.MIADI_FACTORY_DIR?.trim() || "/srv/miadi/factory", "draft-readers")
}

export interface ReadersStoreOptions {
  now?: Date
  /** The viewer's roots, for a test. */
  roots?: readonly string[]
}

function privateDir(dir: string, roots: readonly string[] = viewRoots()): string {
  const under = viewRootsHolding(dir, roots)
  if (under.length) throw new ReadersStoreError(`The draft readers' folder ${dir} is under a root the viewer serves (${under.join(", ")}). Name another with MIADI_TIDE_DRAFT_READERS_DIR.`)
  return dir
}

function fileOf(dir: string, draft: string): string {
  if (!DRAFT_ID.test(draft)) throw new ReadersStoreError("Not the id of a draft")
  return path.join(dir, `${draft}.json`)
}

function write(dir: string, record: DraftReaders): void {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  // Ours alone, whatever it was made with.
  if (fs.statSync(dir).mode & 0o077) fs.chmodSync(dir, 0o700)
  const file = fileOf(dir, record.draft)
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(tmp, file)
}

function ledger(dir: string, act: string, draft: string, by: ReaderActor | { kind: "person"; id: string; name: string }, at: string, more: Record<string, unknown> = {}): void {
  fs.appendFileSync(path.join(dir, READERS_LEDGER), `${JSON.stringify({ at, act, draft, by, ...more })}\n`, { mode: 0o600 })
}

/** The record of one draft: empty when nothing was ever kept for it. */
export function readReaders(dir: string, draft: string, opts: ReadersStoreOptions = {}): DraftReaders {
  privateDir(dir, opts.roots)
  if (!DRAFT_ID.test(draft)) return emptyReaders(draft)
  try {
    const raw = JSON.parse(fs.readFileSync(fileOf(dir, draft), "utf8")) as Partial<DraftReaders>
    if (!raw || raw.draft !== draft) return emptyReaders(draft)
    return {
      draft,
      shown_to: Array.isArray(raw.shown_to) ? raw.shown_to : [],
      ...(Array.isArray(raw.shown_to_circles) ? { shown_to_circles: raw.shown_to_circles } : {}),
      requests: Array.isArray(raw.requests) ? raw.requests : [],
    }
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return emptyReaders(draft)
    throw err
  }
}

/** Every draft's record. A file that cannot be read is left out and said on the server's log. */
export function listReaders(dir: string, opts: ReadersStoreOptions = {}): DraftReaders[] {
  privateDir(dir, opts.roots)
  let names: string[]
  try {
    names = fs.readdirSync(dir)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return []
    throw err
  }
  const records: DraftReaders[] = []
  for (const name of names) {
    const draft = name.endsWith(".json") ? name.slice(0, -5) : ""
    if (!DRAFT_ID.test(draft)) continue
    try {
      records.push(readReaders(dir, draft, opts))
    } catch (err) {
      console.error("[tide/drafts/readers] a record could not be read", draft, err instanceof Error ? err.message : err)
    }
  }
  return records
}

/** The draft shown to one more person. The record as it is afterwards, or the reason it was not changed. */
export function showDraft(dir: string, draft: string, person: { id: string; name: string }, by: ReaderActor, opts: ReadersStoreOptions = {}): { record: DraftReaders; added: boolean } | { error: string } {
  const record = readReaders(dir, draft, opts)
  if (record.shown_to.some((s) => s.person === person.id)) return { record, added: false }
  if (record.shown_to.length >= SHOWN_TO_MAX) return { error: `A draft is shown to at most ${SHOWN_TO_MAX} people.` }
  const at = (opts.now ?? new Date()).toISOString()
  const showing: DraftShowing = { person: person.id, name: person.name, by, at }
  const next: DraftReaders = { ...record, shown_to: [...record.shown_to, showing] }
  write(dir, next)
  ledger(dir, "shown", draft, by, at, { to: person.id })
  return { record: next, added: true }
}

/** The draft no longer shown to a person. Their requests stay in the record. */
export function unshowDraft(dir: string, draft: string, person: string, by: ReaderActor, opts: ReadersStoreOptions = {}): { record: DraftReaders; removed: boolean } {
  const record = readReaders(dir, draft, opts)
  if (!record.shown_to.some((s) => s.person === person)) return { record, removed: false }
  const at = (opts.now ?? new Date()).toISOString()
  const next: DraftReaders = { ...record, shown_to: record.shown_to.filter((s) => s.person !== person) }
  write(dir, next)
  ledger(dir, "unshown", draft, by, at, { to: person })
  return { record: next, removed: true }
}

/** Add or withdraw only the circle grant. Direct grants and requests are independent. */
export function setDraftCircle(
  dir: string, draft: string, circle: { id: string; name?: string }, show: boolean, by: ReaderActor, opts: ReadersStoreOptions = {},
): { record: DraftReaders; changed: boolean } | { error: string } {
  const record = readReaders(dir, draft, opts)
  const grants = record.shown_to_circles ?? []
  if (grants.some((s) => s.circle === circle.id) === show) return { record, changed: false }
  if (show && grants.length >= SHOWN_TO_MAX) return { error: `A draft is shown to at most ${SHOWN_TO_MAX} circles.` }
  const at = (opts.now ?? new Date()).toISOString()
  const next: DraftReaders = {
    ...record,
    shown_to_circles: show
      ? [...grants, { circle: circle.id, name: circle.name ?? circle.id, by, at }]
      : grants.filter((s) => s.circle !== circle.id),
  }
  write(dir, next)
  ledger(dir, show ? "shown_to_circle" : "unshown_from_circle", draft, by, at, { circle: circle.id })
  return { record: next, changed: true }
}

/** A request's id nobody guesses. */
export const newRequestId = (): string => randomBytes(8).toString("hex")

/** The reader's request, added to the draft's record. The caller has checked they may ask (`askRefusal`). */
export function addRequest(dir: string, draft: string, asker: { id: string; name: string }, version: number, opts: ReadersStoreOptions = {}): ImplicationRequest {
  const record = readReaders(dir, draft, opts)
  if (record.requests.length >= REQUESTS_MAX) throw new ReadersStoreError("This draft holds as many requests as it keeps.")
  const at = (opts.now ?? new Date()).toISOString()
  const request: ImplicationRequest = { id: newRequestId(), draft, asked_by: asker, asked_at: at, version, state: "asked" }
  write(dir, { ...record, requests: [...record.requests, request] })
  ledger(dir, "asked", draft, { kind: "person", id: asker.id, name: asker.name }, at, { request: request.id })
  return request
}

/**
 * One request changed by `change` (a transition of lib/tide-draft-readers.ts). Null when the
 * draft holds no such request. The ledger takes the act and, for the gate, its band.
 */
export function changeRequest(
  dir: string,
  draft: string,
  id: string,
  act: "gate" | "approved" | "declined" | "answered",
  by: ReaderActor,
  change: (request: ImplicationRequest, at: string) => Transition,
  opts: ReadersStoreOptions = {},
): Transition | null {
  if (!REQUEST_ID.test(id)) return null
  const record = readReaders(dir, draft, opts)
  const current = record.requests.find((r) => r.id === id)
  if (!current) return null
  const at = (opts.now ?? new Date()).toISOString()
  const result = change(current, at)
  if ("error" in result) return result
  write(dir, { ...record, requests: record.requests.map((r) => (r.id === id ? result.request : r)) })
  ledger(dir, act === "gate" && result.request.state === "approved" ? "approved" : act, draft, by, at, {
    request: id,
    ...(result.request.gate && act === "gate" ? { band: result.request.gate.band, decision_id: result.request.gate.decision_id } : {}),
    ...(act === "gate" && result.request.state === "approved" ? { how: "gate" } : {}),
  })
  return result
}

/** The prepared session of the agent that answers, kept on its request. Null when the draft holds no such request. */
export function attachPrepared(dir: string, draft: string, id: string, prepared: string, opts: ReadersStoreOptions = {}): ImplicationRequest | null {
  const record = readReaders(dir, draft, opts)
  const current = record.requests.find((r) => r.id === id)
  if (!current) return null
  const next: ImplicationRequest = { ...current, prepared }
  write(dir, { ...record, requests: record.requests.map((r) => (r.id === id ? next : r)) })
  return next
}
