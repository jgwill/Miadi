/**
 * The lineage projection seam — after an episode↔episode relation is authored in
 * `episode.yaml`, make it exist on the medicine wheel as a real edge.
 *
 * WHY THIS FILE EXISTS. Before it, `inquiry-weave lineage` wrote YAML and nothing
 * else — there was no `/api/edges` call anywhere in this package, so a chronicle
 * could carry a complete `lineage:` block on disk and remain a set of isolated
 * nodes on the wheel. Worse, `appendLineageEdge` is (correctly) idempotent on the
 * manifest, so an operator who wrote the block by hand first got
 * `already present … left unchanged` — and read that as "the relation exists",
 * when nothing had ever reached the wheel. Measured 2026-08-07 on episode 315:
 * a `lineage:` block naming three episodes, and `GET /api/edges` returning
 * 61 edges of which zero mentioned it.
 *
 * The inversion this corrects: **the manifest being already correct is not a
 * reason to skip the projection — it is the case that most needs it.** So the
 * caller projects on every run, whether the YAML was appended or already held
 * the relation.
 *
 * TWO MEASURED FACTS ABOUT THE WHEEL'S EDGE API, both paid for here:
 *
 *   1. Edge ids are `<from_id>:<to_id>` — verified against stored edges.
 *   2. There is NO per-edge GET. `GET /api/edges/<that exact id>` answers **404**
 *      for an edge that demonstrably exists in `GET /api/edges`. So the preflight
 *      must list and scan; asking for the edge by its own id always says absent,
 *      which would make every run re-POST.
 *   3. A bare `GET /api/edges` answers the first 100 rows, and `POST /api/edges`
 *      REPLACES the edge of a pair it already holds (`replaced: true`). A scan of
 *      the first page missed every edge past row 100 and re-posted it, which
 *      rewrote whatever relation someone had set there. Measured 2026-09-24:
 *      322 edges on the chronicle wheel. So the scan asks for `?limit=all`, an
 *      existing edge of another type for the same pair is reported and left
 *      alone, and a replace the scan did not foresee is reported (jgwill/Miadi#682).
 *
 * An edge the wheel already holds without words receives the description by
 * PATCH, so relations woven before the wheel kept descriptions read like the
 * manifest once they are authored again (jgwill/medicine-wheel#150, jgwill/Miadi#702).
 */

export type LineageEdgeState =
  | "created"
  | "already-present"
  | "skipped"
  | "pending"

export interface LineageEdgeInput {
  /** Wheel node id of the episode the relation is written FROM. */
  fromNodeId: string
  /** Wheel node id of the episode the relation points TO. */
  toNodeId: string
  /** Free string on the wheel; house values are `continues_from` / `relates_to`. */
  relationshipType: string
  /** The same prose the manifest carries, so both records read alike. */
  description: string
}

export interface LineageEdgeOutcome {
  state: LineageEdgeState
  edge_id: string
  /** Present when the projection did not land, so the caller can say why. */
  error?: string
  /** True when an edge already on the wheel received its description in this run. */
  described?: boolean
  /** Why an existing edge could not receive its description; the edge itself stands. */
  note?: string
}

export interface ProjectLineageEdgeOptions {
  fetchImpl?: typeof fetch
  /** Report what would happen and post nothing. */
  dryRun?: boolean
}

function describeFailure(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

async function readErrorBody(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { error?: unknown }
    if (body && typeof body.error === "string") return body.error
  } catch {
    // Non-JSON body — the status line is all we can report.
  }
  return ""
}

interface StoredEdge {
  from_id?: unknown
  to_id?: unknown
  relationship_type?: unknown
  description?: unknown
}

/** `/api/edges` answers a bare array today; tolerate an enveloped shape too. */
function edgesFrom(payload: unknown): StoredEdge[] {
  if (Array.isArray(payload)) return payload as StoredEdge[]
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>
    for (const key of ["edges", "data", "items"]) {
      if (Array.isArray(record[key])) return record[key] as StoredEdge[]
    }
  }
  return []
}

/** Give an existing edge the words it was woven with. Never throws. */
async function describeEdge(
  fetchImpl: typeof fetch,
  base: string,
  input: LineageEdgeInput,
  description: string,
): Promise<{ described: true } | { note: string }> {
  const query = `from=${encodeURIComponent(input.fromNodeId)}&to=${encodeURIComponent(input.toNodeId)}`
  try {
    const response = await fetchImpl(`${base}/api/edges?${query}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ description }),
    })
    if (response.ok) return { described: true }
    const detail = await readErrorBody(response)
    return { note: `PATCH ${base}/api/edges: HTTP ${response.status}${detail ? ` — ${detail}` : ""}` }
  } catch (error) {
    return { note: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}` }
  }
}

export function lineageEdgeId(input: LineageEdgeInput): string {
  return `${input.fromNodeId}:${input.toNodeId}`
}

/**
 * Put one lineage relation on the wheel, idempotently.
 *
 * Never throws: a wheel that is down returns `pending` with the reason, exactly
 * as `registerEpisodeNode` does, so a lineage command still authors the manifest
 * and reports the projection as owed rather than failing the whole act.
 */
export async function projectLineageEdge(
  mwUrl: string,
  input: LineageEdgeInput,
  options: ProjectLineageEdgeOptions = {},
): Promise<LineageEdgeOutcome> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const edge_id = lineageEdgeId(input)

  let listing: Response
  try {
    listing = await fetchImpl(`${base}/api/edges?limit=all`)
  } catch (error) {
    return {
      state: "pending",
      edge_id,
      error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}`,
    }
  }
  if (!listing.ok) {
    const detail = await readErrorBody(listing)
    return {
      state: "pending",
      edge_id,
      error: `GET ${base}/api/edges: HTTP ${listing.status}${detail ? ` — ${detail}` : ""}`,
    }
  }

  let existing: StoredEdge[]
  try {
    existing = edgesFrom(await listing.json())
  } catch (error) {
    return {
      state: "pending",
      edge_id,
      error: `GET ${base}/api/edges returned unreadable JSON: ${describeFailure(error)}`,
    }
  }

  const pair = existing.find(
    (edge) => String(edge.from_id) === input.fromNodeId && String(edge.to_id) === input.toNodeId,
  )
  if (pair && String(pair.relationship_type) === input.relationshipType) {
    const words = input.description.trim()
    if (!words || (typeof pair.description === "string" && pair.description.trim()) || options.dryRun) {
      return { state: "already-present", edge_id }
    }
    return { state: "already-present", edge_id, ...(await describeEdge(fetchImpl, base, input, words)) }
  }
  if (pair) {
    // One ordered pair is one edge: posting would replace the relation already there.
    return {
      state: "pending",
      edge_id,
      error: `the wheel already holds a '${String(pair.relationship_type)}' edge ${edge_id}; one pair is one edge, so '${input.relationshipType}' was not written over it`,
    }
  }
  if (options.dryRun) return { state: "skipped", edge_id }

  let response: Response
  try {
    response = await fetchImpl(`${base}/api/edges`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        from_id: input.fromNodeId,
        to_id: input.toNodeId,
        relationship_type: input.relationshipType,
        description: input.description,
      }),
    })
  } catch (error) {
    return {
      state: "pending",
      edge_id,
      error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}`,
    }
  }
  if (response.ok) {
    let replaced = false
    try {
      replaced = ((await response.json()) as { replaced?: unknown } | null)?.replaced === true
    } catch {
      replaced = false
    }
    if (replaced) {
      return { state: "pending", edge_id, error: `the wheel replaced an edge ${edge_id} the listing did not show; check it by hand` }
    }
    return { state: "created", edge_id }
  }

  const detail = await readErrorBody(response)
  if (response.status === 409 || /already exists/i.test(detail)) {
    return { state: "already-present", edge_id }
  }
  return {
    state: "pending",
    edge_id,
    error: `POST ${base}/api/edges: HTTP ${response.status}${detail ? ` — ${detail}` : ""}`,
  }
}
