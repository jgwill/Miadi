import { createHash, randomBytes } from "node:crypto"
import { appendFile, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"

/**
 * Who is writing a note on which block of a pane's reply: the shared presence
 * of people marking an agent's reply (jgwill/Miadi#643), so the cockpit, the
 * circle and the factory see that Guillaume is writing on part 4 of t2's
 * reply from the terminal in annotating-t2:0.0.
 *
 * Only that a note is being written, kept unsent or left, and how long it is,
 * ever arrives here: the words stay on the host of the browser that holds
 * them (chronicle-tui src/resume.ts).
 *
 * Kept beside the reply vessels, in `<vessel root>/presence/` (the route passes
 * `resolveVesselRoot()` from @miadi/tide as `root`):
 * - `<pane>/<person>.<client>.<where>.json`: one writer's current state. Each
 *   writer has its own file, so two people never overwrite each other.
 * - `events.jsonl`: one line per change, who, where, which block, which
 *   state, when. The record the factory reads.
 *
 * A "writing" not renewed for ten minutes is no longer shown (a browser that
 * stopped without saying so); a "kept" note shows for a day; "left" removes
 * the writer's file.
 */

export const PRESENCE_STATES = ["writing", "kept", "left"] as const
export type PresenceState = (typeof PRESENCE_STATES)[number]
export const PRESENCE_CLIENTS = ["terminal", "web"] as const
export type PresenceClient = (typeof PRESENCE_CLIENTS)[number]

export interface PresenceEntry {
  person_id: string
  person_name: string
  client: PresenceClient
  /** Where the writer is, as they read it: a tmux pane address, "the cockpit". */
  where: string
  pane: string
  doc: string
  block: number
  state: Exclude<PresenceState, "left">
  /** Length of the note, in characters. */
  chars: number
  at: string
}

export const WRITING_FRESH_MS = 10 * 60_000
export const KEPT_FRESH_MS = 24 * 60 * 60_000

const fileSafe = (text: string) => `${text.replace(/[^A-Za-z0-9._-]+/g, "_").slice(0, 40)}-${createHash("sha256").update(text).digest("hex").slice(0, 10)}`

export function presenceRoot(root: string): string {
  return join(root, "presence")
}

const paneDir = (root: string, pane: string) => join(presenceRoot(root), fileSafe(pane))
const writerFile = (root: string, entry: Pick<PresenceEntry, "pane" | "person_id" | "client" | "where">) =>
  join(paneDir(root, entry.pane), `${fileSafe(`${entry.person_id}.${entry.client}.${entry.where}`)}.json`)

/** The entries still shown at `now`: a writing renewed in ten minutes, a kept note of the last day. */
export function freshPresence(entries: readonly PresenceEntry[], now: number = Date.now()): PresenceEntry[] {
  return entries.filter((entry) => {
    const age = now - Date.parse(entry.at)
    return Number.isFinite(age) && age <= (entry.state === "writing" ? WRITING_FRESH_MS : KEPT_FRESH_MS)
  })
}

/** Everyone present on a pane's reply, newest first. */
export async function readPresence(pane: string, root: string, now: number = Date.now()): Promise<PresenceEntry[]> {
  let names: string[]
  try {
    names = (await readdir(paneDir(root, pane))).filter((name) => name.endsWith(".json"))
  } catch {
    return []
  }
  const entries: PresenceEntry[] = []
  for (const name of names) {
    try {
      const entry = JSON.parse(await readFile(join(paneDir(root, pane), name), "utf8")) as PresenceEntry
      if (entry && entry.pane === pane) entries.push(entry)
    } catch {}
  }
  return freshPresence(entries, now).sort((a, b) => b.at.localeCompare(a.at))
}

/**
 * Record one writer's change, and its line in `events.jsonl`. Answers who is
 * present on the pane's reply now.
 */
export async function recordPresence(
  change: Omit<PresenceEntry, "state" | "at"> & { state: PresenceState },
  root: string,
  now: Date = new Date(),
): Promise<PresenceEntry[]> {
  const at = now.toISOString()
  const file = writerFile(root, change)
  if (change.state === "left") {
    await rm(file, { force: true })
  } else {
    await mkdir(paneDir(root, change.pane), { recursive: true })
    const temporary = `${file}.${randomBytes(4).toString("hex")}.tmp`
    await writeFile(temporary, JSON.stringify({ ...change, at }) + "\n", "utf8")
    await rename(temporary, file)
  }
  try {
    await appendFile(join(presenceRoot(root), "events.jsonl"), JSON.stringify({ at, ...change }) + "\n", "utf8")
  } catch (err) {
    console.error("[tide] could not record presence", change.pane, err)
  }
  return readPresence(change.pane, root, now.getTime())
}
