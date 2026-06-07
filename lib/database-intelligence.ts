export interface RedisKeyScanner {
  scan: (cursor: string, options: { match: string; count: number }) => Promise<unknown>
}

export interface BoundedKeyScan {
  keys: string[]
  cursor: string
  rounds: number
  scanLimit: number
  truncated: boolean
}

const DEFAULT_SCAN_LIMIT = 5000
const DEFAULT_SCAN_COUNT = 1000
const DEFAULT_MAX_ROUNDS = 20

export function getDatabaseIntelligenceScanLimit(): number {
  const parsed = Number.parseInt(process.env.DATABASE_INTELLIGENCE_SCAN_LIMIT || "", 10)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : DEFAULT_SCAN_LIMIT
}

export async function boundedRedisKeyScan(
  redis: RedisKeyScanner,
  {
    pattern = "*",
    limit = getDatabaseIntelligenceScanLimit(),
    count = DEFAULT_SCAN_COUNT,
    maxRounds = DEFAULT_MAX_ROUNDS,
  }: {
    pattern?: string
    limit?: number
    count?: number
    maxRounds?: number
  } = {},
): Promise<BoundedKeyScan> {
  const keys: string[] = []
  let cursor = "0"
  let rounds = 0

  do {
    const remaining = Math.max(limit - keys.length, 1)
    const result = await redis.scan(cursor, { match: pattern, count: Math.min(count, remaining) })
    const [nextCursor, batch] = normalizeScanResult(result)

    keys.push(...batch)
    cursor = nextCursor
    rounds += 1
  } while (cursor !== "0" && keys.length < limit && rounds < maxRounds)

  return {
    keys: keys.slice(0, limit),
    cursor,
    rounds,
    scanLimit: limit,
    truncated: cursor !== "0" || keys.length > limit,
  }
}

export function categorizeDatabaseKeys(keys: string[]): Record<string, string[]> {
  return {
    workspace_activity: keys.filter((key) => key.match(/^Workspace\./)),
    github_events: keys.filter((key) => key.match(/^github:/)),
    agent_sessions: keys.filter((key) => key.match(/^session:|^agent:/)),
    redstones: keys.filter((key) => key.match(/^redstones:/)),
    lattices: keys.filter((key) => key.match(/^lattices:|^lattice:/)),
    forge_data: keys.filter((key) => key.match(/^Forge:/)),
  }
}

export function keyCategoryCounts(keys: string[]): Record<string, number> {
  const keysByCategory: Record<string, number> = {}

  for (const key of keys) {
    const prefix = key.split(/[:.]/)[0] || "other"
    keysByCategory[prefix] = (keysByCategory[prefix] || 0) + 1
  }

  return Object.fromEntries(
    Object.entries(keysByCategory).sort((a, b) => b[1] - a[1])
  )
}

export function intelligenceErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message.slice(0, 300)
  return String(error || "unknown error").slice(0, 300)
}

function normalizeScanResult(result: unknown): [string, string[]] {
  if (!Array.isArray(result)) return ["0", []]

  const cursor = result.length >= 1 ? String(result[0]) : "0"
  const batch = Array.isArray(result[1]) ? result[1].map(String) : []
  return [cursor, batch]
}
