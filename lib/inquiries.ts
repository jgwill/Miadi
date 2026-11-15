/**
 * Inquiries: every inquiry a person may read, listed and opened by its id, for `/inquiries`.
 *
 * An inquiry lives in one of two stores. A connector record (`inquiry:<uuid>`, made by open_inquiry)
 * is in the connector's ledger. A shelf folder (`inquiry-artefact:<folder>`) is in the inquiry
 * artefact store, INQUIRY_ROOT. Before this page a record was reachable only from its author's
 * threads on /research, and a folder only by its slug. Here either one opens by its id: a record by
 * its uuid, a folder by the uuid its name ends with, or by its name.
 *
 * Who reads what is the connector's rule, never a new one: `recordAccess` for a record (its author,
 * a share, the read tier) and `shelfAccess` for a folder (its owner, a share, the write tier). What
 * a reader may not read is not listed and does not open, as if it did not exist.
 *
 * This module imports packages only, so `node --test` runs it. The route passes /research's own
 * words for a record's state (`lib/research.ts`), so both pages say the same thing.
 * Ref: jgwill/Miadi#876, jgwill/Miadi#879
 */

import { folderTitle } from "@miadi/connector/research-digest"
import { sharedWithACircle, shelfAccess, shelfListing, type ShelfListing } from "@miadi/connector/research-shelf"
import { recordAccess, recordSharedWithACircle } from "@miadi/connector/record-shares"
import type { ConnectorRecord } from "@miadi/connector/records"
import type { ArtefactWeave } from "@miadi/inquiry-weave"

export type InquiryStanding = "waiting" | "open" | "done" | "stopped"
export type InquiryAccess = "author" | "owner" | "shared" | "read_tier" | "write_tier"

export interface InquiryEntry {
  /** What opens it at `/inquiries/<id>`: a record's uuid, a folder's trailing uuid, else the folder's name. */
  id: string
  /** `inquiry:<uuid>` or `inquiry-artefact:<folder>`. */
  ref: string
  source: "record" | "folder"
  title: string
  /** A record's question as written; a folder's opening paragraph. */
  text?: string
  at: string
  by?: string
  circle?: string
  status: string
  standing: InquiryStanding
  /** How this reader is admitted to it. */
  access: InquiryAccess
  visibility?: string
  /** A folder's name. */
  artefact?: string
  issue?: string
  issue_url?: string
  episodes: number[]
  /** What it cites, as written. */
  refs: string[]
  /** For a record, the folders that answer it; for a folder, the inquiry records it answers. Only those this reader may read. */
  related: string[]
}

export interface CitingRecord {
  ref: string
  kind: string
  title: string
  status: string
  standing: InquiryStanding
  at: string
  by: string
}

export interface InquiryDetail {
  entry: InquiryEntry
  /** A record's fields beside its question, as written. */
  fields: Array<{ label: string; text: string }>
  /** A folder's reading facts. */
  folder?: { kind: ShelfListing["kind"]; main?: string; files: number; words: number; minutes: number; headings: string[] }
  /** The entries `entry.related` names. */
  related: InquiryEntry[]
  /** Records that cite this inquiry, that this reader may read, newest first. */
  cited_by: CitingRecord[]
}

export interface InquiryReader {
  id: string
  api_tier: string | null
}

export interface InquiryOptions {
  ledger: ConnectorRecord[]
  shelf: Array<{ name: string; weave: ArtefactWeave }>
  shelfRoot: string
  /** The talking circles the reader sits in, read only when something is shared with a circle. */
  circles?: () => Promise<Iterable<string>>
  /** A record's state in /research's words. */
  status?: (r: ConnectorRecord) => { status: string; standing: InquiryStanding }
  /** A record's title in /research's words. */
  title?: (r: ConnectorRecord) => string
}

export interface InquiryListing {
  inquiries: InquiryEntry[]
  notes: string[]
}

const UUID_AT_END = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i
const UUID_ONLY = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const RECORD = "inquiry:"
const FOLDER = "inquiry-artefact:"

const clip = (s: unknown, n = 140) => {
  const t = typeof s === "string" ? s.replace(/\s+/g, " ").trim() : ""
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

function defaultStatus(r: ConnectorRecord): { status: string; standing: InquiryStanding } {
  if (r.kind === "inquiry") return r.state === "completed" ? { status: "Answered", standing: "done" } : { status: "Research pending, no approval needed", standing: "open" }
  return { status: "Recorded", standing: "done" }
}

function defaultTitle(r: ConnectorRecord): string {
  const b = r.body as Record<string, unknown>
  return clip(b.title) || clip(b.question) || clip(b.task) || clip(b.text) || r.kind.replace(/_/g, " ")
}

/** A folder's id: the uuid its name ends with, else its name. */
export const folderId = (name: string): string => UUID_AT_END.exec(name)?.[1]?.toLowerCase() ?? name

/**
 * What a person typed or pasted, as the inquiry it names: a uuid, `inquiry:<uuid>`,
 * `inquiry-artefact:<folder>`, a folder's name, or an address ending in `/inquiries/<id>`.
 */
export function inquiryKey(input: string): { uuid: string } | { folder: string } | null {
  let s = input.trim()
  try {
    s = decodeURIComponent(s)
  } catch {
    /* typed as is */
  }
  s = s.replace(/^.*\/inquir(?:y|ies)\//, "").replace(/[?#].*$/, "").replace(/\/+$/, "").trim()
  if (s.startsWith(FOLDER)) s = s.slice(FOLDER.length)
  else if (s.startsWith(RECORD)) s = s.slice(RECORD.length)
  if (UUID_ONLY.test(s)) return { uuid: s.toLowerCase() }
  if (!s || s.includes("/") || s.startsWith(".")) return null
  return { folder: s }
}

/** Which records name each folder as their answer, and the reverse: a folder's saved refs, and research_artifact records. */
function answersIndex(ledger: ConnectorRecord[], shelf: InquiryOptions["shelf"]) {
  const foldersOf = new Map<string, Set<string>>()
  const add = (record: string, folder: string) => {
    if (!record.startsWith(RECORD)) return
    foldersOf.set(record, (foldersOf.get(record) ?? new Set()).add(folder))
  }
  for (const f of shelf) for (const ref of f.weave.source?.refs ?? []) add(ref, f.name)
  const names = new Set(shelf.map((f) => f.name))
  for (const r of ledger) {
    if (r.kind !== "research_artifact") continue
    const artefact = (r.body as { artefact?: unknown }).artefact
    if (typeof artefact !== "string" || !names.has(artefact)) continue
    for (const ref of [...r.refs, ...r.evidence_refs]) add(ref, artefact)
  }
  const recordsOf = new Map<string, Set<string>>()
  for (const [record, folders] of foldersOf) for (const f of folders) recordsOf.set(f, (recordsOf.get(f) ?? new Set()).add(record))
  return { foldersOf, recordsOf }
}

/** The reader with their circles, read once and only when a record or folder they do not own is shared with a circle. */
async function readerWith(reader: InquiryReader, needed: boolean, circles: InquiryOptions["circles"], notes: string[]) {
  if (!needed || !circles) return { ...reader, circles: [] as Iterable<string> }
  try {
    return { ...reader, circles: await circles() }
  } catch (error) {
    notes.push(`Your talking circles could not be read (${error instanceof Error ? error.message : String(error)}), so what reaches you through a circle is not listed.`)
    return { ...reader, circles: [] as Iterable<string> }
  }
}

type Reading = {
  records: Map<string, { record: ConnectorRecord; access: InquiryAccess }>
  folders: Map<string, { name: string; weave: ArtefactWeave; access: InquiryAccess }>
  index: ReturnType<typeof answersIndex>
  /** The reader with the circles they sit in, when those were needed. */
  who: InquiryReader & { circles: Iterable<string> }
  notes: string[]
}

/** What this reader may read, from both stores. */
async function readable(reader: InquiryReader, options: InquiryOptions): Promise<Reading> {
  const notes: string[] = []
  const inquiries = options.ledger.filter((r) => r.kind === "inquiry")
  const needsCircles =
    inquiries.some((r) => r.actor?.person_id !== reader.id && recordSharedWithACircle(r, options.ledger)) ||
    options.shelf.some((f) => f.weave.owner?.person_id !== reader.id && sharedWithACircle(f.weave))
  const who = await readerWith(reader, needsCircles, options.circles, notes)
  const records = new Map<string, { record: ConnectorRecord; access: InquiryAccess }>()
  for (const record of inquiries) {
    const access = recordAccess(record, options.ledger, who)
    if (access) records.set(record.id, { record, access: access.as })
  }
  const folders = new Map<string, { name: string; weave: ArtefactWeave; access: InquiryAccess }>()
  for (const f of options.shelf) {
    const access = shelfAccess(f.weave, who)
    if (access) folders.set(f.name, { ...f, access: access.as })
  }
  return { records, folders, index: answersIndex(options.ledger, options.shelf), who, notes }
}

function recordEntry(record: ConnectorRecord, access: InquiryAccess, reading: Reading, options: InquiryOptions): InquiryEntry {
  const b = record.body as Record<string, unknown>
  const { status, standing } = (options.status ?? defaultStatus)(record)
  const issueUrl = typeof b.issue_url === "string" ? b.issue_url : undefined
  return {
    id: record.id.slice(RECORD.length),
    ref: record.id,
    source: "record",
    title: (options.title ?? defaultTitle)(record),
    ...(typeof b.question === "string" ? { text: b.question } : {}),
    at: record.created_at,
    by: record.actor?.client_name ? `${record.actor.name} through ${record.actor.client_name}` : record.actor?.name,
    ...(record.circle ? { circle: record.circle } : {}),
    status,
    standing,
    access,
    ...(typeof b.visibility === "string" ? { visibility: b.visibility } : {}),
    ...(typeof b.issue === "string" ? { issue: b.issue } : {}),
    ...(issueUrl ? { issue_url: issueUrl } : {}),
    episodes: [],
    refs: [...record.refs, ...record.evidence_refs].filter((r, i, all) => all.indexOf(r) === i),
    related: [...(reading.index.foldersOf.get(record.id) ?? [])].filter((f) => reading.folders.has(f)).map((f) => `${FOLDER}${f}`),
  }
}

function folderEntry(name: string, weave: ArtefactWeave, access: InquiryAccess, reading: Reading, shelfRoot: string): { entry: InquiryEntry; listing: ShelfListing } {
  const listing = shelfListing(shelfRoot, name, weave)
  const episodes = weave.episodes.map((e) => e.number).filter((n): n is number => typeof n === "number")
  return {
    listing,
    entry: {
      id: folderId(name),
      ref: `${FOLDER}${name}`,
      source: "folder",
      title: listing.title || folderTitle(name),
      ...(listing.excerpt ? { text: listing.excerpt } : {}),
      at: listing.at ?? "",
      ...(weave.owner?.name ? { by: weave.owner.name } : {}),
      ...(weave.circle ? { circle: weave.circle } : {}),
      status: episodes.length ? `On the shelf, woven into ${episodes.map((n) => `miadi-chronicle://${n}`).join(", ")}` : "On the shelf, episode not assigned",
      standing: "open",
      access,
      visibility: listing.visibility,
      artefact: name,
      ...(weave.issue ? { issue: weave.issue } : {}),
      ...(weave.issue_url ? { issue_url: weave.issue_url } : {}),
      episodes,
      refs: weave.source?.refs ?? [],
      related: [...(reading.index.recordsOf.get(name) ?? [])].filter((r) => reading.records.has(r)),
    },
  }
}

/** Every inquiry this reader may read, newest first. */
export async function listInquiries(reader: InquiryReader, options: InquiryOptions): Promise<InquiryListing> {
  const reading = await readable(reader, options)
  const inquiries = [
    ...[...reading.records.values()].map(({ record, access }) => recordEntry(record, access, reading, options)),
    ...[...reading.folders.values()].map(({ name, weave, access }) => folderEntry(name, weave, access, reading, options.shelfRoot).entry),
  ].sort((a, b) => b.at.localeCompare(a.at))
  if (!options.ledger.length) reading.notes.push("The connector ledger is empty or not readable on this host, so no inquiry record is listed.")
  return { inquiries, notes: reading.notes }
}

const FIELD_SKIP = new Set(["question", "title", "issue", "issue_url", "visibility"])

function fieldsOf(record: ConnectorRecord): InquiryDetail["fields"] {
  const out: InquiryDetail["fields"] = []
  const add = (label: string, v: unknown) => {
    if (v === undefined || v === null || v === "") return
    const text = typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v, null, 2)
    out.push({ label: label.replace(/_/g, " "), text })
  }
  add("intention", record.intention)
  add("role", record.role)
  for (const [k, v] of Object.entries(record.body as Record<string, unknown>)) if (!FIELD_SKIP.has(k)) add(k, v)
  return out
}

/** Whether a record names this inquiry: in its refs, its evidence, or as the end of a handoff. */
function cites(r: ConnectorRecord, id: string): boolean {
  const b = r.body as { from?: unknown; to?: unknown; inquiry?: unknown }
  return r.refs.includes(id) || r.evidence_refs.includes(id) || b.from === id || b.to === id || b.inquiry === id
}

/** One inquiry by its id, as this reader may read it; null when there is none they may read. */
export async function openInquiry(input: string, reader: InquiryReader, options: InquiryOptions): Promise<InquiryDetail | null> {
  const key = inquiryKey(input)
  if (!key) return null
  const reading = await readable(reader, options)
  const status = options.status ?? defaultStatus
  const title = options.title ?? defaultTitle

  if ("uuid" in key) {
    const held = reading.records.get(`${RECORD}${key.uuid}`)
    if (held) {
      const entry = recordEntry(held.record, held.access, reading, options)
      const cited_by = options.ledger
        .filter((r) => r.id !== held.record.id && r.kind !== "link" && cites(r, held.record.id) && recordAccess(r, options.ledger, reading.who))
        .map((r) => ({ ref: r.id, kind: r.kind, title: title(r), ...status(r), at: r.created_at, by: r.actor?.name ?? "" }))
        .sort((a, b) => b.at.localeCompare(a.at))
      const related = entry.related.map((ref) => {
        const f = reading.folders.get(ref.slice(FOLDER.length))!
        return folderEntry(f.name, f.weave, f.access, reading, options.shelfRoot).entry
      })
      return { entry, fields: fieldsOf(held.record), related, cited_by }
    }
  }
  const name = "folder" in key ? key.folder : [...reading.folders.keys()].find((n) => folderId(n) === key.uuid)
  const f = name ? reading.folders.get(name) : undefined
  if (!f) return null
  const { entry, listing } = folderEntry(f.name, f.weave, f.access, reading, options.shelfRoot)
  const related = entry.related.map((ref) => {
    const r = reading.records.get(ref)!
    return recordEntry(r.record, r.access, reading, options)
  })
  return {
    entry,
    fields: [],
    folder: { kind: listing.kind, ...(listing.main ? { main: listing.main } : {}), files: listing.files, words: listing.words, minutes: listing.minutes, headings: listing.headings },
    related,
    cited_by: [],
  }
}
