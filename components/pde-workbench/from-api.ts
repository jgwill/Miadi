/**
 * Maps the PDE API record shapes (`/api/pde/<uuid>`) onto the workbench's
 * `Pde` / `PdeStore` shapes so the sidebar tree shows what `miaco decompose run`
 * actually produced.
 *
 * Pure module: `import type` only, relative paths only, so a plain node test
 * can load it without a bundler (see tests/pde-workbench-from-api.test.mjs).
 */

import type { PdeDetailResponse, Direction } from "../../lib/pde-types"
import type { Pde, PdeStore, PdeMeta, ChildKind, Steer } from "./pde-workbench"

const CHILD_KINDS: readonly ChildKind[] = [
  "milestone",
  "issue",
  "sub-task",
  "follow-up",
  "refinement",
  "sibling",
]

/** The ceremony label the sample data attaches to each direction. */
const DIRECTION_CEREMONY: Record<Direction, string> = {
  east: "vision_inquiry",
  south: "wave_counting",
  west: "talking_circles",
  north: "elder_council",
}

const DIRECTIONS: readonly Direction[] = ["east", "south", "west", "north"]

const TITLE_MAX = 90

// ─── Loose readers over the untyped meta.json ────────────────────────────────

type Raw = Record<string, unknown>

function asRecord(v: unknown): Raw {
  return v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {}
}

function asString(v: unknown): string | null {
  return typeof v === "string" ? v : null
}

function asNumber(v: unknown, fallback: number): number {
  return typeof v === "number" && Number.isFinite(v) ? v : fallback
}

function asArray(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

function asChildKind(v: unknown): ChildKind | null {
  return typeof v === "string" && (CHILD_KINDS as readonly string[]).includes(v)
    ? (v as ChildKind)
    : null
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s
}

// ─── Mapper ──────────────────────────────────────────────────────────────────

export function pdeFromDetail(d: PdeDetailResponse): Pde {
  const stored = asRecord(d.decomposition)
  const result = asRecord(stored.result)
  const primary = asRecord(result.primary)
  const meta = asRecord(d.meta)

  const uuid = asString(stored.id) ?? d.eventId ?? ""
  const timestamp = asString(stored.timestamp) ?? d.timestamp ?? ""
  const folder = d.folderPath ?? d.workdir ?? ""

  const action = asString(primary.action) ?? ""
  const target = asString(primary.target) ?? ""
  const title = truncate(`${action} ${target}`.trim() || uuid, TITLE_MAX)

  const parent = asString(meta.parent_pde_id) ?? d.treeMeta?.parentPdeId ?? null
  const kind: ChildKind =
    asChildKind(meta.child_kind) ?? (parent === null ? "milestone" : "sub-task")

  const childEntries = asArray(meta.children).map((c) => {
    if (typeof c === "string") return { uuid: c, kind: "sub-task" as ChildKind, created_at: "" }
    const r = asRecord(c)
    return {
      uuid: asString(r.uuid) ?? "",
      kind: asChildKind(r.kind) ?? ("sub-task" as ChildKind),
      created_at: asString(r.created_at) ?? "",
    }
  }).filter((c) => c.uuid !== "")

  const createdAt = asString(meta.created_at) ?? timestamp
  const pdeMeta: PdeMeta = {
    schema_version: asNumber(meta.schema_version, 0),
    root_pde_id: asString(meta.root_pde_id) ?? uuid,
    parent_pde_id: parent,
    parent_pde_dir: asString(meta.parent_pde_dir) ?? null,
    child_kind: kind,
    children: childEntries,
    provenance: asRecord(meta.provenance),
    engine: asString(meta.engine) ?? asString(stored.engine) ?? "",
    model: asString(meta.model) ?? asString(stored.model) ?? "",
    session_id: asString(meta.session_id) ?? null,
    session_id_source: asString(meta.session_id_source) ?? "",
    created_at: createdAt,
    updated_at: asString(meta.updated_at) ?? createdAt,
  }

  const secondary = asArray(result.secondary).map(asRecord)
  const ambiguities = asArray(result.ambiguities).map(asRecord)
  const actionStack = asArray(result.actionStack).map(asRecord)
  const rawDirections = asRecord(result.directions)

  const directions = {} as Pde["decomposition"]["directions"]
  for (const key of DIRECTIONS) {
    const items = asArray(rawDirections[key]).map(asRecord)
    directions[key] = {
      ceremony: DIRECTION_CEREMONY[key],
      text: items.map((i) => asString(i.text) ?? "").filter(Boolean).join("\n"),
      count: items.length,
    }
  }

  return {
    uuid,
    folder,
    timestamp,
    title,
    kind,
    parent,
    children: childEntries.map((c) => c.uuid),
    meta: pdeMeta,
    decomposition: {
      prompt: asString(stored.prompt) ?? "",
      primary_intent: `${action}: ${target}`,
      secondary_intents: secondary.map((s, i) => ({
        id: `si-${i + 1}`,
        text: `${asString(s.action) ?? ""}: ${asString(s.target) ?? ""}`,
      })),
      ambiguities: ambiguities.map((a, i) => {
        const text = asString(a.text) ?? ""
        const suggestion = asString(a.suggestion)
        return { id: `amb-${i + 1}`, text: suggestion ? `${text} — ${suggestion}` : text, resolved: false }
      }),
      action_stack: actionStack.map((a, i) => ({
        id: `act-${i + 1}`,
        text: asString(a.text) ?? "",
        facet: asString(a.direction) ?? "south",
      })),
      directions,
    },
    clarifications: null,
    qmd_queries: null,
    enrichment: null,
    four_questions: null,
    steers: steersFromApi(d.steers),
  }
}

/**
 * `steers/*.md` as the timeline renders them. The API sends them oldest first;
 * the view reads newest first, which is also where a freshly sent steer lands.
 *
 * Exported because two callers need the same mapping: the initial detail load,
 * and the steer runner's poll, which returns the folder's steers directly.
 */
export function steersFromApi(raw: unknown): Steer[] {
  const steers = asArray(raw).map(asRecord)
  return steers
    .map((s) => {
      const prompt = asString(s.prompt) ?? ""
      const response = asString(s.response) ?? ""
      return {
        ts: asString(s.ts) ?? "",
        engine: asString(s.engine) ?? "",
        model: asString(s.model),
        sessionId: asString(s.sessionId),
        prompt,
        response,
        // `body` is what the timeline shows when a steer has no parsed sections
        // (a hand-written artifact, or one written before the headers existed).
        body: prompt || response,
        file: asString(s.name) ?? "",
        truncated: s.truncated === true,
      }
    })
    .reverse()
}

/**
 * Build the store the workbench reducer holds. `rootIds` are the uuids whose
 * parent is null or not present in the set, newest first. A child that names
 * a present parent is attached to that parent's `children` when the parent's
 * own meta did not list it, so no loaded record is unreachable from the tree.
 */
export function storeFromDetails(details: PdeDetailResponse[]): PdeStore {
  const pdes: Record<string, Pde> = {}
  for (const d of details) {
    const pde = pdeFromDetail(d)
    if (pde.uuid) pdes[pde.uuid] = pde
  }

  for (const pde of Object.values(pdes)) {
    if (pde.parent && pdes[pde.parent] && !pdes[pde.parent].children.includes(pde.uuid)) {
      pdes[pde.parent].children.push(pde.uuid)
    }
  }

  const rootIds = Object.values(pdes)
    .filter((p) => p.parent === null || !(p.parent in pdes))
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .map((p) => p.uuid)

  return { pdes, rootIds }
}
