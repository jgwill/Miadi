import { requireApiAccess } from "@/lib/api-access"
import { NextRequest, NextResponse } from "next/server"
import { getTerminals, TERMINALS_TIMEOUT_MS, TideError } from "@miadi/tide"
import type { TideTerminalsResult } from "@miadi/tide"
import { accountsHeader, mergedListing, type AccountListing } from "@/lib/cockpit-accounts"
import { requestListingSources } from "@/lib/cockpit-viewer"

export const dynamic = "force-dynamic"

/**
 * LIVE tmux inventory for the operator cockpit — the surface a voice card's
 * `?mux=tmux&pane=%156&session=stcbot` deep link resolves against.
 *
 * WHY THIS ROUTE HAS A CACHE.
 *
 * 2026-08-07, from William's phone: this route answered 500 with
 * `tide operator terminals --format json failed: Command failed: …`, the
 * cockpit fell back to listing only herdr panes, and a reply to a voice message
 * naming `%156 · session stcbot` was refused with "That pane is not here."
 * `%156` was alive the whole time.
 *
 * Measured the same hour: the command exits **0** with correct JSON — in
 * **113.79s** across 52 panes. Nothing was failing. `getTerminals` was killing
 * it at 8s, and `execFile` reports a timeout kill with the same
 * `Command failed:` string it uses for a genuine non-zero exit, so the route
 * asserted a failure it had never observed.
 *
 * WHERE THE 115 SECONDS GOES — profiled, not assumed, and it is not ours to fix.
 *
 *   tmux -V (binary startup, no server)          →     9 ms
 *   tmux display-message -p '#{pid}'             → 1 140 ms
 *   tmux list-panes -a -F <10 fields, 52 panes>  →   977 ms
 *   git -C <pane cwd> remote get-url origin      →    10-13 ms
 *
 * Every tmux SERVER round-trip costs ~1.1s on this host (41 sessions), whatever
 * it asks for — and `tide_runtime.terminal_inventory` makes **1 + 2N** of them
 * for N panes: one bulk `list-panes -a -F`, then per pane
 * `DomainDetector.detect(cwd, tmux_pane)` fires `tmux show-environment -t` and
 * `tmux display-message -t` again. 1 + 2×52 = 105 round-trips × ~1.1s ≈ 115s,
 * which is the whole measurement.
 *
 * The waste is exact: the session_name and window_name those per-pane calls go
 * back for are ALREADY in `_TMUX_PANE_FORMAT`, in the row the bulk call
 * returned. Passing the known row into `detect()` would make this a ~1s
 * command. Git is not the cost (10ms), and domain classification is not
 * useless — 11 of 52 panes do resolve a domain. UPSTREAM FINDING, owed to
 * tide-runtime; we do not own that binary and have not touched it.
 *
 * WHY CACHE + STALE-WHILE-REVALIDATE, and not simply a longer timeout.
 *
 * A longer timeout alone is correct and unusable: every cockpit load would block
 * ~2 minutes before a deep link could resolve, on a phone, which is the exact
 * moment this surface exists to serve. A cache makes the slow collection happen
 * ONCE and be paid by whoever is unlucky, while every later arrival resolves
 * instantly. Both are needed — the timeout so a slow success is a success, the
 * cache so a slow success is not a slow page.
 *
 * WHY NOT A PARTIAL RESPONSE (`tmux list-panes` directly, dropping domains).
 * It would be fast and would carry everything an arrival needs. It was refused
 * because it puts a SECOND mechanism on the same surface: two producers of "the
 * tmux inventory" that can disagree, one of which silently omits `domain_id`
 * that the cockpit groups by. If the cold start ever proves too slow to live
 * with, that is the next move — behind an explicit `?partial=1`, never as a
 * silent substitution.
 *
 * THE STRONGEST ARGUMENT AGAINST THIS: a cached pane inventory can be WRONG in
 * the one way this cockpit refuses to be wrong — a pane id that has been reused
 * belongs to someone else now. That is why staleness is bounded (`MAX_STALE_MS`)
 * rather than unlimited, why the age is on every response as a header, and why
 * a request that finds only expired data waits for a real collection instead of
 * serving the old one. Ten minutes of drift is the accepted cost; an hour is not.
 */

/** Serve from cache untouched. Below this age a refresh is not even started. */
const FRESH_MS = numFromEnv("TIDE_TERMINALS_FRESH_MS", 20_000)
/**
 * Serve stale immediately and revalidate behind it. Beyond this, the data is
 * old enough that a reused pane id becomes a real hazard, so we block instead.
 */
const MAX_STALE_MS = numFromEnv("TIDE_TERMINALS_MAX_STALE_MS", 600_000)
/**
 * How long one collection is given. Defaults to the package's measured limit;
 * overridable on the unit so a herd that outgrows this host can be tuned
 * WITHOUT a rebuild — the previous limit was a literal in a published package,
 * which is why an 8s cap survived the herd growing an order of magnitude.
 */
const COLLECT_TIMEOUT_MS = numFromEnv("TIDE_TERMINALS_TIMEOUT_MS", TERMINALS_TIMEOUT_MS)

function numFromEnv(name: string, fallback: number): number {
  const raw = process.env[name]?.trim()
  const n = raw ? Number(raw) : NaN
  return Number.isFinite(n) && n > 0 ? n : fallback
}

interface Inventory {
  rows: TideTerminalsResult
  collectedAt: number
  collectionMs: number
}

// Module scope, so it survives requests in a long-lived Next server. Keyed by
// the `domain` filter: a filtered inventory is a different answer, and caching
// it under the unfiltered key would serve a subset as if it were the herd.
const cache = new Map<string, Inventory>()
const inflight = new Map<string, Promise<Inventory>>()
/** When each collection in flight started: a `fresh=1` read joins only one that started after it arrived. */
const inflightStarted = new Map<string, number>()

/**
 * One collection per key at a time. Without this, a cockpit that fires four
 * fetches (or a phone that reloads twice) starts four 2-minute Python processes
 * that each walk every pane with `git` — the herd would feel it.
 */
function collect(key: string, domain?: string): Promise<Inventory> {
  const existing = inflight.get(key)
  if (existing) return existing

  const startedAt = Date.now()
  const run = getTerminals({ domain, timeoutMs: COLLECT_TIMEOUT_MS })
    .then(rows => {
      const entry: Inventory = {
        rows,
        collectedAt: Date.now(),
        collectionMs: Date.now() - startedAt,
      }
      cache.set(key, entry)
      return entry
    })
    .finally(() => {
      inflight.delete(key)
      inflightStarted.delete(key)
    })

  // Mark the stored promise handled: a background revalidation nobody awaits
  // must not take the server down with an unhandled rejection.
  run.catch(() => {})
  inflight.set(key, run)
  inflightStarted.set(key, startedAt)
  return run
}

/**
 * A collection that started at or after `since`, for a `fresh=1` read (jgwill/Miadi#868). One
 * that started earlier may predate the pane the reader asks for, so it is waited out, not joined.
 */
async function collectSince(key: string, domain: string | undefined, since: number): Promise<Inventory> {
  for (;;) {
    const running = inflight.get(key)
    if (!running) return collect(key, domain)
    if ((inflightStarted.get(key) ?? 0) >= since) return running
    await running.catch(() => {})
  }
}

function describe(err: unknown): { reason: string; message: string; detail: Record<string, unknown> } {
  if (err instanceof TideError) {
    const d = err.detail
    return {
      reason:
        d?.kind === "timeout"
          ? "inventory_collection_timeout"
          : d?.kind === "binary_missing" || d?.kind === "binary_not_executable"
            ? "tide_binary_unusable"
            : d?.kind === "exit"
              ? "tide_exited_nonzero"
              : d?.kind === "non_json"
                ? "tide_output_not_json"
                : "tide_unavailable",
      message: err.message,
      detail: {
        kind: err.kind,
        elapsed_ms: d?.elapsedMs ?? null,
        timeout_ms: d?.timeoutMs ?? null,
        exit_code: d?.exitCode ?? null,
        signal: d?.signal ?? null,
      },
    }
  }
  return {
    reason: "tide_unavailable",
    message: err instanceof Error ? err.message : String(err),
    detail: { kind: "unknown" },
  }
}

/**
 * The 200 body stays a BARE ARRAY of targets — unchanged from the first version
 * of this route, because `app/tide/page.tsx` checks `Array.isArray(r.data)` and
 * a reshaped success would break the arrival it exists to serve. Freshness
 * travels in headers, where it cannot break a consumer that ignores it.
 */
function serve(entry: Inventory, freshness: "fresh" | "stale", listing: Listing): NextResponse {
  const age = Date.now() - entry.collectedAt
  return NextResponse.json(listing.rows, {
    headers: {
      "cache-control": "no-store",
      "x-tide-inventory-freshness": freshness,
      "x-tide-inventory-age-ms": String(age),
      "x-tide-inventory-collected-at": new Date(entry.collectedAt).toISOString(),
      "x-tide-collection-ms": String(entry.collectionMs),
      "x-tide-inventory-panes": String(listing.rows.length),
      // Which accounts this answer lists for the reader, and why one lists nothing (jgwill/Miadi#1165).
      "x-tide-inventory-accounts": accountsHeader(listing.accounts),
    },
  })
}

interface Listing {
  rows: TideTerminalsResult
  accounts: AccountListing[]
}

/**
 * The inventory as this reader's cockpit lists it (jgwill/Miadi#1165): the factory account's
 * rows as collected above, then the rows of each other account on this host that resolves to
 * the reader. The cache above holds the factory's account alone, so one reader's accounts are
 * never served to another, and each row of it is resolved for this reader before it is listed.
 * Other accounts are read through `readOtherAccount` (lib/cockpit-accounts.ts), the door of H8.
 */
async function listingFor(req: NextRequest, entry: Inventory, domain?: string): Promise<Listing> {
  return mergedListing(entry.rows, "terminals", await requestListingSources(req), { domain })
}

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req)
  if (denied) return denied
  const domain = req.nextUrl.searchParams.get("domain")?.trim() || undefined
  const key = domain ?? "*"

  const cached = cache.get(key)
  const age = cached ? Date.now() - cached.collectedAt : null
  // `fresh=1`: a pane seconds old is asked for (a session /missions just resumed, jgwill/Miadi#868),
  // so the cache cannot answer. Same producer, awaited, from a collection that started after this
  // request arrived (`collectSince`).
  const arrived = Date.now()
  const fresh = req.nextUrl.searchParams.get("fresh") === "1"

  if (!fresh && cached && age !== null && age <= FRESH_MS) return serve(cached, "fresh", await listingFor(req, cached, domain))

  if (!fresh && cached && age !== null && age <= MAX_STALE_MS) {
    // Stale-while-revalidate: he gets an answer now, and the next arrival gets
    // a fresher one. The refresh is deliberately not awaited.
    void collect(key, domain).catch(err => {
      console.error(`[api/tide/terminals] background revalidation failed: ${describe(err).message}`)
    })
    return serve(cached, "stale", await listingFor(req, cached, domain))
  }

  try {
    const entry = await (fresh ? collectSince(key, domain, arrived) : collect(key, domain))
    return serve(entry, "fresh", await listingFor(req, entry, domain))
  } catch (err) {
    const { reason, message, detail } = describe(err)
    // Full detail — including the resolved binary path — to the server log. The
    // body carries the shape of the failure without the filesystem, following
    // the same split as `app/api/tide/herdr/route.ts`.
    console.error(`[api/tide/terminals] ${reason}: ${message}`)
    return NextResponse.json(
      {
        available: false,
        reason,
        // Absolute paths out of the body — they are already in the log above,
        // and this surface is reachable through the public tunnel. Two segments
        // minimum, so a lone "/" or a relative fragment survives intact.
        error: message.replace(/\/[\w.@+-]+(?:\/[\w.@+-]+)+/g, "<path>"),
        ...detail,
        // A pane absent from an inventory we could not collect is NOT a pane
        // that is gone. The cockpit reads this to say so.
        inventory_known: false,
        last_success_at: cached ? new Date(cached.collectedAt).toISOString() : null,
        last_success_age_ms: age,
        limit_ms: COLLECT_TIMEOUT_MS,
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    )
  }
}
