/**
 * A milestone holds a compaction checkpoint (jgwill/Miadi#239).
 *
 * The contract is jgwill/mia-code rispecs/miaco/epistemological-compaction/
 * 04-factory-milestone-contract.rispec.md, S5: the milestone's description is
 * the latest checkpoint's abstract, its issues are the leaves, and every step
 * where memory is questioned (MQ1 to MQ8) is a turn in the circle the
 * milestone names. Until a circle is named, turns are recorded and counted,
 * never posted (S6, D2).
 *
 * The rules live here, free of Redis and the wheel, so they can be tested
 * alone. The route gives a turn store and a poster.
 */

import type {
  CircleTurn,
  CompactionHandoff,
  CompactionLeaf,
  MemoryItemSource,
  MilestoneChain,
  MilestoneCheckpoint,
  MilestoneLeafEntry,
  StoredCircleTurn,
} from "./pde-types"

const ROLES = new Set(["question", "answer", "verdict"])
const KINDS = new Set(["person", "agent", "wheel"])
const STORIES = new Set(["verbatim", "retold", "experience", "system"])
const SPOKEN_IN = new Set(["terminal", "circle", "phone-capture", "notebook"])
const BECOMES = new Set(["settled", "confirm", "issue"])
const VERDICTS = new Set(["pass", "repair", "unscored", "unvalidated"])

type Checked<T> = { ok: true; value: T } | { ok: false; message: string }

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0

export function checkTurn(raw: unknown): Checked<CircleTurn> {
  const t = raw as Partial<CircleTurn> | null
  if (!t || typeof t !== "object") return { ok: false, message: "a turn must be an object" }
  const label = isText(t.id) ? `turn ${t.id}` : "a turn"
  if (!isText(t.id)) return { ok: false, message: "a turn needs id" }
  if (!isText(t.exchange)) return { ok: false, message: `${label} needs exchange` }
  if (!isText(t.step)) return { ok: false, message: `${label} needs step` }
  if (!ROLES.has(t.role as string)) return { ok: false, message: `${label}: role is question, answer or verdict` }
  if (!isText(t.ts) || Number.isNaN(Date.parse(t.ts))) return { ok: false, message: `${label} needs ts, an ISO time` }
  if (!t.speaker || !isText(t.speaker.id) || !KINDS.has(t.speaker.kind as string))
    return { ok: false, message: `${label} needs speaker {id, kind: person|agent|wheel}` }
  if (!isText(t.said)) return { ok: false, message: `${label} needs said` }
  if (!STORIES.has(t.story as string)) return { ok: false, message: `${label}: story is verbatim, retold, experience or system` }
  if (!SPOKEN_IN.has(t.spoken_in as string))
    return { ok: false, message: `${label}: spoken_in is terminal, circle, phone-capture or notebook` }
  if (t.relayed_from !== undefined && t.relayed_from !== null && !isText(t.relayed_from))
    return { ok: false, message: `${label}: relayed_from is a person's node id or null` }
  if (t.sources !== undefined && !Array.isArray(t.sources)) return { ok: false, message: `${label}: sources is a list` }
  return { ok: true, value: { ...t, relayed_from: t.relayed_from ?? null } as CircleTurn }
}

export function checkTurns(raw: unknown): Checked<CircleTurn[]> {
  if (!Array.isArray(raw)) return { ok: false, message: "turns must be a list" }
  const turns: CircleTurn[] = []
  for (const item of raw) {
    const checked = checkTurn(item)
    if (!checked.ok) return checked
    turns.push(checked.value)
  }
  return { ok: true, value: turns }
}

/** Checks the S4 payload of `miaco compact handoff --json`. */
export function checkHandoff(raw: unknown): Checked<CompactionHandoff> {
  const h = raw as Partial<CompactionHandoff> | null
  if (!h || typeof h !== "object") return { ok: false, message: "the handoff must be an object" }
  if (h.schema !== "miaco.compaction-handoff/1") return { ok: false, message: 'schema must be "miaco.compaction-handoff/1"' }
  const c = h.checkpoint
  if (!c || !isText(c.id)) return { ok: false, message: "checkpoint.id is required" }
  if (!Number.isInteger(c.version) || c.version < 1) return { ok: false, message: "checkpoint.version must be a positive integer" }
  if (c.supersedes !== null && c.supersedes !== undefined && !isText(c.supersedes))
    return { ok: false, message: "checkpoint.supersedes is a checkpoint id or null" }
  if (c.verdict && !VERDICTS.has(c.verdict.status)) return { ok: false, message: "checkpoint.verdict.status is pass, repair, unscored or unvalidated" }
  const leaves = h.leaves ?? []
  if (!Array.isArray(leaves)) return { ok: false, message: "leaves must be a list" }
  const refs = new Set<string>()
  for (const leaf of leaves as Partial<CompactionLeaf>[]) {
    if (!leaf || !isText(leaf.ref) || !isText(leaf.what)) return { ok: false, message: "every leaf needs ref and what" }
    if (!BECOMES.has(leaf.becomes as string)) return { ok: false, message: `leaf ${leaf.ref}: becomes is settled, confirm or issue` }
    if (refs.has(leaf.ref)) return { ok: false, message: `leaf ${leaf.ref} appears twice` }
    refs.add(leaf.ref)
  }
  const turns = checkTurns(h.turns ?? [])
  if (!turns.ok) return turns
  return {
    ok: true,
    value: {
      schema: h.schema,
      checkpoint: { ...c, supersedes: c.supersedes ?? null },
      leaves: leaves as CompactionLeaf[],
      turns: turns.value,
    },
  }
}

export function latestCheckpoint(chain: MilestoneChain): MilestoneCheckpoint | null {
  const all = chain.checkpoints ?? []
  return all.length ? all[all.length - 1] : null
}

const sourcesOf = (list: unknown): MemoryItemSource[] =>
  Array.isArray(list) ? list.filter((s): s is MemoryItemSource => !!s && typeof s === "object" && isText(s.wheel_id)) : []

const sourceIds = (leaf: CompactionLeaf) => sourcesOf(leaf.memory?.sources).map((s) => s.wheel_id)

/** The milestone's description: the abstract, then each leaf memory settled, with its source. */
export function composeDescription(abstract: string, leaves: CompactionLeaf[]): string {
  const settled = leaves.filter((l) => l.becomes === "settled")
  if (!settled.length) return abstract
  const lines = settled.map((l) => {
    const ids = sourceIds(l)
    return `- ${l.what} (${l.ref}${ids.length ? `; ${ids.join(", ")}` : ""})`
  })
  return `${abstract.trimEnd()}\n\nSettled by memory:\n${lines.join("\n")}`
}

export type AttachResult =
  | { kind: "attached"; chain: MilestoneChain }
  | { kind: "already-attached"; chain: MilestoneChain }
  | { kind: "conflict"; message: string; latest: string | null }

/**
 * attach-checkpoint: idempotent on checkpoint.id. A checkpoint must supersede
 * the chain's latest, so a chain cannot fork. A chain with no checkpoint takes
 * any first one: nothing on it can fork yet.
 *
 * Recompaction: a leaf present in both versions keeps its issue; a leaf the new
 * version drops is `removed`, and one memory now settles is `settled`, each
 * naming the checkpoint that changed it; a new leaf starts with no issue.
 */
export function applyCheckpoint(chain: MilestoneChain, handoff: CompactionHandoff, now: string): AttachResult {
  const checkpoints = chain.checkpoints ?? []
  const incoming = handoff.checkpoint
  if (checkpoints.some((c) => c.id === incoming.id)) return { kind: "already-attached", chain }
  const latest = latestCheckpoint(chain)
  if (latest && incoming.supersedes !== latest.id) {
    return {
      kind: "conflict",
      latest: latest.id,
      message: `checkpoint ${incoming.id} supersedes ${incoming.supersedes ?? "nothing"}, but the chain's latest is ${latest.id}`,
    }
  }

  const leaves: Record<string, MilestoneLeafEntry> = { ...(chain.leaves ?? {}) }
  const carried = new Set(handoff.leaves.map((l) => l.ref))
  const removedWhy = new Map((incoming.delta?.removed ?? []).map((r) => [r.id, r.why]))

  for (const [ref, entry] of Object.entries(leaves)) {
    if (entry.status === "active" && !carried.has(ref)) {
      leaves[ref] = {
        ...entry,
        status: "removed",
        changedIn: incoming.id,
        why: removedWhy.get(ref) ?? `not carried by ${incoming.id}`,
      }
    }
  }

  for (const leaf of handoff.leaves) {
    const existing = leaves[leaf.ref]
    const keeps = existing && existing.status === "active"
    const settled = leaf.becomes === "settled"
    leaves[leaf.ref] = {
      leaf,
      checkpointId: incoming.id,
      status: settled ? "settled" : "active",
      ...(settled && { changedIn: incoming.id, why: "memory settled it" }),
      ...(keeps && existing.issueNumber !== undefined && { issueNumber: existing.issueNumber }),
      ...(keeps && existing.childPdeId !== undefined && { childPdeId: existing.childPdeId }),
    }
  }

  const { abstract } = incoming
  return {
    kind: "attached",
    chain: {
      ...chain,
      checkpoints: [...checkpoints, { ...incoming, attachedAt: now }],
      leaves,
      // checkpoint.circle stays on the checkpoint: only name-circle sets where turns land.
      ...(isText(abstract) && { description: composeDescription(abstract, handoff.leaves) }),
      updatedAt: now,
    },
  }
}

/** The two lines every issue made from a leaf ends with, so a later checkpoint finds it. */
export function issueFooter(checkpointId: string, ref: string): string {
  return `Checkpoint: ${checkpointId}\nRef: ${ref}`
}

export interface ProposedIssue {
  ref: string
  becomes: "issue" | "confirm"
  title: string
  body: string
}

export interface ProposedComment {
  ref: string
  issueNumber: number
  status: "settled" | "removed"
  body: string
}

export interface Proposals {
  issues: ProposedIssue[]
  comments: ProposedComment[]
  settled: Array<{ ref: string; what: string; sources: string[] }>
}

/**
 * What the factory proposes from the chain's leaves. It creates nothing:
 * creating issues reaches people and follows the factory's existing rule (S6).
 */
export function proposeFromLeaves(chain: MilestoneChain): Proposals {
  const latest = latestCheckpoint(chain)
  const out: Proposals = { issues: [], comments: [], settled: [] }
  if (!latest) return out
  for (const [ref, entry] of Object.entries(chain.leaves ?? {})) {
    const { leaf } = entry
    if (entry.status === "settled" && entry.checkpointId === latest.id) {
      out.settled.push({ ref, what: leaf.what, sources: sourceIds(leaf) })
    }
    if (entry.status === "active" && entry.issueNumber === undefined && leaf.becomes !== "settled") {
      const ids = sourceIds(leaf)
      const memory = leaf.memory ? `Memory: ${leaf.memory.status}${ids.length ? ` (${ids.join(", ")})` : ""}` : "Memory: unasked"
      const lines = [leaf.what, "", ...(leaf.owner ? [`Owner: ${leaf.owner}`] : []), memory, "", issueFooter(entry.checkpointId, ref)]
      out.issues.push({
        ref,
        becomes: leaf.becomes as "issue" | "confirm",
        title: `${leaf.becomes === "confirm" ? "Confirm: " : ""}${leaf.what}`.slice(0, 200),
        body: lines.join("\n"),
      })
    }
    if (entry.status !== "active" && entry.issueNumber !== undefined && entry.changedIn === latest.id) {
      const ids = sourceIds(leaf)
      const record = entry.status === "settled" ? `memory settled it${ids.length ? ` (${ids.join(", ")})` : ""}` : entry.why ?? "removed"
      out.comments.push({
        ref,
        issueNumber: entry.issueNumber,
        status: entry.status,
        body: `Checkpoint ${latest.id} ${entry.status === "settled" ? "settles" : "removes"} ${ref}: ${record}.\n\n${issueFooter(latest.id, ref)}`,
      })
    }
  }
  return out
}

/** S1: resume from a checkpoint that passed its checksum, else reopen the engine session. */
export function continuationFor(chain: MilestoneChain, repo: string, milestoneNumber: number) {
  const latest = latestCheckpoint(chain)
  if (latest && latest.verdict?.status === "pass") {
    const address = latest.address ?? latest.id
    return {
      hasMiacoRoot: !chain.rootPdeId.startsWith("milestone-root-"),
      command: `miaco resume --checkpoint ${address}`,
      note: `Checkpoint ${latest.id} passed its checksum (${latest.verdict.kept ?? "?"} of ${latest.verdict.n ?? "?"}): resume from it.`,
    }
  }
  if (chain.rootPdeId.startsWith("milestone-root-")) {
    return {
      hasMiacoRoot: false,
      command: `miaco decompose run --engine codex -w <workdir> -p "Milestone: ${repo}#milestone-${milestoneNumber}"`,
      note: "Root PDE is synthetic — run this command to seed a real miaco decomposition, then call reset-root with the resulting UUID.",
    }
  }
  return {
    hasMiacoRoot: true,
    command: `miaco continue --pde ${chain.rootPdeId} --workdir <workdir>`,
    note: latest
      ? `Checkpoint ${latest.id} has verdict ${latest.verdict?.status ?? "unvalidated"}, not pass: reopen the engine session.`
      : "Root PDE is a real miaco UUID — use this command to resume the codex session.",
  }
}

/** W11: memory leaves out a PDE's own opening ceremony, so a turn posted there would never be found. */
export function isPdeOpeningCeremony(ceremony: { type?: string; subject_id?: string }, rootPdeId: string): boolean {
  return ceremony.type === "opening" && ceremony.subject_id === `pde:${rootPdeId}`
}

/** A person's words spoken in the circle are already a beat; its id is among the turn's sources. */
export function circleBeatId(turn: CircleTurn): string | null {
  if (turn.spoken_in !== "circle") return null
  const sources = sourcesOf(turn.sources)
  const beat = sources.find((s) => s.wheel_kind === "beat") ?? sources[0]
  return beat?.wheel_id ?? null
}

/** The beat a posted turn becomes (S5, "Posting a turn"). */
export function beatForTurn<D extends string>(turn: CircleTurn, ceremonyId: string, direction: D) {
  const relayed = turn.relayed_from
  const said = turn.said.trim()
  return {
    direction,
    title: `${turn.step} ${turn.role}: ${turn.speaker.name ?? turn.speaker.id}`.slice(0, 120),
    description: said.length > 240 ? `${said.slice(0, 237)}…` : said,
    prose: said,
    ceremonies: [ceremonyId],
    learnings: [] as string[],
    relations_honored: relayed ? [turn.speaker.id, relayed] : [turn.speaker.id],
    speaker: turn.speaker.id,
    origin: {
      producer: "miaco:compaction",
      source_ref: turn.id,
      method: relayed ? `relayed from ${relayed}` : `${turn.step} in ${turn.spoken_in}`,
    },
  }
}

// ---------------------------------------------------------------------------
// Turn records: one hash per milestone, field = turn id
// ---------------------------------------------------------------------------

export interface TurnStore {
  hgetall(key: string): Promise<Record<string, unknown> | null>
  hsetnx(key: string, field: string, value: string): Promise<number>
  hset(key: string, values: Record<string, string>): Promise<number>
}

/** Posts one turn. Returns the beat id, or why the turn cannot be posted now. */
export type TurnPoster = (turn: CircleTurn) => Promise<{ beatId: string } | { refused: string }>

export function turnsKey(repo: string, milestoneNumber: number): string {
  return `pde:milestone-turns:${repo}:${milestoneNumber}`
}

function parseStored(raw: unknown): StoredCircleTurn | null {
  if (raw && typeof raw === "object") return raw as StoredCircleTurn
  if (typeof raw === "string") {
    try {
      return JSON.parse(raw) as StoredCircleTurn
    } catch {
      return null
    }
  }
  return null
}

export async function readTurns(store: TurnStore, key: string): Promise<StoredCircleTurn[]> {
  const all = (await store.hgetall(key)) ?? {}
  return Object.values(all)
    .map(parseStored)
    .filter((t): t is StoredCircleTurn => !!t)
    .sort((a, b) => Date.parse(a.turn.ts) - Date.parse(b.turn.ts) || a.turn.id.localeCompare(b.turn.id))
}

export function countTurns(turns: StoredCircleTurn[]): { posted: number; unposted: number } {
  const posted = turns.filter((t) => t.beatId).length
  return { posted, unposted: turns.length - posted }
}

/** record-turns: idempotent on turn id. A turn already spoken in the circle is recorded with its beat. */
export async function recordTurns(store: TurnStore, key: string, turns: CircleTurn[]) {
  let recorded = 0
  let duplicates = 0
  for (const turn of turns) {
    const beatId = circleBeatId(turn)
    const record: StoredCircleTurn = beatId ? { turn, beatId } : { turn }
    const added = await store.hsetnx(key, turn.id, JSON.stringify(record))
    if (added) recorded++
    else duplicates++
  }
  return { recorded, duplicates }
}

/**
 * Posts every unposted turn in ts order. A refused turn stays unposted with its
 * reason and the next one is tried. A thrown error stops the run, so no later
 * turn lands before an earlier one that could still be posted.
 */
export async function postUnpostedTurns(store: TurnStore, key: string, post: TurnPoster, now: () => string) {
  const turns = await readTurns(store, key)
  const posted: string[] = []
  const refused: Array<{ id: string; reason: string }> = []
  let stoppedBy: string | null = null
  for (const record of turns) {
    if (record.beatId) continue
    try {
      const result = await post(record.turn)
      if ("beatId" in result) {
        await store.hset(key, { [record.turn.id]: JSON.stringify({ turn: record.turn, beatId: result.beatId, postedAt: now() }) })
        posted.push(record.turn.id)
      } else {
        await store.hset(key, { [record.turn.id]: JSON.stringify({ turn: record.turn, unposted: result.refused }) })
        refused.push({ id: record.turn.id, reason: result.refused })
      }
    } catch (err) {
      stoppedBy = String(err)
      await store.hset(key, { [record.turn.id]: JSON.stringify({ turn: record.turn, unposted: stoppedBy }) })
      break
    }
  }
  return { posted, refused, stoppedBy, counts: countTurns(await readTurns(store, key)) }
}
