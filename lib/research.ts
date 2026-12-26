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
import { activeShares, artefactVisibility, readArtefactWeave, resolveChronicleEnv, type ArtefactWeave } from "@miadi/inquiry-weave"
import { folderTitle } from "@miadi/connector/research-digest"
import { listingFor, sharedWithACircle, shelfAccess, shelfListing, type ShelfListing } from "@miadi/connector/research-shelf"
import { defaultRuntime, settlementOf } from "@miadi/connector/runtime-steer"
import { recordShares } from "@miadi/connector/record-shares"
import { current, projectRequest, readQueueState, APPROVABLE, type ConnectorRecord, type RequestProjection } from "@miadi/connector/records"
import { changedOf, changedViewOf, chipsOf, completionEffect, declaredOf, type CapabilityChip, type ChangedView } from "@miadi/connector/capabilities"

/** The kinds a person decides, as the connector's approval door defines them (jgwill/Miadi#889). */
export const APPROVABLE_KINDS: ReadonlySet<string> = APPROVABLE
export type { RequestProjection, CapabilityChip, ChangedView }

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

export type { ShelfListing }
export type { ShareRoute, ShelfAccess } from "@miadi/connector/research-shelf"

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
  /** A run or proposal: the capabilities the mission names, each with its page and relation (jgwill/Miadi#993). */
  capabilities?: CapabilityChip[]
  /** A session ending: what its commits changed, set against what its mission declared, and what approving files (jgwill/Miadi#993). */
  changed?: ChangedView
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
      if (b.operation === "create") return `Approving creates a Miadi review of video ${b.video_id ?? ""}.`.replace(" .", ".")
      if (b.operation === "new_version") return "Approving asks the review service to write a new version of the review."
      if (b.operation === "import_markdown") return "Approving stores the text above as a new version of the review."
      if (b.operation === "store_transcript") return "Approving stores the text above as the review's transcript."
      return `Approving runs the review operation "${b.operation}".`
    case "deep_diver_request":
      return "Approving marks the review version ready for Deep Diver."
    case "review_episode_link_request":
      return `Approving files the review in miadi-chronicle://${b.episode}.`
    case "episode_request":
      return b.operation === "mint"
        ? `Approving starts a new episode, "${b.title}".`
        : `Approving relates miadi-chronicle://${b.episode} to miadi-chronicle://${b.to}, with the sentence above.`
    case "media_delivery_request":
      return `Approving stores "${b.title}" (${b.mime_type}) for miadi-chronicle://${b.episode} and writes its address in ${b.record}. Any person signed in to Miadi who has the address can open it.${b.visitors ? " The episode's page names it to visitors." : ""}`
    case "inquiry_episode_request":
      return b.new_episode
        ? `Approving starts a new episode, "${b.new_episode.title}", and copies the ${b.visibility ?? "private"} folder into it.`
        : `Approving copies the ${b.visibility ?? "private"} folder into miadi-chronicle://${b.episode}.`
    case "work_proposal":
      return "Approving starts the work: a terminal session receives the proposal, with your changes if you write any, within 5 minutes."
    case "session_completion_proposal":
      return completionEffect(r, "Approving records the session ending. No pane is closed.")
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
  // Capabilities are shown as rows with their pages, never as the JSON the ledger keeps (jgwill/Miadi#993).
  const skip = new Set(["title", "capabilities", "changed_capabilities", requestSummary(r).field])
  const out: Decision["detail"] = []
  const add = (label: string, v: unknown) => {
    if (v === undefined || v === null || v === "") return
    const text = typeof v === "string" ? v : typeof v === "number" || typeof v === "boolean" ? String(v) : JSON.stringify(v)
    // A structure stays whole, so the page can show it as its parts. A version or a transcript a person is asked to
    // approve stays whole too: what is approved is what was read (jgwill/Miadi#961).
    const limit = label === "markdown" || label === "transcript" ? 800_000 : typeof v === "object" ? 40000 : 4000
    out.push({ label: label.replace(/_/g, " "), text: text.length > limit ? `${text.slice(0, limit - 1)}…` : text })
  }
  for (const [k, v] of Object.entries(r.body as Record<string, unknown>)) if (!skip.has(k)) add(k, v)
  return out
}

/** A record someone else made and shared with this person, directly or through a talking circle they sit in (jgwill/Miadi#1005). */
export interface SharedRecord {
  ref: string
  kind: string
  title: string
  /** Its author. */
  by: string
  at: string
  routes: Array<{ via: "person" | "circle"; circle?: string; circle_name?: string; by: string }>
}

export interface ResearchReading {
  person: { id: string; name: string }
  /** The person's own folders on the shelf, newest first, each with whom it is shared with now. */
  shelf: ShelfListing[]
  /** What other people shared with this person or with a circle they sit in, newest first, each with `access.routes` (jgwill/Miadi#1005). */
  shared: ShelfListing[]
  threads: ResearchThread[]
  /** Write tier: every request awaiting approval. Others: their own, waiting on an approver. */
  decisions: Decision[]
  may_approve: boolean
  /** Shelf folders with a weave but no owner recorded, for people who may write. */
  unowned: ShelfListing[]
  notes: string[]
  /** Records other people shared with this person or with a circle they sit in, newest first. */
  shared_records: SharedRecord[]
  /** The episode each talking circle in `shared` and `shared_records` was opened for, by circle id: the Shared tab filters by it (jgwill/Miadi#1237). */
  circle_episodes?: Record<string, number>
  /** The connector's page of any record, `<base>/<id>`: read there by its author, the people and circles it is shared with, and the read tier (jgwill/Miadi#1005). */
  record_page_base: string
  read_at: string
}

/** What a decision shows of capabilities: the ones a mission names, or what a completion's commits changed. */
function decisionCapabilities(r: ConnectorRecord): Pick<Decision, "capabilities" | "changed"> {
  if (r.kind === "run_request" || r.kind === "work_proposal") {
    const chips = chipsOf(declaredOf(r))
    return chips.length ? { capabilities: chips } : {}
  }
  if (r.kind === "session_completion_proposal") {
    const changed = changedOf(r)
    return changed ? { changed: changedViewOf(changed) } : {}
  }
  return {}
}

const connectorStateDir = () => process.env.MIADI_CONNECTOR_STATE_DIR || "/srv/miadi/connector"
export const connectorPublicUrl = () => (process.env.MIADI_CONNECTOR_PUBLIC_URL || "https://mcp.sanctuaireagentique.com").replace(/\/$/, "")

/** The connector's approval page for a record: where its decision is read, and taken by a person who may. */
export const approvalUrlOf = (id: string): string => `${connectorPublicUrl()}/approve/${encodeURIComponent(id)}`

/** Where the connector shows any record, `<base>/<id>`, to its author, whom it is shared with and the read tier. */
export const recordPageBase = (): string => `${connectorPublicUrl()}/records`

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

export async function readShelf(inquiryRoot: string = resolveChronicleEnv().inquiryRoot): Promise<Array<{ name: string; weave: ArtefactWeave }>> {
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

/** A forwarded steer as its evidence says it stands now, the same reading the connector settles its ledger by (jgwill/Miadi#930). */
function settledSteer(r: ConnectorRecord): ConnectorRecord {
  if (r.kind !== "session_steer_request") return r
  const settled = settlementOf(defaultRuntime(), r)
  return settled ? { ...r, state: settled.state, completion_receipt: { ...r.completion_receipt, outcome: settled.outcome, message: settled.message } } : r
}

/** Read the same factory evidence as the connector; /research must not guess that a delivered brief is still queued. */
export function researchRequestProjection(record: ConnectorRecord, options: { recording?: boolean } = {}): RequestProjection | null {
  const r = settledSteer(record)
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

const newestFirst = (a: ShelfListing, b: ShelfListing) => (b.at ?? "").localeCompare(a.at ?? "")

/**
 * What reaches this person from others: shared with them, or with a circle they sit in now, newest
 * first, each with its routes. Their circles are read only when a folder someone else owns is shared
 * with a circle; when they cannot be read, `notes` says so and the circle shares are not listed.
 */
export async function sharedWithPerson(
  person: { id: string },
  options: { shelf?: Array<{ name: string; weave: ArtefactWeave }>; shelfRoot?: string; circles?: () => Promise<Iterable<string>> } = {},
): Promise<{ shared: ShelfListing[]; notes: string[] }> {
  const notes: string[] = []
  const shelf = options.shelf ?? (await readShelf())
  const shelfRoot = options.shelfRoot ?? resolveChronicleEnv().inquiryRoot
  const others = shelf.filter((f) => f.weave.owner && f.weave.owner.person_id !== person.id)
  let circles: Iterable<string> = []
  if (options.circles && others.some((f) => sharedWithACircle(f.weave))) {
    try {
      circles = await options.circles()
    } catch (error) {
      notes.push(`Your circles could not be read (${error instanceof Error ? error.message : String(error)}), so what reaches you through a circle is not listed.`)
    }
  }
  const reader = { id: person.id, api_tier: null, circles }
  const shared = others
    .flatMap((f) => {
      const access = shelfAccess(f.weave, reader)
      return access?.as === "shared" ? [listingFor(shelfListing(shelfRoot, f.name, f.weave), f.weave, access)] : []
    })
    .sort(newestFirst)
  return { shared, notes }
}

/**
 * The episode each of these talking circles was opened for, by circle id. Each circle is read once; one opened for
 * no episode, or that cannot be read, is left out, and what reaches the reader through it still lists.
 */
export async function circleEpisodesOf(ids: Iterable<string>, circleEpisode: (id: string) => Promise<number | undefined>): Promise<Record<string, number>> {
  const out: Record<string, number> = {}
  for (const id of new Set(ids)) {
    const n = await circleEpisode(id).catch(() => undefined)
    if (typeof n === "number") out[id] = n
  }
  return out
}

/** One report shared with a circle, as the circle's page lists it to its members. */
export interface CircleShare {
  artefact: string
  title: string
  owner?: { person_id: string; name?: string }
  by: { person_id: string; name?: string }
  at: string
  words: number
  issue?: string
  issue_url?: string
}

/** The reports shared with one circle now, newest share first: what its members read through it. */
export function sharedWithCircle(circleId: string, options?: Parameters<typeof sharedWithCircles>[1]): Promise<CircleShare[]> {
  return sharedWithCircles([circleId], options)
}

/** One entry per report, even if several of the reader's circles received it. */
export async function sharedWithCircles(circleIds: string[], options: { shelf?: Array<{ name: string; weave: ArtefactWeave }>; shelfRoot?: string } = {}): Promise<CircleShare[]> {
  if (!circleIds.length) return []
  const circles = new Set(circleIds)
  const shelf = options.shelf ?? (await readShelf())
  const shelfRoot = options.shelfRoot ?? resolveChronicleEnv().inquiryRoot
  return shelf
    .flatMap((f) => {
      const share = activeShares(f.weave).find((x) => x.circle && circles.has(x.circle))
      if (!share) return []
      const listing = shelfListing(shelfRoot, f.name, f.weave)
      return [{ artefact: f.name, title: listing.title, ...(listing.owner ? { owner: listing.owner } : {}), by: share.by, at: share.at, words: listing.words, ...(listing.issue ? { issue: listing.issue } : {}), ...(listing.issue_url ? { issue_url: listing.issue_url } : {}) }]
    })
    .sort((a, b) => b.at.localeCompare(a.at))
}

/**
 * Records other people shared with this person, directly or through a circle they sit in: the rule the
 * connector's record page reads by (`@miadi/connector/record-shares`). The circles are read only when a
 * record is shared with one, and when they cannot be read the notes say so.
 */
export async function recordsSharedWith(
  person: { id: string },
  ledger: ConnectorRecord[],
  circles: (() => Promise<Iterable<string>>) | undefined,
  notes: string[],
  circleName?: (id: string) => Promise<string | undefined>,
): Promise<SharedRecord[]> {
  const linksFrom = new Map<string, ConnectorRecord[]>()
  for (const l of ledger) {
    const from = l.kind === "link" ? (l.body as { from?: unknown }).from : undefined
    if (typeof from === "string") linksFrom.set(from, [...(linksFrom.get(from) ?? []), l])
  }
  const candidates = ledger
    .filter((r) => r.kind !== "link" && r.actor?.person_id !== person.id && linksFrom.has(r.id))
    .map((r) => ({ r, shares: recordShares(r, linksFrom.get(r.id)!) }))
    .filter((c) => c.shares.length)
  let seats = new Set<string>()
  if (circles && candidates.some((c) => c.shares.some((s) => s.circle))) {
    try {
      seats = new Set(await circles())
    } catch {
      notes.push("Your talking circles could not be read, so records shared with a circle are not listed.")
    }
  }
  const listed = candidates.flatMap(({ r, shares }) => {
    const routes = shares.filter((s) => s.person_id === person.id || (s.circle !== undefined && seats.has(s.circle)))
    return routes.length ? [{ r, routes }] : []
  })
  // A circle is named as the wheel names it, read once per circle a listed record reaches the reader through.
  const names = new Map<string, string | undefined>()
  for (const id of new Set(listed.flatMap(({ routes }) => routes.flatMap((s) => (s.circle ? [s.circle] : []))))) {
    names.set(id, circleName ? await circleName(id).catch(() => undefined) : undefined)
  }
  return listed
    .map(({ r, routes }) => ({
      ref: r.id,
      kind: r.kind,
      title: recordTitle(r),
      by: r.actor.name,
      at: r.created_at,
      routes: routes.map((s) => {
        if (!s.circle) return { via: "person" as const, by: s.by }
        const name = names.get(s.circle)
        return { via: "circle" as const, circle: s.circle, ...(name ? { circle_name: name } : {}), by: s.by }
      }),
    }))
    .sort((a, b) => b.at.localeCompare(a.at))
}

/** A request awaiting a decision, as /research and a review's page show it before the person decides. */
export function decisionOf(r: ConnectorRecord, personId: string): Decision {
  return {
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
    approval_url: approvalUrlOf(r.id),
    mine: r.actor?.person_id === personId,
    ...decisionCapabilities(r),
    version: typeof r.version === "number" && r.version >= 1 ? r.version : 1,
  }
}

export async function readResearch(
  person: { id: string; name: string },
  options: {
    mayApprove: boolean
    ledger?: ConnectorRecord[]
    shelf?: Array<{ name: string; weave: ArtefactWeave }>
    shelfRoot?: string
    /** The talking circles the person sits in now; read only when a folder someone else owns is shared with a circle. */
    circles?: () => Promise<Iterable<string>>
    /** A circle's name, for a record shared through it. */
    circleName?: (id: string) => Promise<string | undefined>
    /** The episode a circle was opened for, for the Shared tab's filter by episode (jgwill/Miadi#1237). */
    circleEpisode?: (id: string) => Promise<number | undefined>
  },
): Promise<ResearchReading> {
  const notes: string[] = []
  const approvalBase = connectorPublicUrl()
  const ledger = options.ledger ?? readLedger()
  const shelf = options.shelf ?? (await readShelf())
  if (!ledger.length) notes.push("The connector ledger is empty or not readable on this host.")

  const mine = ledger.filter((r) => r.actor?.person_id === person.id)
  const folders = shelf.filter((f) => f.weave.owner?.person_id === person.id)
  const shelfRoot = options.shelfRoot ?? resolveChronicleEnv().inquiryRoot
  const shelfEntries = folders.map((f) => listingFor(shelfListing(shelfRoot, f.name, f.weave), f.weave, { as: "owner", routes: [] })).sort(newestFirst)

  const { shared, notes: sharedNotes } = await sharedWithPerson(person, { shelf, shelfRoot, ...(options.circles ? { circles: options.circles } : {}) })
  notes.push(...sharedNotes)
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
    .map((r) => decisionOf(r, person.id))
    .sort((a, b) => b.at.localeCompare(a.at))

  const unowned = options.mayApprove
    ? shelf
        .filter((f) => !f.weave.owner)
        .map((f) => shelfListing(shelfRoot, f.name, f.weave))
        // What names itself comes first, then what has something to read, newest first.
        .sort((a, b) => Number(b.titled) - Number(a.titled) || Number(a.kind === "notes") - Number(b.kind === "notes") || (b.at ?? "").localeCompare(a.at ?? ""))
    : []

  const shared_records = await recordsSharedWith(person, ledger, options.circles, notes, options.circleName)
  const throughCircles = [...shared.flatMap((s) => s.access?.routes ?? []), ...shared_records.flatMap((r) => r.routes)].flatMap((r) => (r.via === "circle" && r.circle ? [r.circle] : []))
  const circle_episodes = options.circleEpisode && throughCircles.length ? await circleEpisodesOf(throughCircles, options.circleEpisode) : undefined
  return { person, shelf: shelfEntries, shared, threads, decisions, may_approve: options.mayApprove, unowned, notes, shared_records, ...(circle_episodes ? { circle_episodes } : {}), record_page_base: `${approvalBase}/records`, read_at: new Date().toISOString() }
}
