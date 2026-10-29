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

import { existsSync, readFileSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { artefactVisibility, readArtefactWeave, resolveEnv, type ArtefactWeave } from "@miadi/inquiry-weave"
import { current, type ConnectorRecord } from "@miadi/connector/records"

export const APPROVABLE_KINDS = new Set([
  "run_request",
  "review_operation_request",
  "deep_diver_request",
  "review_episode_link_request",
  "work_proposal",
  "session_completion_proposal",
  "inquiry_episode_request",
])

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
    out.push({ label: label.replace(/_/g, " "), text: text.length > 4000 ? `${text.slice(0, 3999)}…` : text })
  }
  for (const [k, v] of Object.entries(r.body as Record<string, unknown>)) if (!skip.has(k)) add(k, v)
  return out
}

export interface ResearchReading {
  person: { id: string; name: string }
  threads: ResearchThread[]
  /** Write tier: every request awaiting approval. Others: their own, waiting on an approver. */
  decisions: Decision[]
  may_approve: boolean
  /** Shelf folders with a weave but no owner recorded, for people who may write. */
  unowned: Array<{ ref: string; title: string; issue_url?: string; episodes: number[] }>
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

const clip = (s: unknown, n = 140) => {
  const t = typeof s === "string" ? s.replace(/\s+/g, " ").trim() : ""
  return t.length > n ? `${t.slice(0, n - 1)}…` : t
}

export function recordTitle(r: ConnectorRecord): string {
  const b = r.body as Record<string, unknown>
  return (
    clip(b.title) ||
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

/** Where a record stands, in words that keep its kind: research, a circle's acceptance and an approval are different waits. */
export function recordStatus(r: ConnectorRecord): Pick<ResearchItem, "status" | "standing"> {
  const outcome = (r.completion_receipt as { outcome?: string } | undefined)?.outcome
  const changes = (r.completion_receipt as { decision?: string } | undefined)?.decision === "approve_with_changes" ? " with changes" : ""
  if (APPROVABLE_KINDS.has(r.kind)) {
    if (r.approval_state === "awaiting_approval") return { status: "Awaiting approval", standing: "waiting" }
    if (r.approval_state === "declined") return { status: "Declined", standing: "stopped" }
    if (r.approval_state === "revision_requested") return { status: "Sent back for revision", standing: "waiting" }
    if (r.approval_state === "approved") {
      if (r.state === "blocked") return { status: `Approved${changes}, run failed${outcome && outcome !== "failed" ? ` (${outcome})` : ""}`, standing: "stopped" }
      if (r.state === "in_progress") return { status: `Approved${changes}, ${outcome ?? "running"}`, standing: "open" }
      return { status: `Approved${changes}${outcome ? `, ${outcome.replace(/_/g, " ")}` : ""}`, standing: "done" }
    }
  }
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

export async function readResearch(
  person: { id: string; name: string },
  options: { mayApprove: boolean; ledger?: ConnectorRecord[]; shelf?: Array<{ name: string; weave: ArtefactWeave }> },
): Promise<ResearchReading> {
  const notes: string[] = []
  const approvalBase = connectorPublicUrl()
  const ledger = options.ledger ?? readLedger()
  const shelf = options.shelf ?? (await readShelf())
  if (!ledger.length) notes.push("The connector ledger is empty or not readable on this host.")

  const mine = ledger.filter((r) => r.actor?.person_id === person.id)
  const folders = shelf.filter((f) => f.weave.owner?.person_id === person.id)

  const items = new Map<string, ResearchItem>()
  const edges: Array<[string, string]> = []
  for (const r of mine) {
    items.set(r.id, {
      ref: r.id,
      kind: r.kind,
      title: recordTitle(r),
      at: r.created_at,
      by: r.actor.client_name ? `${r.actor.name} through ${r.actor.client_name}` : r.actor.name,
      circle: r.to_circle ? `${r.from_circle ?? r.circle ?? "?"} → ${r.to_circle}` : r.circle,
      ...recordStatus(r),
      visibility: (r.body as { visibility?: string }).visibility,
      links: recordLinks(r),
      refs: r.refs,
      ...(r.completion_receipt && APPROVABLE_KINDS.has(r.kind)
        ? {
            decision: {
              by: (r.completion_receipt as any).decided_by?.name,
              choice: (r.completion_receipt as any).decision,
              instructions: (r.completion_receipt as any).instructions ?? (r.completion_receipt as any).note,
              outcome: (r.completion_receipt as any).outcome,
              at: (r.completion_receipt as any).decided_at,
              ...((r.completion_receipt as any).outcome === "failed"
                ? { failure: String((r.completion_receipt as any).response?.message ?? (r.completion_receipt as any).message ?? (r.completion_receipt as any).response?.error ?? "the door it called refused") }
                : {}),
              ...((r.completion_receipt as any).rerun_by?.name ? { rerun_by: (r.completion_receipt as any).rerun_by.name } : {}),
            },
            ...(r.approval_state === "approved" && r.state === "blocked" ? { rerun: true } : {}),
          }
        : {}),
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
      title: f.name,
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
    }))
    .sort((a, b) => b.at.localeCompare(a.at))

  const unowned = options.mayApprove
    ? shelf
        .filter((f) => !f.weave.owner)
        .map((f) => ({
          ref: `inquiry-artefact:${f.name}`,
          title: f.name,
          issue_url: f.weave.issue_url,
          episodes: f.weave.episodes.map((e) => e.number).filter((n): n is number => typeof n === "number"),
        }))
    : []

  return { person, threads, decisions, may_approve: options.mayApprove, unowned, notes, read_at: new Date().toISOString() }
}
