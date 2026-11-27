import { sql, type ReviewRow } from "@/lib/db"
import { sendFactoryWebhook } from "@/lib/factory-webhook"

let schemaPromise: Promise<void> | undefined
export function ensureWorkflowSchema() {
  return schemaPromise ??= (async () => {
    const rows = await sql`SELECT count(*)::int AS count FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'reviews' AND column_name = ANY(${["kind", "workflow_kind", "workflow_version", "workflow_requested_at", "workflow_requested_by", "workflow_status", "workflow_at", "kind_suggestion", "kind_suggestion_confidence", "kind_suggestion_by", "kind_suggestion_at", "transcript_speakers"]})` as { count: number }[]
    const tables = await sql`SELECT to_regclass('public.review_editors') IS NOT NULL AS exists` as { exists: boolean }[]
    if (rows[0]?.count !== 12 || !tables[0]?.exists) throw new Error("Workflow schema migration is required.")
  })().catch((error) => { schemaPromise = undefined; throw error })
}

export class WorkflowError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}
export const personNamePattern = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u
export function ownerName() {
  const name = process.env.PORTAL_USER ?? ""
  return personNamePattern.test(name) ? name : "Guillaume"
}
export function validateActor(value: unknown) {
  if (typeof value !== "string" || !personNamePattern.test(value.trim())) throw new WorkflowError("Invalid name.")
  return value.trim()
}
export type ReviewKind = { kind: string; label: string; description: string; endpoint?: string }
export const fallbackKinds: ReviewKind[] = [
  { kind: "ui-screenwalk", label: "Interface screenwalk", description: "A person walks a Miadi interface on screen and says what should change in it." },
  { kind: "deep-diver", label: "Deep Diver", description: "The review and its video become a notebook whose media land in the episode that holds the review." },
  { kind: "explainer-feedback", label: "Explainer feedback", description: "A person comments aloud on a Deep Diver explainer video, and each point goes to the repository that owns the change before the notebook is made again." },
  { kind: "decomposition-chain", label: "Decomposition chain", description: "The review is decomposed into the person's points and the lanes that carry them, each linked to its episode." },
  { kind: "research-inquiry", label: "Research inquiry screenwalk", description: "An academic inquiry walked on screen: its questions, methods, sources and relations, surveyed into a proposed second version. It asks for no interface change." },
  { kind: "software-factory-pattern-review", label: "Software Factory pattern review", description: "A review of the software factory pipeline itself: recurring patterns, weak spots, better ways of working, and prompt or process changes that should improve future implementation." },
  { kind: "inspiration", label: "Inspiration", description: "Keep an idea for later: note the useful moment, its timestamp, and where you might apply it." },
  { kind: "production-brief", label: "Production brief", description: "Plan an internal production: name the intended piece, its source material, and the next editorial decision. A brief does not authorize production." },
]
let catalog: { kinds: ReviewKind[]; fallback: boolean; expires: number } | undefined
export async function getReviewKinds() {
  if (catalog && catalog.expires > Date.now()) return catalog
  try {
    if (!process.env.MIADI_FACTORY_WEBHOOK_URL) throw new Error("Not configured")
    const response = await fetch(new URL("/api/factory/review-workflow", process.env.MIADI_FACTORY_WEBHOOK_URL), { signal: AbortSignal.timeout(5000), cache: "no-store", redirect: "error" })
    if (!response.ok) throw new Error("Catalog unavailable")
    const data = await response.json()
    if (!Array.isArray(data.kinds) || !data.kinds.length || !data.kinds.every((entry: ReviewKind) => entry && typeof entry.kind === "string" && typeof entry.label === "string" && typeof entry.description === "string" && (entry.endpoint === undefined || typeof entry.endpoint === "string"))) throw new Error("Invalid catalog")
    const factoryKinds = data.kinds as ReviewKind[]
    const factoryKindIds = new Set(factoryKinds.map((entry) => entry.kind))
    catalog = { kinds: [...factoryKinds, ...fallbackKinds.filter((entry) => !factoryKindIds.has(entry.kind))], fallback: false, expires: Date.now() + 300_000 }
  } catch {
    catalog = { kinds: fallbackKinds, fallback: true, expires: Date.now() + 300_000 }
  }
  return catalog
}
export async function validateKind(kind: unknown): Promise<string | null> {
  if (kind === null) return null
  if (typeof kind !== "string" || !(await getReviewKinds()).kinds.some((entry) => entry.kind === kind)) throw new WorkflowError("Unknown review kind.")
  return kind
}
export async function endpointFor(kind: string) {
  const configured = process.env.MIADI_FACTORY_WEBHOOK_URL
  if (!configured) return null
  const origin = new URL(configured).origin
  const entry = (await getReviewKinds()).kinds.find((entry) => entry.kind === kind)
  if (!entry) throw new WorkflowError("Unknown review kind.")
  let url: URL
  try { url = new URL(entry.endpoint ?? "/api/factory/review-workflow", origin) }
  catch { throw new WorkflowError("not sent · endpoint outside the factory") }
  if (url.origin !== origin || url.username || url.password) throw new WorkflowError("not sent · endpoint outside the factory")
  return url.toString()
}
export async function getWorkflowReview(id: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new WorkflowError("Invalid review id.")
  const rows = await sql`SELECT * FROM reviews WHERE id = ${id} LIMIT 1` as ReviewRow[]
  if (!rows[0]) throw new WorkflowError("Review not found.", 404)
  return rows[0]
}
export async function setReviewKind(id: string, value: unknown) {
  const kind = await validateKind(value)
  await getWorkflowReview(id)
  const rows = await sql`UPDATE reviews SET kind = ${kind} WHERE id = ${id} AND workflow_version IS NULL RETURNING *` as ReviewRow[]
  if (!rows.length) throw new WorkflowError("Withdraw first to change the kind.", 409)
  return rows[0]
}
export async function saveReviewStatusSelection(id: string, value: unknown) {
  if (typeof value !== "string" || value.trim().length > 80 || /[\u0000-\u001f\u007f]/.test(value)) return { ok: false as const, message: "Use a single line of up to 80 characters." }
  const status = value.trim() || null
  await getWorkflowReview(id)
  const rows = await sql`UPDATE reviews SET review_status = ${status} WHERE id = ${id} RETURNING review_status` as { review_status: string | null }[]
  if (!rows.length) return { ok: false as const, message: "Review not found." }
  return { ok: true as const, status: rows[0].review_status }
}
export type KindSaveResult = { ok: true; kind: string | null } | { ok: false; message: string }

export async function saveReviewKindSelection(id: string, selection: FormDataEntryValue | null): Promise<KindSaveResult> {
  if (typeof selection !== "string") return { ok: false, message: "Choose a kind before saving." }
  try {
    const saved = await setReviewKind(id, selection === "" ? null : selection)
    return { ok: true, kind: saved.kind ?? null }
  } catch (error) {
    if (!(error instanceof WorkflowError)) throw error
    return { ok: false, message: error.message }
  }
}

export async function setKindSuggestion(id: string, value: unknown, confidence: unknown, actor: unknown) {
  const kind = await validateKind(value)
  const by = kind === null ? null : validateActor(actor)
  if (kind !== null && (typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1)) throw new WorkflowError("Confidence must be between 0 and 1.")
  await getWorkflowReview(id)
  const rows = await sql`UPDATE reviews SET kind_suggestion = ${kind}, kind_suggestion_confidence = ${kind === null ? null : confidence}, kind_suggestion_by = ${kind === null ? null : by}, kind_suggestion_at = ${kind === null ? null : new Date().toISOString()} WHERE id = ${id} RETURNING *` as ReviewRow[]
  return rows[0]
}
export async function setReviewWorkflow(id: string, input: { start: boolean; version?: number; by: string; kind: "person" | "agent" }) {
  const by = validateActor(input.by)
  const review = await getWorkflowReview(id)
  const pending = review.workflow_version != null
  if (!input.start && !pending) return review
  const kind = pending ? review.workflow_kind : review.kind
  if (!kind || kind === "deep-diver") throw new WorkflowError("Choose a workflow kind; Deep Diver uses its existing control.")
  const version = input.start ? input.version ?? review.latest_version : review.workflow_version!
  if (!Number.isInteger(version) || version <= 0) throw new WorkflowError("Version must be a positive integer.")
  if (input.start && pending && version < review.workflow_version!) throw new WorkflowError("Cannot replace a pending workflow with an older version.", 409)
  const versions = await sql`SELECT title FROM review_versions WHERE review_id = ${id} AND version = ${version}` as { title: string | null }[]
  if (!versions.length) throw new WorkflowError("Version not found.", 404)
  const event = input.start ? "review.workflow_requested" : "review.workflow_withdrawn"
  const requestedAt = input.start ? new Date().toISOString() : review.workflow_requested_at ?? new Date().toISOString()
  let status: string
  try {
    const endpoint = await endpointFor(kind)
    status = endpoint ? await sendFactoryWebhook(endpoint, event, JSON.stringify({
      event, kind, review: { id, version, title: versions[0].title ?? review.title, video_url: review.video_url },
      requested_by: { kind: input.kind, name: by }, requested_at: new Date(requestedAt).toISOString(), sent_at: new Date().toISOString(),
    }), new Set(input.start ? ["queued", "updated", "already-queued"] : ["cancelled", "not-pending"])) : "not configured"
  } catch (error) {
    if (!(error instanceof WorkflowError)) throw error
    status = error.message
  }
  const accepted = input.start ? ["queued", "updated", "already-queued"].includes(status) : ["cancelled", "not-pending"].includes(status)
  if (!input.start && !accepted) status = `withdraw · ${status}`
  const at = new Date().toISOString()
  // Compare the snapshot so a concurrent edit cannot silently replace newer workflow state.
  const rows = await sql`UPDATE reviews SET
    workflow_kind = ${accepted ? input.start ? kind : null : review.workflow_kind ?? null},
    workflow_version = ${accepted ? input.start ? version : null : review.workflow_version ?? null},
    workflow_requested_at = ${accepted ? input.start ? requestedAt : null : review.workflow_requested_at ?? null},
    workflow_requested_by = ${accepted ? input.start ? by : null : review.workflow_requested_by ?? null},
    workflow_status = ${status}, workflow_at = ${at}
    WHERE id = ${id} AND workflow_version IS NOT DISTINCT FROM ${review.workflow_version ?? null}
      AND workflow_at IS NOT DISTINCT FROM ${review.workflow_at ?? null}::timestamptz
      AND kind IS NOT DISTINCT FROM ${review.kind ?? null}
    RETURNING *` as ReviewRow[]
  if (!rows.length) throw new WorkflowError("Review changed during delivery. Reload before trying again.", 409)
  return rows[0]
}
export function serializeWorkflowFields(review: ReviewRow) {
  return {
    kind: review.kind ?? null, review_status: review.review_status ?? null, workflow_kind: review.workflow_kind ?? null,
    workflow_version: review.workflow_version ?? null, workflow_requested_at: review.workflow_requested_at ?? null,
    workflow_requested_by: review.workflow_requested_by ?? null, workflow_status: review.workflow_status ?? null,
    workflow_at: review.workflow_at ?? null, kind_suggestion: review.kind_suggestion ?? null,
    kind_suggestion_confidence: review.kind_suggestion_confidence ?? null, kind_suggestion_by: review.kind_suggestion_by ?? null,
    kind_suggestion_at: review.kind_suggestion_at ?? null, transcript_speakers: review.transcript_speakers ?? null,
  }
}
