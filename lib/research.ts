/**
 * My Research: what a person has on the inquiry shelf and in the connector's
 * ledger, as one read for `/research`, and the requests waiting for approval.
 *
 * Two stores, read as they are: shelf folders (`@miadi/inquiry-weave`, owner
 * and visibility in `.weave.yaml`) and connector records (`@miadi/connector`,
 * the ledger folded by its own `current()`). Records that cite each other, and
 * a folder with the records it names or that name it, form one thread. Each
 * record keeps its own state words: a pending inquiry is not a pending
 * approval. jgwill/Miadi#879 (for #875, #876, #877).
 */

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { artefactVisibility, readArtefactWeave, resolveEnv, type ArtefactWeave } from "@miadi/inquiry-weave"
import { digestReport, folderTitle, type ReportDigest } from "./research-digest"
import { current, projectRequest, readQueueState, APPROVABLE, type ConnectorRecord, type RequestProjection } from "@miadi/connector/records"

/** The kinds a person decides, as the connector's approval door defines them (jgwill/Miadi#889). */
export const APPROVABLE_KINDS: ReadonlySet<string> = APPROVABLE
export type { RequestProjection }

export interface ResearchItem {
  /** A record id, or `inquiry-artefact:<folder>` for a shelf folder. */
  ref: string
  kind: string
  title: string
  at: string
  by?: string
  circle?: string
  /** Plain words for where it stands, by kind. */
  status: string
  /** `waiting` when it waits on a person (approval or a circle's acceptance), `open`, `done`, `stopped`. */
  standing: "waiting" | "open" | "done" | "stopped"
  visibility?: string
  links: Array<{ label: string; href: string }>
  /** A shelf folder's name and its inquiry issue, for the episode doors. */
  artefact?: string
  issue?: string
  /** What the record cites: issues, URLs, other records. */
  refs: string[]
  /** How a request was decided, with the approver's instructions; `failure` is what refused the run, when it failed. */
  decision?: { by?: string; choice?: string; instructions?: string; outcome?: string; at?: string; failure?: string; rerun_by?: string }
  /** Approved and its run failed: a write-tier person may run it again (jgwill/Miadi#884). */
  rerun?: boolean
  /** A shelf folder that holds a saved report the owner can read. */
  report?: { bytes?: number; saved_at?: string }
  /** The request's projection from the connector: the same words the decision card and the approval page show. */
  projection?: RequestProjection
}

/** One report on the person's shelf, as the shelf shows it: computed from the file, never summarised. */
export interface ShelfEntry extends ReportDigest {
  ref: string
  artefact: string
  bytes?: number
  saved_at?: string
  via?: string
  visibility: string
  circle?: string
  issue?: string
  issue_url?: string
  episodes: number[]
  refs: string[]
}

/** A folder on the shelf no one saved through a door, as far as its own files say what it is. */
export interface ShelfFolder extends ReportDigest {
  ref: string
  artefact: string
  issue_url?: string
  episodes: number[]
  files: number
  /** The document its opening and title come from, the one Read opens on. */
  main?: string
  /** When it was last woven or its main document changed. */
  at?: string
  /** It holds nothing but agent instructions or files that cannot be read here. */
  thin: boolean
}

export interface ResearchThread {
  title: string
  /** The thread's visibility: the folder's when it has one, else `private` (connector records have no sharing yet). */
  visibility: string
  items: ResearchItem[]
}

export interface Decision {
  ref: string
  kind: string
  title: string
  by: string
  at: string
  circle?: string
  /** What approving does, in one sentence. */
  effect: string
  /** The request's main text: what it asks for, as written. */
  summary: string
  /** Its other fields, as written. */
  detail: Array<{ label: string; text: string }>
  intention?: string
  refs: string[]
  approval_url: string
  mine: boolean
  /** The version shown (jgwill/Miadi#919); a decision sends it, and the connector refuses one on any other. */
  version: number
}

/** What approving a request does, by kind, so the person knows before they click. */
export function approvalEffect(r: ConnectorRecord): string {
  const b = r.body as Record<string, any>
  switch (r.kind) {
    case "run_request":
      return "Approving starts the task: a terminal session receives it, with your changes if you write any, within 5 minutes."
    case "review_operation_request":
      return b.operation === "create" ? `Approving creates a Miadi review of video ${b.video_id ?? ""}.`.replace(" .", ".") : `Approving runs the review operation "${b.operation}".`
    case "deep_diver_request":
      return "Approving marks the review version ready for Deep Diver."
    case "review_episode_link_request":
      return `Approving files the review in miadi-chronicle://${b.episode}.`
    case "inquiry_episode_request":
      return b.new_episode
        ? `Approving starts a new episode, "${b.new_episode.title}", and copies the ${b.visibility ?? "private"} folder into it.`
        : `Approving copies the ${b.visibility ?? "private"} folder into miadi-chronicle://${b.episode}.`
    case "work_proposal":
      return "Approving starts the work: a terminal session receives the proposal, with your changes if you write any, within 5 minutes."
    case "session_completion_proposal":
      return "Approving records the session ending. No pane is closed."
    default:
      return "Approving records your decision."
  }
}

const SUMMARY_FIELDS = ["desired_outcome", "task", "question", "desired_contribution", "text"]

function requestSummary(r: ConnectorRecord): { field?: string; text: string } {
  const b = r.body as Record<string, unknown>
  for (const f of SUMMARY_FIELDS) if (typeof b[f] === "string" && (b[f] as string).trim()) return { field: f, text: b[f] as string }
  return { text: "" }
}

function requestDetail(r: ConnectorRecord): Decision["detail"] {
  const skip = new Set(["title", requestSummary(r).field])
  const out: Decision["detail"] = []
  const add = (label: string, v: unknown) => {
    if (v === undefined || v === null || v === "") return
    const text = typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v)
    // A structure stays whole, so the page can show it as its parts.
    const limit = typeof v === "object" ? 40000 : 4000
    out.push({ label: label.replace(/_/g, " "), text: text.length > limit ? `${text.slice(0, limit - 1)}…` : text })
  }
  for (const [k, v] of Object.entries(r.body as Record<string, unknown>)) if (!skip.has(k)) add(k, v)
  return out
}

export interface ResearchReading {
  person: { id: string; name: string }
  /** The person's own saved reports, newest first. */
  shelf: ShelfEntry[]
  threads: ResearchThread[]
  /** Write tier: every request awaiting approval. Others: their own, waiting on an approver. */
  decisions: Decision[]
  may_approve: boolean
  /** Shelf folders with a weave but no owner recorded, for people who may write. */
  unowned: ShelfFolder[]
  notes: string[]
  read_at: string
}

const connectorStateDir = () => process.env.MIADI_CONNECTOR_STATE_DIR || "/srv/miadi/connector"
const connectorPublicUrl = () => (process.env.MIADI_CONNECTOR_PUBLIC_URL || "https://mcp.sanctuaireagentique.com").replace(/\/$/, "")

export function readLedger(dir: string = connectorStateDir()): ConnectorRecord[] {
  const path = join(dir, "ledger.jsonl")
  if (!existsSync(path)) return []
  const out: ConnectorRecord[] = []
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line.trim()) continue
    try {
      out.push(JSON.parse(line) as ConnectorRecord)
    } catch {
      /* a torn last line is skipped, as the connector does */
    }
  }
  return current(out)
}

export async function readShelf(inquiryRoot: string = resolveEnv().inquiryRoot): Promise<Array<{ name: string; weave: ArtefactWeave }>> {
  if (!existsSync(inquiryRoot)) return []
  const out: Array<{ name: string; weave: ArtefactWeave }> = []
  for (const entry of await readdir(inquiryRoot, { withFileTypes: true })) {
    if (!entry.isDirectory() || !existsSync(join(inquiryRoot, entry.name, ".weave.yaml"))) continue
    try {
      const weave = await readArtefactWeave(join(inquiryRoot, entry.name))
      if (weave) out.push({ name: entry.name, weave })
    } catch {
      /* an unreadable weave is not this page's to repair */
    }
  }
  return out
}

/** A folder's report, digested. A report that cannot be read is listed by its folder's name alone. */
function shelfEntry(root: string, f: { name: string; weave: ArtefactWeave }): ShelfEntry | null {
  const source = f.weave.source
  if (!source) return null
  let digest: ReportDigest
  try {
    digest = digestReport(readFileSync(join(root, f.name, source.file), "utf8"), f.name)
  } catch {
    digest = { title: folderTitle(f.name), titled: false, words: 0, minutes: 0, headings: [], sections: 0, sources: 0 }
  }
  return {
    ...digest,
    ref: `inquiry-artefact:${f.name}`,
    artefact: f.name,
    bytes: source.bytes,
    saved_at: source.saved_at,
    via: source.via,
    visibility: artefactVisibility(f.weave),
    ...(f.weave.circle ? { circle: f.weave.circle } : {}),
    ...(f.weave.issue ? { issue: f.weave.issue } : {}),
    ...(f.weave.issue_url ? { issue_url: f.weave.issue_url } : {}),
    episodes: f.weave.episodes.map((e) => e.number).filter((n): n is number => typeof n === "number"),
    refs: source.refs ?? [],
  }
}

const MAIN_DOCUMENTS = ["report.md", "README.md", "readme.md"]
const AGENT_NOTES = /^(AGENTS|CLAUDE)\.md$/i

/** A folder's visible files, without its hidden ones or links, and which one it is about. */
function folderEntry(root: string, f: { name: string; weave: ArtefactWeave }): ShelfFolder {
  const dir = join(root, f.name)
  let files = 0
  const documents: Array<{ path: string; size: number; mtime: number }> = []
  const walk = (at: string, depth: number) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      if (entry.name.startsWith(".") || entry.isSymbolicLink()) continue
      const full = join(at, entry.name)
      if (entry.isDirectory()) {
        if (depth < 3) walk(full, depth + 1)
      } else if (entry.isFile()) {
        files++
        if (depth === 0 && /\.md$/i.test(entry.name) && !AGENT_NOTES.test(entry.name)) {
          const st = statSync(full)
          documents.push({ path: entry.name, size: st.size, mtime: st.mtimeMs })
        }
      }
    }
  }
  try {
    walk(dir, 0)
  } catch {
    /* an unreadable folder is listed by its name */
  }
  const main = MAIN_DOCUMENTS.map((n) => documents.find((d) => d.path === n)).find(Boolean) ?? [...documents].sort((a, b) => b.size - a.size)[0]
  let digest: ReportDigest = { title: folderTitle(f.name), titled: false, words: 0, minutes: 0, headings: [], sections: 0, sources: 0 }
  let words = 0
  for (const d of documents) {
    if (d.size >= 4 * 1024 * 1024) continue
    try {
      const read = digestReport(readFileSync(join(dir, d.path), "utf8"), f.name)
      words += read.words
      if (d === main) digest = read
    } catch {
      /* listed by its name */
    }
  }
  const woven = f.weave.episodes.map((e) => e.related_at).filter(Boolean).sort().at(-1)
  return {
    ...digest,
    words,
    ref: `inquiry-artefact:${f.name}`,
    artefact: f.name,
    ...(f.weave.issue_url ? { issue_url: f.weave.issue_url } : {}),
    episodes: f.weave.episodes.map((e) => e.number).filter((n): n is number => typeof n === "number"),
    files,
    ...(main ? { main: main.path } : {}),
    ...(woven ?? main ? { at: woven ?? new Date(main!.mtime).toISOString() } : {}),
    thin: !main,
  }
}

const clip = (s: unknown, n = 140) => {
  const t = typeof s === "string" ? s.replace(/\s+/g, " ").trim() : ""
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

export function recordTitle(r: ConnectorRecord): string {
  const b = r.body as Record<string, unknown>
  return (
    clip(b.title) ||
    (r.kind === "session_completion_proposal" ? clip(b.reason) : "") ||
    clip(b.question) ||
    clip(b.task) ||
    clip(b.desired_contribution) ||
    clip(b.text) ||
    clip(b.verdict) ||
    clip(b.note) ||
    (b.video_id ? `Video ${b.video_id}` : "") ||
    (b.artefact ? String(b.artefact) : "") ||
    r.kind.replace(/_/g, " ")
  )
}

/** Read the same factory evidence as the connector; /research must not guess that a delivered brief is still queued. */
export function researchRequestProjection(r: ConnectorRecord, options: { recording?: boolean } = {}): RequestProjection | null {
  const queue = r.kind === "run_request" || r.kind === "work_proposal" ? readQueueState(r) : undefined
  return projectRequest(r, { ...options, ...(queue ? { queue } : {}) })
}

/** Where a record stands, in words that keep its kind: research, a circle's acceptance and an approval are different waits. */
export function recordStatus(r: ConnectorRecord, projection = researchRequestProjection(r)): Pick<ResearchItem, "status" | "standing"> {
  // A request's words come from the connector's projection, the same the card and the approval page show.
  if (projection) return { status: projection.label, standing: projection.standing }
  switch (r.kind) {
    case "inquiry":
      return r.state === "completed" ? { status: "Answered", standing: "done" } : { status: "Research pending, no approval needed", standing: "open" }
    case "handoff": {
      const to = r.to_circle ?? "the circle"
      if (r.state === "pending") return { status: `Waiting for ${to} to accept`, standing: "waiting" }
      if (r.state === "ready" || r.state === "in_progress") return { status: `${to}: ${r.state.replace("_", " ")}`, standing: "open" }
      if (r.state === "completed") return { status: `${to}: completed`, standing: "done" }
      return { status: `${to}: ${r.state ?? "recorded"}`, standing: r.state === "blocked" || r.state === "withdrawn" ? "stopped" : "open" }
    }
    case "research_artifact":
      return r.state === "completed" ? { status: "Report saved on the shelf", standing: "done" } : { status: "Report saved, not yet pushed", standing: "open" }
    case "source_intent": {
      const readiness = (r.body as { readiness?: string }).readiness
      return { status: readiness === "released_for_review" || r.state === "ready" ? "Source released for review" : `Source ${readiness ?? r.state ?? "registered"}`, standing: "open" }
    }
    default:
      return { status: "Recorded", standing: "done" }
  }
}

function recordLinks(r: ConnectorRecord): ResearchItem["links"] {
  const links: ResearchItem["links"] = []
  const b = r.body as Record<string, unknown>
  if (typeof b.issue_url === "string") links.push({ label: String(b.issue ?? "issue"), href: b.issue_url })
  for (const ref of r.refs) {
    const gh = /^([\w.-]+\/[\w.-]+)#(\d+)$/.exec(ref)
    if (gh) links.push({ label: ref, href: `https://github.com/${gh[1]}/issues/${gh[2]}` })
    else if (/^https?:\/\//.test(ref)) links.push({ label: ref.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48), href: ref })
  }
  return links.filter((l, i, all) => all.findIndex((x) => x.href === l.href) === i)
}

/** Union-find over refs: records citing each other, and folders with the records they name. */
function threadsOf(keys: string[], edges: Array<[string, string]>): Map<string, string[]> {
  const parent = new Map(keys.map((k) => [k, k]))
  const find = (k: string): string => {
    let p = parent.get(k)!
    while (p !== parent.get(p)) p = parent.get(p)!
    parent.set(k, p)
    return p
  }
  for (const [a, b] of edges) {
    if (!parent.has(a) || !parent.has(b)) continue
    const ra = find(a)
    const rb = find(b)
    if (ra !== rb) parent.set(rb, ra)
  }
  const groups = new Map<string, string[]>()
  for (const k of keys) {
    const r = find(k)
    groups.set(r, [...(groups.get(r) ?? []), k])
  }
  return groups
}

const ROOT_ORDER = ["research_artifact", "inquiry-artefact", "inquiry", "work_proposal", "source_intent"]

/** The decision, its outcome and whether a failed run may be run again, read from the request's projection. */
export function itemProjection(r: ConnectorRecord, p = researchRequestProjection(r)): Pick<ResearchItem, "projection" | "decision" | "rerun"> {
  if (!p) return {}
  return {
    projection: p,
    ...(p.decision
      ? {
          decision: {
            by: p.decision.by,
            choice: p.decision.choice,
            instructions: p.decision.instructions,
            outcome: p.outcome,
            at: p.decision.at,
            failure: p.failure,
            rerun_by: p.decision.rerun_by,
          },
        }
      : {}),
    ...(p.rerun.available ? { rerun: true } : {}),
  }
}

export async function readResearch(
  person: { id: string; name: string },
  options: { mayApprove: boolean; ledger?: ConnectorRecord[]; shelf?: Array<{ name: string; weave: ArtefactWeave }>; shelfRoot?: string },
): Promise<ResearchReading> {
  const notes: string[] = []
  const approvalBase = connectorPublicUrl()
  const ledger = options.ledger ?? readLedger()
  const shelf = options.shelf ?? (await readShelf())
  if (!ledger.length) notes.push("The connector ledger is empty or not readable on this host.")

  const mine = ledger.filter((r) => r.actor?.person_id === person.id)
  const folders = shelf.filter((f) => f.weave.owner?.person_id === person.id)
  const shelfRoot = options.shelfRoot ?? resolveEnv().inquiryRoot
  const shelfEntries = folders
    .map((f) => shelfEntry(shelfRoot, f))
    .filter((e): e is ShelfEntry => e !== null)
    .sort((a, b) => (b.saved_at ?? "").localeCompare(a.saved_at ?? ""))
  const digests = new Map(shelfEntries.map((e) => [e.artefact, e.title]))

  const items = new Map<string, ResearchItem>()
  const edges: Array<[string, string]> = []
  for (const r of mine) {
    const projection = researchRequestProjection(r)
    items.set(r.id, {
      ref: r.id,
      kind: r.kind,
      title: recordTitle(r),
      at: r.created_at,
      by: r.actor.client_name ? `${r.actor.name} through ${r.actor.client_name}` : r.actor.name,
      circle: r.to_circle ? `${r.from_circle ?? r.circle ?? "?"} → ${r.to_circle}` : r.circle,
      ...recordStatus(r, projection),
      visibility: (r.body as { visibility?: string }).visibility,
      links: recordLinks(r),
      refs: r.refs,
      ...itemProjection(r, projection),
    })
    for (const ref of [...r.refs, ...r.evidence_refs]) edges.push([r.id, ref])
    const b = r.body as { from?: string; to?: string; artefact?: string }
    if (b.from) edges.push([r.id, b.from])
    if (b.to) edges.push([r.id, b.to])
    if (b.artefact) edges.push([r.id, `inquiry-artefact:${b.artefact}`])
  }
  for (const f of folders) {
    const ref = `inquiry-artefact:${f.name}`
    const episodes = f.weave.episodes.map((e) => e.number).filter((n): n is number => typeof n === "number")
    items.set(ref, {
      ref,
      kind: "inquiry-artefact",
      title: digests.get(f.name) ?? folderTitle(f.name),
      artefact: f.name,
      issue: f.weave.issue,
      refs: f.weave.source?.refs ?? [],
      ...(f.weave.source ? { report: { bytes: f.weave.source.bytes, saved_at: f.weave.source.saved_at } } : {}),
      at: f.weave.source?.saved_at ?? "",
      by: f.weave.owner?.name,
      status: episodes.length ? `On the shelf, woven into ${episodes.map((n) => `miadi-chronicle://${n}`).join(", ")}` : "On the shelf, episode not assigned",
      standing: "open",
      visibility: artefactVisibility(f.weave) + (f.weave.circle ? ` (${f.weave.circle})` : ""),
      links: [
        ...(f.weave.issue_url ? [{ label: f.weave.issue ?? "issue", href: f.weave.issue_url }] : []),
        ...episodes.map((n) => ({ label: `miadi-chronicle://${n}`, href: `/chronicle/${n}` })),
      ],
    })
    for (const ref2 of f.weave.source?.refs ?? []) edges.push([ref, ref2])
  }

  const threads: ResearchThread[] = []
  for (const keys of threadsOf([...items.keys()], edges).values()) {
    const list = keys.map((k) => items.get(k)!).sort((a, b) => a.at.localeCompare(b.at))
    const root = [...list].sort((a, b) => {
      const ra = ROOT_ORDER.indexOf(a.kind)
      const rb = ROOT_ORDER.indexOf(b.kind)
      return (ra < 0 ? 99 : ra) - (rb < 0 ? 99 : rb) || a.at.localeCompare(b.at)
    })[0]
    const folder = list.find((i) => i.kind === "inquiry-artefact")
    threads.push({ title: root.title, visibility: folder?.visibility ?? root.visibility ?? "private", items: list })
  }
  threads.sort((a, b) => (b.items.at(-1)?.at ?? "").localeCompare(a.items.at(-1)?.at ?? ""))

  const awaiting = ledger.filter((r) => APPROVABLE_KINDS.has(r.kind) && r.approval_state === "awaiting_approval")
  const decisions: Decision[] = awaiting
    .filter((r) => options.mayApprove || r.actor?.person_id === person.id)
    .map((r) => ({
      ref: r.id,
      kind: r.kind,
      title: recordTitle(r),
      by: r.actor.name,
      at: r.created_at,
      circle: r.circle,
      effect: approvalEffect(r),
      summary: requestSummary(r).text,
      detail: requestDetail(r),
      intention: r.intention,
      refs: r.refs,
      approval_url: `${approvalBase}/approve/${encodeURIComponent(r.id)}`,
      mine: r.actor?.person_id === person.id,
      version: typeof r.version === "number" && r.version >= 1 ? r.version : 1,
    }))
    .sort((a, b) => b.at.localeCompare(a.at))

  const unowned = options.mayApprove
    ? shelf
        .filter((f) => !f.weave.owner)
        .map((f) => folderEntry(shelfRoot, f))
        // What names itself comes first, then what has something to read, newest first.
        .sort((a, b) => Number(b.titled) - Number(a.titled) || Number(a.thin) - Number(b.thin) || (b.at ?? "").localeCompare(a.at ?? ""))
    : []

  return { person, shelf: shelfEntries, threads, decisions, may_approve: options.mayApprove, unowned, notes, read_at: new Date().toISOString() }
}
