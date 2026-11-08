/**
 * The media plan seam: a plan saved in a notebook's folder, as its own element
 * on the wheel (jgwill/Miadi#940).
 *
 * A Slide Deck or Video Overview made through Deep Diver can stop at its plan,
 * an outline or producer notes. DeepDiver saves each plan as a numbered file in
 * `captures/notebook-<uuid>/` and lists it in that folder's `manifest.json`. The
 * file stays the record. The wheel holds one `media-plan:<card uuid>` node per
 * version, so a ceremony's `subject_id`, a chart step or a ruling can name the
 * one version it is about. Name: Guillaume, take 261105231653, Episode 567.
 * Specification: `rispecs/episode-media-plan/` in Episode 251, and the wheel's
 * `rispecs/media-plan.spec.md`, whose metadata shape this writes.
 *
 * `plan_perspectives` on the wheel are another thing: Miette's readings of a
 * Claude Code session's plan. Hence the name is not just "plan".
 *
 * The rules are the notebook seam's: a node that exists keeps its name and
 * description, one ordered pair is one edge and a hand-made edge stays, and the
 * projection never throws, so a wheel that is down answers `pending`. A version
 * is never rewritten. Only what happens to a plan afterwards is refreshed.
 */

import { readFile } from "node:fs/promises"
import { basename, join } from "node:path"
import { notebookFolder, notebookNodeId } from "@miadi/episodic-memory-schema"
import { edgesFrom, failure, wheelJson } from "./review.js"

export const MEDIA_PLAN_NODE_PREFIX = "media-plan:"
export const MEDIA_PLAN_REFERENCE_PREFIX = "miadi-media-plan:"
/** The wheel's own word: `MEDIA_PLAN_KIND` in `@medicine-wheel/ontology-core` (jgwill/medicine-wheel#173). */
export const MEDIA_PLAN_NODE_KIND = "media-plan"
export const MEDIA_PLAN_HOLDS_RELATION = "holds-plan"
export const MEDIA_PLAN_SEEDED_RELATION = "seeded-from"
/** The capability that saves these plans (Episode 568's address form). */
export const MEDIA_PLAN_MADE_WITH = "miadi-capability:miadisabelle/deepdiver/cli/deepdiver"

export type MediaPlanState = "paused" | "sent_on" | "rendered"
export type MediaPlanProjectionState = "created" | "refreshed" | "already-present" | "skipped" | "pending"

export interface MediaPlan {
  /** The Studio card's uuid. Each version of a plan is another card. */
  cardId: string
  family?: string
  version: number
  title?: string
  itemCount?: number
  planSha256?: string
  /** The plan's file, relative to the notebook's folder. */
  file: string
  savedAt?: string
  /** The kept plan this one was seeded from, as a file name in the folder. */
  seededFrom?: string
  proceededAt?: string
  feedbackSent?: boolean
  feedbackFile?: string
  renderedAs?: { artifact_id?: string; title?: string }
  state: MediaPlanState
}

export interface MediaPlanProjection {
  id: string
  version: number
  planState: MediaPlanState
  node: { state: MediaPlanProjectionState; error?: string }
  edges: Array<{ id: string; state: MediaPlanProjectionState; relationship_type: string; error?: string }>
}

export function mediaPlanNodeId(cardId: string): string {
  return `${MEDIA_PLAN_NODE_PREFIX}${cardId}`
}

export function mediaPlanReference(cardId: string): string {
  return `${MEDIA_PLAN_REFERENCE_PREFIX}${cardId}`
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

function keptFile(entry: Record<string, unknown>): string | undefined {
  const kept = entry.kept as { path?: unknown } | undefined
  return text(kept?.path) ?? (text(entry.path) ? basename(String(entry.path)) : undefined)
}

function stateOf(entry: Record<string, unknown>): MediaPlanState {
  if (entry.rendered_as) return "rendered"
  if (entry.proceeded_at) return "sent_on"
  return "paused"
}

/** The plans a notebook's `manifest.json` lists, oldest version first. Pure, and ignores what it cannot read. */
export function readMediaPlans(manifest: unknown): MediaPlan[] {
  const downloads = (manifest as { downloads?: unknown } | null)?.downloads
  if (!Array.isArray(downloads)) return []
  const entries = downloads.filter((e): e is Record<string, unknown> => Boolean(e) && typeof e === "object")
  const plans: MediaPlan[] = []
  for (const entry of entries) {
    const cardId = text(entry.outline_of)
    const version = entry.outline_version
    const file = keptFile(entry)
    if (!cardId || typeof version !== "number" || !file) continue
    const feedback = entries.find((e) => e.feedback_on_version === version)
    const renderedAs = entry.rendered_as as MediaPlan["renderedAs"] | undefined
    plans.push({
      cardId,
      version,
      file,
      ...(text(entry.outline_family) ? { family: text(entry.outline_family) } : {}),
      ...(text(entry.title) ? { title: text(entry.title) } : {}),
      ...(typeof entry.item_count === "number" ? { itemCount: entry.item_count } : {}),
      ...(text(entry.plan_sha256) ? { planSha256: text(entry.plan_sha256) } : {}),
      ...(text(entry.saved_at) ? { savedAt: text(entry.saved_at) } : {}),
      ...(text(entry.seeded_from) ? { seededFrom: text(entry.seeded_from) } : {}),
      ...(text(entry.proceeded_at) ? { proceededAt: text(entry.proceeded_at) } : {}),
      ...(typeof entry.feedback_sent === "boolean" ? { feedbackSent: entry.feedback_sent } : {}),
      ...(feedback && keptFile(feedback) ? { feedbackFile: keptFile(feedback) } : {}),
      ...(renderedAs && typeof renderedAs === "object" ? { renderedAs } : {}),
      state: stateOf(entry),
    })
  }
  return plans.sort((a, b) => a.version - b.version)
}

/** The plans an episode keeps for a notebook. No folder or no manifest is no plans. */
export async function readNotebookMediaPlans(episodeDir: string, notebookId: string): Promise<MediaPlan[]> {
  try {
    return readMediaPlans(JSON.parse(await readFile(join(episodeDir, notebookFolder(notebookId), "manifest.json"), "utf8")))
  } catch {
    return []
  }
}

/**
 * The only metadata a second call refreshes: what the wheel files the plan under,
 * and what has happened to it since it was saved. `parent_id` is containment, as
 * `GET /api/nodes?kind=media-plan&parent_id=notebook:<uuid>` reads it.
 */
function laterFields(plan: MediaPlan, notebookNode: string): Record<string, unknown> {
  return {
    kind: MEDIA_PLAN_NODE_KIND,
    parent_id: notebookNode,
    state: plan.state,
    ...(plan.proceededAt ? { proceeded_at: plan.proceededAt } : {}),
    ...(plan.feedbackSent !== undefined ? { feedback_sent: plan.feedbackSent } : {}),
    ...(plan.feedbackFile ? { feedback_path: plan.feedbackFile } : {}),
    ...(plan.renderedAs ? { rendered_as: plan.renderedAs } : {}),
  }
}

function changed(present: Record<string, unknown> | undefined, wanted: Record<string, unknown>): boolean {
  return Object.entries(wanted).some(([key, value]) => JSON.stringify(present?.[key]) !== JSON.stringify(value))
}

/**
 * Put each plan on the wheel: its node, a `holds-plan` edge from the notebook, and
 * a `seeded-from` edge to the plan it was seeded from. Call it after the notebook's
 * own node exists. Never throws.
 */
export async function projectNotebookMediaPlans(
  mwUrl: string,
  input: { notebookId: string; episodeFolder: string; plans: MediaPlan[] },
  options: { fetchImpl?: typeof fetch; dryRun?: boolean } = {},
): Promise<MediaPlanProjection[]> {
  if (input.plans.length === 0) return []
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const folder = notebookFolder(input.notebookId)
  const notebookNode = notebookNodeId(input.notebookId)
  const projections: MediaPlanProjection[] = []

  for (const plan of input.plans) {
    const id = mediaPlanNodeId(plan.cardId)
    const projection: MediaPlanProjection = { id, version: plan.version, planState: plan.state, node: { state: "pending" }, edges: [] }
    const nodeUrl = `${base}/api/nodes/${encodeURIComponent(id)}`
    const read = await wheelJson(fetchImpl, nodeUrl)
    if (read.ok) {
      const present = (read.body as { node?: { metadata?: Record<string, unknown> } } | null)?.node?.metadata
      if (!changed(present, laterFields(plan, notebookNode))) {
        projection.node.state = "already-present"
      } else if (options.dryRun) {
        projection.node.state = "skipped"
      } else {
        const patched = await wheelJson(fetchImpl, nodeUrl, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ metadata: laterFields(plan, notebookNode) }),
        })
        projection.node = patched.ok ? { state: "refreshed" } : { state: "pending", error: failure("PATCH", nodeUrl, patched) }
      }
    } else if (read.status === 404) {
      if (options.dryRun) {
        projection.node.state = "skipped"
      } else {
        const name = plan.title ?? `${plan.family ?? "Media"} plan v${plan.version}`
        const created = await wheelJson(fetchImpl, `${base}/api/nodes`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            id,
            type: "knowledge",
            name: `Media plan — ${name}`,
            description: `A plan Deep Diver kept before anything rendered, version ${plan.version} in episode ${input.episodeFolder}.`,
            direction: "east",
            metadata: {
              address: mediaPlanReference(plan.cardId),
              artifact_id: plan.cardId,
              notebook_id: input.notebookId,
              episode_path: input.episodeFolder,
              path: `${folder}/${plan.file}`,
              version: plan.version,
              made_with: MEDIA_PLAN_MADE_WITH,
              ...(plan.family ? { family: plan.family } : {}),
              ...(plan.itemCount !== undefined ? { item_count: plan.itemCount } : {}),
              ...(plan.planSha256 ? { plan_sha256: plan.planSha256 } : {}),
              ...(plan.savedAt ? { saved_at: plan.savedAt } : {}),
              ...laterFields(plan, notebookNode),
            },
          }),
        })
        projection.node = created.ok ? { state: "created" } : { state: "pending", error: failure("POST", `${base}/api/nodes`, created) }
      }
    } else {
      projection.node = { state: "pending", error: failure("GET", nodeUrl, read) }
    }
    projections.push(projection)
  }

  const wanted: Array<{ projection: MediaPlanProjection; from: string; to: string; relation: string }> = []
  for (const [index, plan] of input.plans.entries()) {
    const projection = projections[index]!
    if (projection.node.state === "pending") continue
    wanted.push({ projection, from: notebookNode, to: projection.id, relation: MEDIA_PLAN_HOLDS_RELATION })
    const seed = plan.seededFrom ? input.plans.find((p) => p.file === plan.seededFrom || basename(p.file) === plan.seededFrom) : undefined
    if (seed) wanted.push({ projection, from: projection.id, to: mediaPlanNodeId(seed.cardId), relation: MEDIA_PLAN_SEEDED_RELATION })
  }
  if (wanted.length === 0) return projections

  // POST replaces a pair the wheel already holds: read the whole list first,
  // so an edge someone wrote by hand is never overwritten.
  const edgesUrl = `${base}/api/edges`
  const listing = await wheelJson(fetchImpl, `${edgesUrl}?limit=all`)
  const existing = listing.ok ? edgesFrom(listing.body) : []
  for (const { projection, from, to, relation } of wanted) {
    const edge = { id: `${from}:${to}`, relationship_type: relation }
    if (!listing.ok) {
      projection.edges.push({ ...edge, state: "pending", error: failure("GET", edgesUrl, listing) })
      continue
    }
    const held = existing.find((e) => String(e.from_id) === from && String(e.to_id) === to)
    if (held) {
      projection.edges.push({ ...edge, state: "already-present", relationship_type: String(held.relationship_type ?? relation) })
      continue
    }
    if (options.dryRun) {
      projection.edges.push({ ...edge, state: "skipped" })
      continue
    }
    const posted = await wheelJson(fetchImpl, edgesUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ from_id: from, to_id: to, relationship_type: relation, strength: 1, obligations: [] }),
    })
    if (posted.ok) projection.edges.push({ ...edge, state: "created" })
    else if (posted.status === 409) projection.edges.push({ ...edge, state: "already-present" })
    else projection.edges.push({ ...edge, state: "pending", error: failure("POST", edgesUrl, posted) })
  }
  return projections
}
