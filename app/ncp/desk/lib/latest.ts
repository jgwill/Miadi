// "Latest" at the Author's Desk: what arrived lately, as material for the
// author's fiction. Built only from what exists:
//   - the beats of every thread record the desk can read (`<episode>/threads.yaml`,
//     each beat dated by its `at`), with its thread's address (P8);
//   - the suggestions that reached this desk;
//   - the proposals that name this desk's episode.
// Nothing here is the author's writing until they cite it on a card (P3).
//
// The desk keeps the last time each author opened it, so the panel can start at
// "since you last opened the desk". That is the server's own state, not the
// author's writing, so it is kept outside the chronicle and never lands a commit.
// Ref: jgwill/Miadi#780.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"
import { listEpisodes, resolveEpisodeDir } from "@miadi/episode-vessel"
import type { AuthorsDesk } from "@miadi/authors-desk"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { lastOpenedDeskIn } from "@/lib/writing-host.mjs"
import type { DeskEpisode } from "./desk-store"
import type { ProposalFile } from "./proposals"

export type LatestRow =
  | {
      kind: "beat"
      at: string
      day: string
      episode: { number: number; title: string; address: string }
      thread: { code: string; name: string; address: string; carriedBy?: string; keeper?: string }
      what: string
      ref: string
      /** Who recorded the beat (its `by`); absent when the record does not say, and the thread's `carriedBy` and the file's `keeper` stand in, labelled. */
      recordedBy?: string
      /** The bead this beat became on a belt made from its thread record, by the crossing's naming (`PT3-2`). */
      anchorId: string
    }
  | { kind: "suggestion"; at: string; day: string; id: string; surface: string; text: string; by: string; state: string }
  | { kind: "proposal"; at: string; day: string; source: string; group: string; name: string; proposer: string; beats: number; state: string }

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v)
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : undefined)
const dayOf = (at: string) => at.slice(0, 10)

function readYaml(file: string): Rec | null {
  try {
    const value = load(fs.readFileSync(file, "utf8"), { schema: JSON_SCHEMA })
    return isRec(value) ? value : null
  } catch {
    return null
  }
}

function beatRows(): LatestRow[] {
  const root = chronicleRoot()
  const all = listEpisodes({ root })
  const rows: LatestRow[] = []
  for (const episode of all) {
    let dir: string
    try {
      dir = resolveEpisodeDir(episode.episodePath, { root }).dir
    } catch {
      continue
    }
    const record = readYaml(path.join(dir, "threads.yaml"))
    if (!record || !Array.isArray(record.threads)) continue
    const unique = all.filter((e) => e.number === episode.number).length === 1
    const address = `miadi-chronicle:${unique ? episode.number : episode.episodePath}`
    const keeper = str(record.keeper)
    for (const thread of record.threads.filter(isRec)) {
      const code = str(thread.code)
      if (!code) continue
      const beats = Array.isArray(thread.beats) ? thread.beats.filter(isRec) : []
      beats.forEach((beat, index) => {
        const at = str(beat.at)
        if (!at || Number.isNaN(Date.parse(at))) return
        rows.push({
          kind: "beat",
          at,
          day: dayOf(at),
          episode: { number: episode.number, title: episode.title, address },
          thread: {
            code,
            name: str(thread.thread) ?? code,
            address: `${address}/threads.yaml#${code}`,
            ...(str(thread.carried_by) ? { carriedBy: str(thread.carried_by) } : {}),
            ...(keeper ? { keeper } : {}),
          },
          what: String(beat.what ?? ""),
          ref: String(beat.ref ?? ""),
          ...(str(beat.by) ? { recordedBy: str(beat.by) } : {}),
          anchorId: `${code}-${index + 1}`,
        })
      })
    }
  }
  return rows
}

/** Every row the desk can show, newest day first; within a day, timed rows first, newest first, then beats. */
export function latestRows(desk: AuthorsDesk | null, proposals: ProposalFile[]): LatestRow[] {
  const rows: LatestRow[] = beatRows()
  for (const s of desk?.suggestions ?? []) {
    if (s.id.startsWith("proposal-")) continue // a proposal's record is shown as its proposal
    rows.push({ kind: "suggestion", at: s.at, day: dayOf(s.at), id: s.id, surface: s.surface, text: s.text, by: s.by, state: s.decisions?.at(-1)?.kind ?? "pending" })
  }
  for (const file of proposals) {
    for (const group of file.groups) {
      const record = desk?.suggestions.find((s) => s.id === group.suggestionId)
      const at = file.proposedAt || new Date().toISOString().slice(0, 10)
      rows.push({
        kind: "proposal",
        at,
        day: dayOf(at),
        source: file.address,
        group: group.id,
        name: group.name,
        proposer: file.proposer,
        beats: group.beats.length,
        state: record?.decisions?.at(-1)?.kind ?? "proposed",
      })
    }
  }
  const key = (row: LatestRow) => `${row.day}|${row.at.length > 10 ? "1" : "0"}|${row.at}`
  return rows.sort((a, b) => (key(a) < key(b) ? 1 : key(a) > key(b) ? -1 : 0))
}

// ── The last opening, per author and episode ─────────────────────────────

function seenFile(): string {
  return path.join(os.homedir(), ".local", "state", "miadi", "desk-opened.json")
}

/** Per author and episode: the last opening, and the one before it that the panel reads from. */
type Seen = Record<string, { last: string; before: string | null } | string>

function readSeen(): Seen {
  try {
    const value = JSON.parse(fs.readFileSync(seenFile(), "utf8"))
    return isRec(value) ? (value as Seen) : {}
  } catch {
    return {}
  }
}

function entry(value: Seen[string] | undefined): { last: string; before: string | null } | null {
  if (!value) return null
  return typeof value === "string" ? { last: value, before: null } : value
}

/** Openings closer together than this are one visit: a reload, a second tab, React running an effect twice (review F11). */
const ONE_VISIT_MS = 10 * 60 * 1000

/** When this author last opened their desk in this episode, before this visit; and this opening is recorded. */
export function markOpened(episode: DeskEpisode, key: string, now: string): string | null {
  const seen = readSeen()
  const id = `${episode.name}|${key}`
  const known = entry(seen[id])
  if (known && Date.parse(now) - Date.parse(known.last) < ONE_VISIT_MS) {
    seen[id] = { last: now, before: known.before }
  } else {
    seen[id] = { last: now, before: known?.last ?? null }
  }
  try {
    const file = seenFile()
    fs.mkdirSync(path.dirname(file), { recursive: true })
    const temporary = `${file}.${process.pid}.tmp`
    fs.writeFileSync(temporary, `${JSON.stringify(seen, null, 2)}\n`, { mode: 0o600 })
    fs.renameSync(temporary, file)
  } catch {
    // An unrecorded opening only means the panel starts at "today" next time.
  }
  return (seen[id] as { before: string | null }).before
}

/** The episode folder of the desk this author opened last (the writing host's landing), or null. */
export function lastOpenedDesk(key: string): string | null {
  return lastOpenedDeskIn(readSeen(), key)
}

export function lastOpened(episode: DeskEpisode, key: string): string | null {
  return entry(readSeen()[`${episode.name}|${key}`])?.before ?? null
}
