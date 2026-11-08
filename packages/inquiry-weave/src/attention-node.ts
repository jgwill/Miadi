/**
 * Attention-node projection — make "what needs a human" visible on the wheel.
 *
 * Mirrors episode-node.ts: the vessel's `attention.json` stays authoritative;
 * each item projects as ONE dedicated node (`attention:<episode>/<item-id>`),
 * riding `knowledge` facing SOUTH — a decision ask is consent work. Per-item
 * nodes are deliberate: medicine-wheel PATCH replaces the whole metadata
 * object (storage-provider jsonl.ts `metadata: patch.metadata`, no merge), so
 * items sharing a node would race every concurrent writer; one item, one
 * writer, one node. forgewright's chronicle view is wheel-fed only, so this
 * projection IS how attention reaches ilex.
 *
 * POST upserts by id on medicine-wheel ≥0.5.0, so registration preflights GET
 * and UPDATES an existing node via PATCH instead of silently overwriting.
 * Fail-open boundary exactly like registerEpisodeNode: network failure
 * resolves to `pending`, never a throw — the file write upstream must never
 * be lost to a wheel outage.
 */

import type { AttentionItem } from "@miadi/episodic-memory-schema"
import { ATTENTION_SCHEMA_VERSION } from "@miadi/episodic-memory-schema"

export interface AttentionNodeRecord {
  id: string
  type: "knowledge"
  name: string
  description: string
  direction: "south"
  metadata: {
    contract: "miadi.artifact-ref.v1"
    kind: "attention"
    schema_version: typeof ATTENTION_SCHEMA_VERSION
    root: "MIADI_CHRONICLE_ROOT"
    relative_path: string
    parent_id: string
    item_id: string
    state: "open" | "answered"
    asked?: string
    unlocks?: string
    answer?: string
    answered_at?: string
  }
}

export type AttentionNodeState = "registered" | "updated" | "pending"

export interface AttentionNodeOutcome {
  state: AttentionNodeState
  node_id: string
  /** True only when a read-back confirmed the stored state matches the item. */
  verified: boolean
  error?: string
}

export function attentionNodeId(episodeName: string, itemId: string): string {
  return `attention:${episodeName}/${itemId}`
}

export function projectAttentionNode(
  episodeName: string,
  item: AttentionItem,
): AttentionNodeRecord {
  const metadata: AttentionNodeRecord["metadata"] = {
    contract: "miadi.artifact-ref.v1",
    kind: "attention",
    schema_version: ATTENTION_SCHEMA_VERSION,
    root: "MIADI_CHRONICLE_ROOT",
    relative_path: `${episodeName}/attention.json`,
    parent_id: `chronicle:${episodeName}`,
    item_id: item.id,
    state: item.state,
  }
  if (item.asked) metadata.asked = item.asked
  if (item.unlocks) metadata.unlocks = item.unlocks
  if (item.answer) metadata.answer = item.answer
  if (item.answered_at) metadata.answered_at = item.answered_at
  return {
    id: attentionNodeId(episodeName, item.id),
    type: "knowledge",
    name: item.question,
    description: item.unlocks ? `unlocks: ${item.unlocks}` : "",
    direction: "south",
    metadata,
  }
}

export interface RegisterAttentionNodeOptions {
  fetchImpl?: typeof fetch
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

/**
 * Create or update the wheel node for one item, then read it back.
 * `verified: true` means the wheel now SERVES the item's state — reached,
 * not merely configured.
 */
export async function registerAttentionNode(
  mwUrl: string,
  episodeName: string,
  item: AttentionItem,
  options: RegisterAttentionNodeOptions = {},
): Promise<AttentionNodeOutcome> {
  const fetchImpl = options.fetchImpl ?? fetch
  const base = mwUrl.replace(/\/+$/, "")
  const record = projectAttentionNode(episodeName, item)
  const node_id = record.id
  const nodeUrl = `${base}/api/nodes/${encodeURIComponent(node_id)}`

  let existing: Response
  try {
    existing = await fetchImpl(nodeUrl)
  } catch (error) {
    return {
      state: "pending",
      node_id,
      verified: false,
      error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}`,
    }
  }

  let state: AttentionNodeState
  if (existing.ok) {
    // Full-metadata PATCH by design: the store replaces, so we always send the
    // complete projection — never a partial that would erase sibling fields.
    let patched: Response
    try {
      patched = await fetchImpl(nodeUrl, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: record.name,
          description: record.description,
          metadata: record.metadata,
        }),
      })
    } catch (error) {
      return {
        state: "pending",
        node_id,
        verified: false,
        error: `PATCH ${nodeUrl}: ${describeFailure(error)}`,
      }
    }
    if (!patched.ok) {
      const detail = await readErrorBody(patched)
      return {
        state: "pending",
        node_id,
        verified: false,
        error: `PATCH ${nodeUrl}: HTTP ${patched.status}${detail ? ` — ${detail}` : ""}`,
      }
    }
    state = "updated"
  } else if (existing.status === 404) {
    let created: Response
    try {
      created = await fetchImpl(`${base}/api/nodes`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(record),
      })
    } catch (error) {
      return {
        state: "pending",
        node_id,
        verified: false,
        error: `medicine-wheel unreachable at ${base}: ${describeFailure(error)}`,
      }
    }
    if (!created.ok) {
      const detail = await readErrorBody(created)
      return {
        state: "pending",
        node_id,
        verified: false,
        error: `POST ${base}/api/nodes: HTTP ${created.status}${detail ? ` — ${detail}` : ""}`,
      }
    }
    state = "registered"
  } else {
    const detail = await readErrorBody(existing)
    return {
      state: "pending",
      node_id,
      verified: false,
      error: `GET ${nodeUrl}: HTTP ${existing.status}${detail ? ` — ${detail}` : ""}`,
    }
  }

  // The verify leg — the boot-law applied to the write path.
  try {
    const back = await fetchImpl(nodeUrl)
    if (!back.ok) return { state, node_id, verified: false, error: `verify GET: HTTP ${back.status}` }
    const body = (await back.json()) as { node?: { metadata?: { state?: unknown } } }
    const served = body.node?.metadata?.state ?? (body as { metadata?: { state?: unknown } }).metadata?.state
    if (served === item.state) return { state, node_id, verified: true }
    return {
      state,
      node_id,
      verified: false,
      error: `verify: wheel serves state=${String(served)}, item is ${item.state}`,
    }
  } catch (error) {
    return { state, node_id, verified: false, error: `verify GET: ${describeFailure(error)}` }
  }
}

export interface SyncAttentionOutcome {
  outcomes: AttentionNodeOutcome[]
  registered: number
  updated: number
  pending: number
  verified: number
}

/** Project every item of one episode; never throws past its boundary. */
export async function syncEpisodeAttention(
  mwUrl: string,
  episodeName: string,
  items: readonly AttentionItem[],
  options: RegisterAttentionNodeOptions = {},
): Promise<SyncAttentionOutcome> {
  const outcomes: AttentionNodeOutcome[] = []
  for (const item of items) {
    outcomes.push(await registerAttentionNode(mwUrl, episodeName, item, options))
  }
  return {
    outcomes,
    registered: outcomes.filter((o) => o.state === "registered").length,
    updated: outcomes.filter((o) => o.state === "updated").length,
    pending: outcomes.filter((o) => o.state === "pending").length,
    verified: outcomes.filter((o) => o.verified).length,
  }
}
