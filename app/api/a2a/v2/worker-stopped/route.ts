import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { Redis } from "@upstash/redis"

/**
 * POST /api/a2a/v2/worker-stopped — a worker announces that it stopped.
 * GET  /api/a2a/v2/worker-stopped?workerId=…&limit=… — what a manager reads.
 *
 * WHY THIS EXISTS, and it is not a convenience. In the first supervised delegation
 * (2026-07-30) a worker was spawned with plugins/miadi-worker, given two I1 tasks,
 * and did both correctly. The manager learned this by **polling the inbox and
 * running `ls` on the workspace** — because the plugin's completion POST went to
 * this path and this path did not exist. Every incident in the preceding week had
 * the same shape: the seat watching a pane, guessing from silence. The bell solved
 * delivery TO the worker; this is the half that solves reporting BACK.
 *
 * WHAT IT DELIBERATELY DOES NOT DO. It does not decide whether the work is
 * finished. A classifier over `last_assistant_message` was measured at 83.3%
 * unclassifiable across 4,294 real values, so this records the EVENT and leaves
 * the verdict to whoever holds the marks — a triage key, a chart action step,
 * findings in a vessel. A stop is a fact; done is a judgement.
 */

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

/** Per-worker list of stop events, newest first. */
const listKey = (workerId: string) => `worker:stopped:${workerId}`
/** The set of workers ever seen, so a manager can ask "who has reported at all". */
const INDEX_KEY = "worker:stopped:index"
/** Seven days. A stop nobody read inside a week is history, not a signal. */
const TTL_SECONDS = 604800
const MAX_PER_WORKER = 50

/** Same shape as the rest of this surface: no spaces, no shell metacharacters. */
function safeId(v: unknown): string | null {
  if (typeof v !== "string") return null
  const s = v.trim()
  if (!s || s.length > 200) return null
  return /^[A-Za-z0-9._:@/-]+$/.test(s) ? s : null
}

export async function POST(request: Request) {
  const denied = await requireApiAccess(request, { write: true })
  if (denied) return denied

  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 })
  }

  const workerId = safeId(body.worker_id ?? body.workerId)
  if (!workerId) {
    return NextResponse.json(
      { ok: false, error: "worker_id is required and must be an identifier" },
      { status: 400 },
    )
  }

  // Recorded verbatim from the hook, with nothing inferred. `transcript_path` and
  // `cwd` are kept because they are how a human reconstructs what happened; they
  // are host paths, not secrets, and this route is writer-gated.
  const event = {
    worker_id: workerId,
    layer: safeId(body.layer) ?? "agent",
    event: safeId(body.event) ?? "stop",
    session_id: typeof body.session_id === "string" ? body.session_id : null,
    cwd: typeof body.cwd === "string" ? body.cwd : null,
    transcript_path: typeof body.transcript_path === "string" ? body.transcript_path : null,
    received_at: new Date().toISOString(),
  }

  try {
    const key = listKey(workerId)
    await redis.lpush(key, JSON.stringify(event))
    // Bounded on write. The chart JSONL and the a2a queue both grew without a
    // trim path and both became findings; this one is capped from its first commit.
    await redis.ltrim(key, 0, MAX_PER_WORKER - 1)
    await redis.expire(key, TTL_SECONDS)
    await redis.sadd(INDEX_KEY, workerId)
    return NextResponse.json({ ok: true, recorded: event }, { status: 201 })
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "store_unavailable", message: e instanceof Error ? e.message : "unknown" },
      { status: 503 },
    )
  }
}

export async function GET(request: Request) {
  const denied = await requireApiAccess(request)
  if (denied) return denied

  const url = new URL(request.url)
  const workerId = safeId(url.searchParams.get("workerId"))
  const rawLimit = Number(url.searchParams.get("limit") ?? "10")
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(rawLimit, 1), MAX_PER_WORKER) : 10

  try {
    if (!workerId) {
      const workers = (await redis.smembers(INDEX_KEY)) ?? []
      return NextResponse.json({ ok: true, workers })
    }
    const raw = (await redis.lrange(listKey(workerId), 0, limit - 1)) ?? []
    const events = raw.map((r) => {
      if (typeof r !== "string") return r
      try {
        return JSON.parse(r)
      } catch {
        // A row that will not parse is reported as unparseable rather than
        // dropped. A silently shorter list is the lie this whole surface exists
        // to stop telling.
        return { unparseable: true, raw: r }
      }
    })
    return NextResponse.json({ ok: true, workerId, count: events.length, events })
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: "store_unavailable", message: e instanceof Error ? e.message : "unknown" },
      { status: 503 },
    )
  }
}
