/**
 * Reads a thread's reactions from GitHub, stores them in Redis, and hands each
 * new one to `.github-hooks/reaction`.
 *
 * Why polling: GitHub sends no webhook for reactions (see github-reactions.ts).
 * The webhook route calls `watchThread` + `scanThread` on every issue and
 * comment event, and `pollWatched` (scripts/miadi-react poll, on a schedule)
 * rescans the threads that had activity recently, so a reaction is seen even
 * when nothing else happens on its thread.
 *
 * The first scan of a thread records a baseline and emits no events: a thread
 * seen for the first time would otherwise report every old reaction as new.
 *
 * Cost: one request for the issue, one per 100 comments, and one per subject
 * that carries reactions. Subjects with none are not fetched.
 *
 * Ref: jgwill/Miadi#688
 */

import { Redis } from "@upstash/redis"
import { trace } from "@/lib/tracer"
import { GitHubWebhookHooks } from "@/lib/github-webhook-hooks"
import type { AgentFriendlyGitHubEvent } from "@/lib/github-webhook-etl"
import {
  EVENTS_CAP,
  EVENTS_KEY,
  WATCH_KEY,
  diffReactions,
  lockKey,
  metaKey,
  parseThreadRef,
  reactionField,
  readStoredRecord,
  threadKey,
  threadName,
  toReactionRecord,
  type ReactionEvent,
  type ReactionRecord,
  type ThreadRef,
} from "@/lib/github-reactions"

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

const GITHUB_API = "https://api.github.com"
const MAX_PAGES = 10

function githubToken(): string {
  const token = process.env.GITHUB_TOKEN || process.env.GITHUB_PERSONAL_ACCESS_TOKEN
  if (!token) throw new Error("GITHUB_TOKEN or GITHUB_PERSONAL_ACCESS_TOKEN is not configured")
  return token
}

async function githubFetch(url: string, token: string): Promise<Response> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`GitHub ${response.status} for ${url.replace(GITHUB_API, "")}`)
  return response
}

/** Every page of a list endpoint, following the `Link: rel="next"` header. */
async function githubList(path: string, token: string): Promise<any[]> {
  const items: any[] = []
  let url: string | null = `${GITHUB_API}${path}${path.includes("?") ? "&" : "?"}per_page=100`
  for (let page = 0; url && page < MAX_PAGES; page++) {
    const response = await githubFetch(url, token)
    items.push(...((await response.json()) as any[]))
    const next = response.headers.get("link")?.match(/<([^>]+)>;\s*rel="next"/)
    url = next ? next[1] : null
  }
  return items
}

export interface FetchedThread {
  title: string
  url: string
  records: ReactionRecord[]
}

/** The complete set of reactions on an issue (or PR) body and its comments. */
export async function fetchThreadReactions(t: ThreadRef): Promise<FetchedThread> {
  const token = githubToken()
  const base = `/repos/${t.owner}/${t.repo}/issues`
  const issue = await (await githubFetch(`${GITHUB_API}${base}/${t.issue}`, token)).json()
  const records: ReactionRecord[] = []

  if ((issue.reactions?.total_count ?? 0) > 0) {
    for (const raw of await githubList(`${base}/${t.issue}/reactions`, token)) {
      records.push(toReactionRecord(raw, t, "issue", null, issue.html_url))
    }
  }

  if ((issue.comments ?? 0) > 0) {
    for (const comment of await githubList(`${base}/${t.issue}/comments`, token)) {
      if ((comment.reactions?.total_count ?? 0) === 0) continue
      for (const raw of await githubList(`${base}/comments/${comment.id}/reactions`, token)) {
        records.push(toReactionRecord(raw, t, "comment", comment.id, comment.html_url))
      }
    }
  }

  return { title: issue.title ?? "", url: issue.html_url ?? "", records }
}

export interface ScanResult {
  thread: string
  title: string
  url: string
  /** True when this scan was the thread's first: reactions stored, no events emitted. */
  baseline: boolean
  total: number
  added: ReactionRecord[]
  removed: ReactionRecord[]
  /** Set when another scan of the same thread held the lock. */
  skipped?: "locked"
}

/** Mark a thread as active now, so `pollWatched` rescans it. */
export async function watchThread(t: ThreadRef, at: number = Date.now()): Promise<void> {
  await redis.zadd(WATCH_KEY, { score: at, member: threadName(t) })
}

export async function scanThread(t: ThreadRef, options: { hooks?: boolean } = {}): Promise<ScanResult> {
  const thread = threadName(t)
  // The webhook and the poller can reach the same thread together; two scans
  // comparing against the same stored set would both report the same addition.
  const locked = await redis.set(lockKey(t), String(Date.now()), { nx: true, ex: 120 })
  if (!locked) return { thread, title: "", url: "", baseline: false, total: 0, added: [], removed: [], skipped: "locked" }

  try {
    const fetched = await fetchThreadReactions(t)
    const [stored, meta] = await Promise.all([
      redis.hgetall<Record<string, unknown>>(threadKey(t)),
      redis.hgetall<Record<string, unknown>>(metaKey(t)),
    ])
    const baseline = !meta || Object.keys(meta).length === 0
    const { added, removed, removedFields } = diffReactions(stored, fetched.records)
    const now = new Date().toISOString()

    const pipeline = redis.pipeline()
    if (removedFields.length > 0) pipeline.hdel(threadKey(t), ...removedFields)
    if (added.length > 0) {
      pipeline.hset(threadKey(t), Object.fromEntries(added.map((r) => [reactionField(r), JSON.stringify(r)])))
    }
    pipeline.hset(metaKey(t), {
      thread,
      title: fetched.title,
      url: fetched.url,
      total: fetched.records.length,
      scanned_at: now,
      baseline_at: typeof meta?.baseline_at === "string" ? meta.baseline_at : now,
    })

    const events: ReactionEvent[] = baseline
      ? []
      : [
          ...added.map((r): ReactionEvent => ({ ...r, type: "reaction.added", at: now })),
          ...removed.map((r): ReactionEvent => ({ ...r, type: "reaction.removed", at: now })),
        ]
    if (events.length > 0) {
      pipeline.lpush(EVENTS_KEY, ...events.map((e) => JSON.stringify(e)))
      pipeline.ltrim(EVENTS_KEY, 0, EVENTS_CAP - 1)
    }
    await pipeline.exec()

    trace("reactions.scan", { thread, baseline, total: fetched.records.length, added: added.length, removed: removed.length })

    if (options.hooks !== false) {
      for (const event of events) {
        if (event.type === "reaction.added") runReactionHook(event, t)
      }
    }

    return {
      thread,
      title: fetched.title,
      url: fetched.url,
      baseline,
      total: fetched.records.length,
      added: baseline ? [] : added,
      removed: baseline ? [] : removed,
    }
  } finally {
    await redis.del(lockKey(t))
  }
}

/** Runs `.github-hooks/reaction` the way the webhook runs `.github-hooks/<event>`. Non-blocking. */
function runReactionHook(event: ReactionEvent, t: ThreadRef): void {
  const fullName = `${t.owner}/${t.repo}`
  const eventId = `github:reaction:${event.id}`
  const agentData: AgentFriendlyGitHubEvent = {
    eventType: "reaction",
    eventId,
    timestamp: event.at,
    repository: { owner: t.owner, name: t.repo, fullName, url: `https://github.com/${fullName}`, isPrivate: false },
    sender: { login: event.user, type: "User", url: `https://github.com/${event.user}` },
    action: "added",
  }
  // The hook reads the reaction from its environment; stdin carries the same
  // envelope every other hook receives, plus the reaction itself.
  const payload = { ...agentData, reaction: event }
  GitHubWebhookHooks.executeHooks("reaction", eventId, threadKey(t), payload, {
    WEBHOOK_REACTION_ID: String(event.id),
    WEBHOOK_REACTION_CONTENT: event.content,
    WEBHOOK_REACTION_EMOJI: event.emoji,
    WEBHOOK_REACTION_USER: event.user,
    WEBHOOK_REACTION_SUBJECT: event.subject,
    WEBHOOK_REACTION_URL: event.url,
    WEBHOOK_ISSUE_NUMBER: String(t.issue),
    WEBHOOK_COMMENT_ID: event.comment_id === null ? "" : String(event.comment_id),
  }).catch((error) => trace("reactions.hook.error", { thread: threadName(t), error: String(error) }))
}

export interface PollResult {
  since: string
  scanned: ScanResult[]
  errors: { thread: string; error: string }[]
}

/** Rescan the threads that had activity in the last `days`, most recent first. */
export async function pollWatched(options: { days?: number; max?: number } = {}): Promise<PollResult> {
  const days = options.days ?? 7
  const max = options.max ?? 40
  const since = Date.now() - days * 86_400_000
  const members = (await redis.zrange<string[]>(WATCH_KEY, "+inf", since, {
    byScore: true,
    rev: true,
    offset: 0,
    count: max,
  })) ?? []

  const scanned: ScanResult[] = []
  const errors: { thread: string; error: string }[] = []
  for (const member of members) {
    const t = parseThreadRef(String(member))
    if (!t) continue
    try {
      scanned.push(await scanThread(t))
    } catch (error) {
      errors.push({ thread: String(member), error: String(error instanceof Error ? error.message : error) })
    }
  }
  trace("reactions.poll", { days, threads: members.length, errors: errors.length })
  return { since: new Date(since).toISOString(), scanned, errors }
}

export interface StoredThread {
  thread: string
  meta: Record<string, unknown> | null
  reactions: ReactionRecord[]
}

export async function readThread(t: ThreadRef): Promise<StoredThread> {
  const [stored, meta] = await Promise.all([
    redis.hgetall<Record<string, unknown>>(threadKey(t)),
    redis.hgetall<Record<string, unknown>>(metaKey(t)),
  ])
  const reactions = Object.values(stored ?? {})
    .map(readStoredRecord)
    .filter((r): r is ReactionRecord => r !== null)
    .sort((a, b) => (a.subject === b.subject ? 0 : a.subject === "issue" ? -1 : 1) || (a.comment_id ?? 0) - (b.comment_id ?? 0) || a.created_at.localeCompare(b.created_at))
  return { thread: threadName(t), meta: meta && Object.keys(meta).length > 0 ? meta : null, reactions }
}

export async function readEvents(options: { limit?: number; thread?: ThreadRef | null } = {}): Promise<ReactionEvent[]> {
  const limit = options.limit ?? 50
  const filter = options.thread
  const raw = await redis.lrange<unknown>(EVENTS_KEY, 0, filter ? EVENTS_CAP - 1 : limit - 1)
  const events = raw
    .map((value) => readStoredRecord(value) as ReactionEvent | null)
    .filter((e): e is ReactionEvent => e !== null)
  if (!filter) return events
  return events
    .filter((e) => e.repository === `${filter.owner}/${filter.repo}` && e.issue === filter.issue)
    .slice(0, limit)
}

export async function readWatch(limit = 100): Promise<{ thread: string; last_activity: string }[]> {
  const flat = await redis.zrange<(string | number)[]>(WATCH_KEY, 0, limit - 1, { rev: true, withScores: true })
  const rows: { thread: string; last_activity: string }[] = []
  for (let i = 0; i + 1 < flat.length; i += 2) {
    rows.push({ thread: String(flat[i]), last_activity: new Date(Number(flat[i + 1])).toISOString() })
  }
  return rows
}
