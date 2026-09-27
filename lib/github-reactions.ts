/**
 * GitHub reactions, as the pipeline stores them.
 *
 * GitHub sends no webhook when someone adds or removes a reaction: the event
 * list has none, and the request for one is still open
 * (github.com/orgs/community/discussions/7168). So reactions are read from the
 * Reactions REST API and compared with what Redis holds. The difference is the
 * event the webhook would have sent.
 *
 * This file is the pure half: the thread reference, the Redis key and field
 * names, and the comparison. `github-reactions-store.ts` fetches and writes.
 *
 * Redis layout, one thread = one issue or pull request and its comments:
 *   reactions:thread:<owner>:<repo>:<n>   HASH  issue:<rid> | comment:<cid>:<rid> → ReactionRecord
 *   reactions:meta:<owner>:<repo>:<n>     HASH  thread, title, url, total, scanned_at, baseline_at
 *   reactions:events                      LIST  ReactionEvent, newest first, capped
 *   reactions:watch                       ZSET  owner/repo#n scored by last activity (ms)
 *
 * Run the tests: node --experimental-strip-types --test lib/github-reactions.test.ts
 *
 * How agents use it, and the open choices for delegation to a tmux lane:
 * jgwill/miadi-orchestration-kit → skills/miadi-react (jgwill/miadi-orchestration-kit#57).
 *
 * Ref: jgwill/Miadi#688
 */

/** GitHub's reaction contents, in the order GitHub shows them. */
export const REACTION_EMOJI: Record<string, string> = {
  "+1": "👍",
  "-1": "👎",
  laugh: "😄",
  hooray: "🎉",
  confused: "😕",
  heart: "❤️",
  rocket: "🚀",
  eyes: "👀",
}

export const WATCH_KEY = "reactions:watch"
export const EVENTS_KEY = "reactions:events"
export const EVENTS_CAP = 1000

export interface ThreadRef {
  owner: string
  repo: string
  issue: number
}

export type ReactionSubject = "issue" | "comment"

export interface ReactionRecord {
  id: number
  content: string
  emoji: string
  user: string
  created_at: string
  repository: string
  issue: number
  subject: ReactionSubject
  comment_id: number | null
  /** The issue or the comment the reaction was left on. */
  url: string
}

export interface ReactionEvent extends ReactionRecord {
  type: "reaction.added" | "reaction.removed"
  /** When the scan saw the change, which is not when the person reacted. */
  at: string
}

const NAME = /^[A-Za-z0-9_.-]+$/

/**
 * Accepts `owner/repo#12`, `owner/repo/12`, `owner/repo/issues/12`,
 * `owner/repo/pull/12`, and the same with `https://github.com/` in front.
 */
export function parseThreadRef(value: string): ThreadRef | null {
  let text = value.trim()
  // A URL's own `#issuecomment-…` fragment and query are not part of the thread.
  if (/^https?:\/\//.test(text)) text = text.replace(/^https?:\/\/github\.com\//, "").replace(/[?#].*$/, "")
  const match = text.match(/^([^/#\s]+)\/([^/#\s]+)(?:#|\/issues\/|\/pull\/|\/)(\d+)\/?$/)
  if (!match) return null
  const [, owner, repo, number] = match
  if (!NAME.test(owner) || !NAME.test(repo)) return null
  const issue = Number.parseInt(number, 10)
  if (!Number.isSafeInteger(issue) || issue < 1) return null
  return { owner, repo, issue }
}

export function threadName(t: ThreadRef): string {
  return `${t.owner}/${t.repo}#${t.issue}`
}

export function threadKey(t: ThreadRef): string {
  return `reactions:thread:${t.owner}:${t.repo}:${t.issue}`
}

export function metaKey(t: ThreadRef): string {
  return `reactions:meta:${t.owner}:${t.repo}:${t.issue}`
}

export function lockKey(t: ThreadRef): string {
  return `reactions:lock:${t.owner}:${t.repo}:${t.issue}`
}

export function reactionField(r: Pick<ReactionRecord, "subject" | "comment_id" | "id">): string {
  return r.subject === "issue" ? `issue:${r.id}` : `comment:${r.comment_id}:${r.id}`
}

/** One reaction from the REST API, placed on its thread and subject. */
export function toReactionRecord(
  raw: { id: number; content: string; created_at: string; user?: { login?: string } | null },
  t: ThreadRef,
  subject: ReactionSubject,
  commentId: number | null,
  url: string,
): ReactionRecord {
  return {
    id: raw.id,
    content: raw.content,
    emoji: REACTION_EMOJI[raw.content] ?? raw.content,
    user: raw.user?.login ?? "ghost",
    created_at: raw.created_at,
    repository: `${t.owner}/${t.repo}`,
    issue: t.issue,
    subject,
    comment_id: commentId,
    url,
  }
}

/** The Upstash client parses JSON values on read; a value may come back as an object or a string. */
export function readStoredRecord(value: unknown): ReactionRecord | null {
  if (value && typeof value === "object") return value as ReactionRecord
  if (typeof value !== "string") return null
  try {
    return JSON.parse(value) as ReactionRecord
  } catch {
    return null
  }
}

/**
 * Compare what Redis holds for a thread with the complete set GitHub returned.
 * A stored reaction missing from `fetched` was removed, or its comment was
 * deleted. `fetched` must cover every subject of the thread.
 */
export function diffReactions(
  stored: Record<string, unknown> | null,
  fetched: ReactionRecord[],
): { added: ReactionRecord[]; removed: ReactionRecord[]; removedFields: string[] } {
  const held = stored ?? {}
  const seen = new Set<string>()
  const added: ReactionRecord[] = []
  for (const record of fetched) {
    const field = reactionField(record)
    seen.add(field)
    if (!(field in held)) added.push(record)
  }
  const removed: ReactionRecord[] = []
  const removedFields: string[] = []
  for (const [field, value] of Object.entries(held)) {
    if (seen.has(field)) continue
    removedFields.push(field)
    const record = readStoredRecord(value)
    if (record) removed.push(record)
  }
  return { added, removed, removedFields }
}
