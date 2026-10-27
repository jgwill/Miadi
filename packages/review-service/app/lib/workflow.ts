import { sql, type ReviewRow } from "@/lib/db"
import { sendFactoryWebhook } from "@/lib/factory-webhook"

let schemaPromise: Promise<void> | undefined
/**
 * Once per process: the twelve review columns and the review_editors table exist,
 * or are created with the app's own client (prompt 261026, requirement 1). A
 * database already migrated costs two catalog reads; another one is migrated here.
 */
export function ensureWorkflowSchema() {
  return schemaPromise ??= (async () => {
    const rows = await sql`SELECT count(*)::int AS count FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'reviews' AND column_name = ANY(${["kind", "workflow_kind", "workflow_version", "workflow_requested_at", "workflow_requested_by", "workflow_status", "workflow_at", "kind_suggestion", "kind_suggestion_confidence", "kind_suggestion_by", "kind_suggestion_at", "transcript_speakers"]})` as { count: number }[]
    const editors = await sql`SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'review_editors'` as { count: number }[]
    if (rows[0]?.count === 12 && editors[0]?.count === 1) return
    await sql`ALTER TABLE reviews
      ADD COLUMN IF NOT EXISTS kind text,
      ADD COLUMN IF NOT EXISTS workflow_kind text,
      ADD COLUMN IF NOT EXISTS workflow_version integer,
      ADD COLUMN IF NOT EXISTS workflow_requested_at timestamptz,
      ADD COLUMN IF NOT EXISTS workflow_requested_by text,
      ADD COLUMN IF NOT EXISTS workflow_status text,
      ADD COLUMN IF NOT EXISTS workflow_at timestamptz,
      ADD COLUMN IF NOT EXISTS kind_suggestion text,
      ADD COLUMN IF NOT EXISTS kind_suggestion_confidence real,
      ADD COLUMN IF NOT EXISTS kind_suggestion_by text,
      ADD COLUMN IF NOT EXISTS kind_suggestion_at timestamptz,
      ADD COLUMN IF NOT EXISTS transcript_speakers jsonb`
    await sql`CREATE TABLE IF NOT EXISTS review_editors (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      review_id uuid NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
      name text NOT NULL,
      key_hash text NOT NULL UNIQUE,
      abilities text[] NOT NULL DEFAULT ARRAY['edit'],
      added_by text NOT NULL,
      added_at timestamptz NOT NULL DEFAULT now(),
      revoked_at timestamptz
    )`
  })().catch((error) => { schemaPromise = undefined; throw error })
}

export class WorkflowError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}
export const personNamePattern = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u
/**
 * The owner's name as the factory accepts it: PORTAL_USER when it is a plain name,
 * else "Guillaume", the portal's one user (prompt 261012). A PORTAL_USER such as an
 * email would otherwise make every owner start, withdraw and Deep Diver mark answer 400.
 */
export function ownerName() {
  const user = process.env.PORTAL_USER?.trim() ?? ""
  return personNamePattern.test(user) ? user : "Guillaume"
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
    catalog = { kinds: data.kinds, fallback: false, expires: Date.now() + 300_000 }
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
export async function setKindSuggestion(id: string, value: unknown, confidence: unknown, actor: unknown) {
  const kind = await validateKind(value)
  // null clears the suggestion: it needs no confidence and no name.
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
    kind: review.kind ?? null, workflow_kind: review.workflow_kind ?? null,
    workflow_version: review.workflow_version ?? null, workflow_requested_at: review.workflow_requested_at ?? null,
    workflow_requested_by: review.workflow_requested_by ?? null, workflow_status: review.workflow_status ?? null,
    workflow_at: review.workflow_at ?? null, kind_suggestion: review.kind_suggestion ?? null,
    kind_suggestion_confidence: review.kind_suggestion_confidence ?? null, kind_suggestion_by: review.kind_suggestion_by ?? null,
    kind_suggestion_at: review.kind_suggestion_at ?? null, transcript_speakers: review.transcript_speakers ?? null,
  }
}
