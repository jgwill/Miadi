/**
 * Search inside agent sessions as a person or an agent reads it through
 * GET /api/session/search (jgwill/Miadi#994).
 *
 * The search is the one `@miadi/hooks-interpreter` makes (`searchSessions`,
 * `miadi-hooks-interpret search`): the same sessions, moments and bounds, so a
 * seat on another host, or without file access to the capture, gets the answer
 * a seat on this host gets from the command.
 *
 * What stays on the host, as in lib/session-view.ts: the capture's location
 * (its root, a session's folder, its ledgers, the copies under `written/`,
 * transcripts), cwd, argv and pid. None of them is a field of the answer, and
 * `bounds.root` is dropped. What a session said, ran or wrote, quoted in an
 * excerpt or named as a moment's `ref`, is the answer itself and is returned.
 *
 * The read has a time budget, so an HTTP caller (the connector waits 30 s) gets
 * an answer that names what it did not read instead of a timeout.
 */
import { SEARCH_MOMENT_KINDS, searchSessions, type SearchBounds, type SearchMomentKind, type SearchSession } from "@miadi/hooks-interpreter"
import { sessionDataRoot } from "@/app/chronicle/lib/episodeSessions"

export const SEARCH_BUDGET_MS = 20_000
export const SEARCH_MAX_BUDGET_MS = 25_000

export interface SessionSearchQuery {
  q: string
  since?: string
  until?: string
  team?: string
  sessions?: string[]
  kinds?: SearchMomentKind[]
  limit?: number
  moments?: number
  budgetMs: number
}

export interface SessionSearchView {
  sessions: SearchSession[]
  count: number
  bounds: Omit<SearchBounds, "root">
  read_at: string
}

const list = (values: string[]): string[] =>
  values.flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean)

const num = (value: string | null): number | undefined => {
  if (value === null || value.trim() === "") return undefined
  const n = Number(value)
  return Number.isFinite(n) ? n : undefined
}

/** The query of GET /api/session/search, or what is wrong with it. */
export function searchQueryOf(params: URLSearchParams): SessionSearchQuery | { error: string; message: string } {
  const q = params.get("q")?.trim() ?? ""
  if (!q) return { error: "missing_query", message: "q names the words to look for." }
  const kinds = list(params.getAll("kind"))
  const unknown = kinds.filter((k) => !(SEARCH_MOMENT_KINDS as readonly string[]).includes(k))
  if (unknown.length) {
    return { error: "unknown_kind", message: `Unknown moment kind ${unknown.join(", ")}: use ${SEARCH_MOMENT_KINDS.join(", ")}.` }
  }
  const budget = num(params.get("budget_ms"))
  const sessions = list(params.getAll("session"))
  return {
    q,
    ...(params.get("since")?.trim() ? { since: params.get("since")!.trim() } : {}),
    ...(params.get("until")?.trim() ? { until: params.get("until")!.trim() } : {}),
    ...(params.get("team")?.trim() ? { team: params.get("team")!.trim() } : {}),
    ...(sessions.length ? { sessions } : {}),
    ...(kinds.length ? { kinds: kinds as SearchMomentKind[] } : {}),
    ...(num(params.get("limit")) !== undefined ? { limit: num(params.get("limit")) } : {}),
    ...(num(params.get("moments")) !== undefined ? { moments: num(params.get("moments")) } : {}),
    budgetMs: Math.min(Math.max(budget ?? SEARCH_BUDGET_MS, 1_000), SEARCH_MAX_BUDGET_MS),
  }
}

/** Search the capture on this host. A filter it cannot read is the caller's error, not the host's. */
export async function searchSessionsView(
  query: SessionSearchQuery,
  env: NodeJS.ProcessEnv = process.env,
): Promise<SessionSearchView | { error: string; message: string }> {
  let found
  try {
    found = await searchSessions({
      root: sessionDataRoot(env),
      query: query.q,
      since: query.since,
      until: query.until,
      team: query.team,
      sessions: query.sessions,
      kinds: query.kinds,
      limit: query.limit,
      moments: query.moments,
      budgetMs: query.budgetMs,
    })
  } catch (error) {
    return { error: "invalid_query", message: error instanceof Error ? error.message : String(error) }
  }
  const { root: _root, ...bounds } = found.bounds
  return { sessions: found.sessions, count: found.sessions.length, bounds, read_at: new Date().toISOString() }
}
