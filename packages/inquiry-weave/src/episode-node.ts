/**
 * Episode-node registration — make a Chronicle vessel visible as a card.
 *
 * The forgewright Chronicle hangs perspectives off episode cards; cards come
 * from medicine-wheel `/api/nodes` artifact references (`miadi.artifact-ref.v1`,
 * kind `chronicle_episode`). The vessel on disk stays authoritative; the node
 * is only the queryable projection (proven manually in ep137, seam filed on
 * jgwill/Miadi#483, woven here for jgwill/Miadi#490).
 *
 * medicine-wheel 0.5.0's POST /api/nodes upserts by id (jsonl `upsertById`,
 * neon `ON CONFLICT DO UPDATE`), so re-POSTing an existing id would silently
 * overwrite the card. registerEpisodeNode therefore preflights GET
 * /api/nodes/<id> and reports an existing node as `already-registered`
 * without writing. "Already exists" is success, never an error.
 *
 * Fail-open boundary: network or HTTP failure resolves to a `pending`
 * outcome — this function never throws past its boundary, so vessel creation
 * can never fail because of registration.
 */

export const CHRONICLE_PARENT_NODE_ID = "chronicle:miadi-chronicle"

export interface EpisodeNodeInput {
  /** Episode directory name, e.g. "2026-07-17-episode-140-robustness-weave". */
  episodeName: string
  /** Card display name, e.g. "Episode 140 — Robustness Weave". */
  name: string
  /** One line under the card. */
  description?: string
  /** Provenance anchor, e.g. "jgwill/Miadi#490". */
  sourceIssue?: string
}

/** The node medicine-wheel stores — the ep137 contract, field for field. */
export interface EpisodeNodeRecord {
  id: string
  type: "knowledge"
  name: string
  description: string
  direction: "north"
  metadata: {
    contract: "miadi.artifact-ref.v1"
    kind: "chronicle_episode"
    schema_version: "chronicle.episode-yaml.v1"
    root: "MIADI_CHRONICLE_ROOT"
    relative_path: string
    parent_id: typeof CHRONICLE_PARENT_NODE_ID
    status: "active"
    source_issue?: string
  }
}

export type EpisodeNodeState = "registered" | "already-registered" | "pending"

export interface EpisodeNodeOutcome {
  state: EpisodeNodeState
  node_id: string
  /** Present when state is "pending" — why registration did not complete. */
  error?: string
}

export interface RegisterEpisodeNodeOptions {
  /** Injectable test seam, like RegisterOptions.transport for weaves. */
  fetchImpl?: typeof fetch
}

export function episodeNodeId(episodeName: string): string {
  return `chronicle:${episodeName}`
}

export function projectEpisodeNode(input: EpisodeNodeInput): EpisodeNodeRecord {
  const record: EpisodeNodeRecord = {
    id: episodeNodeId(input.episodeName),
    type: "knowledge",
    name: input.name,
    description: input.description ?? "",
    direction: "north",
    metadata: {
      contract: "miadi.artifact-ref.v1",
      kind: "chronicle_episode",
      schema_version: "chronicle.episode-yaml.v1",
      root: "MIADI_CHRONICLE_ROOT",
      relative_path: `${input.episodeName}/episode.yaml`,
      parent_id: CHRONICLE_PARENT_NODE_ID,
      status: "active",
    },
  }
  if (input.sourceIssue) record.metadata.source_issue = input.sourceIssue
  return record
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

export async function registerEpisodeNode(
  mwUrl: string,
  input: EpisodeNodeInput,
  options: RegisterEpisodeNodeOptions = {},
): Promise<EpisodeNodeOutcome> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const record = projectEpisodeNode(input)
  const node_id = record.id

  let existing: Response
  try {
    existing = await fetchImpl(`${base}/api/nodes/${encodeURIComponent(node_id)}`)
  } catch (error) {
    return {
      state: "pending",
      node_id,
      error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}`,
    }
  }
  if (existing.ok) return { state: "already-registered", node_id }
  if (existing.status !== 404) {
    const detail = await readErrorBody(existing)
    return {
      state: "pending",
      node_id,
      error: `GET ${base}/api/nodes/${node_id}: HTTP ${existing.status}${detail ? ` — ${detail}` : ""}`,
    }
  }

  let response: Response
  try {
    response = await fetchImpl(`${base}/api/nodes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(record),
    })
  } catch (error) {
    return {
      state: "pending",
      node_id,
      error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}`,
    }
  }
  if (response.ok) return { state: "registered", node_id }
  const detail = await readErrorBody(response)
  if (response.status === 409 || /already exists/i.test(detail)) {
    return { state: "already-registered", node_id }
  }
  return {
    state: "pending",
    node_id,
    error: `POST ${base}/api/nodes: HTTP ${response.status}${detail ? ` — ${detail}` : ""}`,
  }
}

/**
 * The Chronicle root node — the parent every episode card hangs under.
 *
 * forgewright reserves a `root: ChronicleArtifactReference | null` slot for the
 * `chronicle_root` kind and leaves it null until something emits this node
 * (jgwill/Miadi#507). `relative_path` is "." to match the canonical root already
 * in the wheel; forgewright's `isSafeRelativePath` accepts it.
 */
export interface ChronicleRootNodeRecord {
  id: typeof CHRONICLE_PARENT_NODE_ID
  type: "knowledge"
  name: string
  description: string
  direction: "north"
  metadata: {
    contract: "miadi.artifact-ref.v1"
    kind: "chronicle_root"
    root: "MIADI_CHRONICLE_ROOT"
    relative_path: "."
    episode_count?: number
  }
}

export interface ChronicleRootNodeInput {
  name?: string
  description?: string
  episodeCount?: number
}

export function projectChronicleRootNode(input: ChronicleRootNodeInput = {}): ChronicleRootNodeRecord {
  const record: ChronicleRootNodeRecord = {
    id: CHRONICLE_PARENT_NODE_ID,
    type: "knowledge",
    name: input.name ?? "Miadi Chronicle",
    description: input.description ?? "Canonical Miadi Chronicle root — the living lineage of episodes.",
    direction: "north",
    metadata: {
      contract: "miadi.artifact-ref.v1",
      kind: "chronicle_root",
      root: "MIADI_CHRONICLE_ROOT",
      relative_path: ".",
    },
  }
  if (input.episodeCount !== undefined) record.metadata.episode_count = input.episodeCount
  return record
}

/** Shared preflight-then-POST used by root registration; fail-open like episodes. */
async function registerArtifactRefNode(
  mwUrl: string,
  node_id: string,
  record: unknown,
  fetchImpl: typeof fetch,
): Promise<EpisodeNodeOutcome> {
  const base = mwUrl.replace(/\/+$/, "")
  let existing: Response
  try {
    existing = await fetchImpl(`${base}/api/nodes/${encodeURIComponent(node_id)}`)
  } catch (error) {
    return { state: "pending", node_id, error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}` }
  }
  if (existing.ok) return { state: "already-registered", node_id }
  if (existing.status !== 404) {
    const detail = await readErrorBody(existing)
    return {
      state: "pending",
      node_id,
      error: `GET ${base}/api/nodes/${node_id}: HTTP ${existing.status}${detail ? ` — ${detail}` : ""}`,
    }
  }
  let response: Response
  try {
    response = await fetchImpl(`${base}/api/nodes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(record),
    })
  } catch (error) {
    return { state: "pending", node_id, error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}` }
  }
  if (response.ok) return { state: "registered", node_id }
  const detail = await readErrorBody(response)
  if (response.status === 409 || /already exists/i.test(detail)) {
    return { state: "already-registered", node_id }
  }
  return {
    state: "pending",
    node_id,
    error: `POST ${base}/api/nodes: HTTP ${response.status}${detail ? ` — ${detail}` : ""}`,
  }
}

/**
 * Register the Chronicle root node. Preflights and never overwrites an existing
 * root, so the canonical node in the wheel is safe. Fail-open at its boundary.
 */
export async function registerChronicleRootNode(
  mwUrl: string,
  input: ChronicleRootNodeInput = {},
  options: RegisterEpisodeNodeOptions = {},
): Promise<EpisodeNodeOutcome> {
  const record = projectChronicleRootNode(input)
  return registerArtifactRefNode(mwUrl, record.id, record, options.fetchImpl ?? fetch)
}
