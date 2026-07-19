import { getHonchoClient, isHonchoEnabled } from "@/lib/honcho-memory"
import { trace } from "@/lib/tracer"

/**
 * Chronicle registry — miadi-chronicle episodes remembered in Honcho.
 *
 * One session (`chronicle-registry`) holds one message per episode
 * registration, authored by the `miadi-chronicle` peer (never observed —
 * this is an exact registry, not derived psychology; messages still get
 * embeddings, so episodes are semantically searchable).
 *
 * The registry answers the knowing-before-acting questions that episode
 * number collisions made urgent (jgwill/Miadi#501): what episodes exist,
 * is number N taken, what is the highest number. The atomic claim gate
 * stays git-side and is NOT this layer's job.
 *
 * Canonical entry shape (shared with mkepisode birth registration and the
 * backfill script — keep in sync):
 *   metadata: { kind: "chronicle-episode", episode, slug, title, date,
 *               dir, series: "miadi-chronicle", source }
 */

export const CHRONICLE_PEER = "miadi-chronicle"
export const CHRONICLE_SESSION = "chronicle-registry"
export const EPISODE_KIND = "chronicle-episode"
// A renamed/renumbered dir on disk strands its registration; reconcile marks
// the stranded row with this kind so census filters exclude it (metadata is
// the mutable truth — message ids are opaque history, never re-keyed).
export const EPISODE_STALE_KIND = "chronicle-episode-stale"
// Direction memories. Lab A/B (honcho-lab receipt §9.3): one well-formed
// intention message outweighs the full episode table for "where is this
// going" recall. Authored by an OBSERVED peer (guillaume) so the deriver
// turns it into conclusions — unlike registry rows.
export const INTENTION_KIND = "chronicle-intention"
export const INTENTION_AUTHOR = "guillaume"

// Filter footgun (lab receipt §6.5): "$gte"-style operators return 200 with
// ZERO rows — no error. Only bare exact / gte / lte / in / icontains work.

export interface ChronicleEntry {
  episode: number
  title: string
  slug?: string
  date?: string
  dir?: string
  goal?: string
  source?: string
}

export interface ChronicleRecord {
  episode: number
  slug: string
  title: string
  date: string
  dir: string
  registeredAt: string
  messageId: string
}

export interface ChronicleCensus {
  count: number
  highest: number | null
  numbers: number[]
  duplicates: Array<{ episode: number; entries: ChronicleRecord[] }>
  gaps: number[]
  intentions: number
}

export interface ChronicleIntention {
  content: string
  date: string
  source: string
  pr: string
  registeredAt: string
}

async function registrySession() {
  const honcho = getHonchoClient()
  return honcho.session(CHRONICLE_SESSION, {
    peers: [[CHRONICLE_PEER, { observeMe: false, observeOthers: false }]],
    metadata: { series: "miadi-chronicle" },
  })
}

/** All registered episode records (fetches every page of the registry). */
export async function listEpisodes(): Promise<ChronicleRecord[] | null> {
  if (!isHonchoEnabled()) return null
  try {
    const session = await registrySession()
    const page = await session.messages({
      filters: { metadata: { kind: EPISODE_KIND } },
      size: 100,
    })
    const records: ChronicleRecord[] = []
    for await (const message of page) {
      const meta = (message.metadata || {}) as Record<string, unknown>
      const episode = Number(meta.episode)
      if (!Number.isSafeInteger(episode)) continue
      records.push({
        episode,
        slug: String(meta.slug ?? ""),
        title: String(meta.title ?? ""),
        date: String(meta.date ?? ""),
        dir: String(meta.dir ?? ""),
        registeredAt: message.createdAt,
        messageId: message.id,
      })
    }
    return records
  } catch (error: any) {
    trace("honcho.chronicle.list.error", { error: error?.message })
    return null
  }
}

/** All registered intention memories (direction recall entries). */
export async function listIntentions(): Promise<ChronicleIntention[] | null> {
  if (!isHonchoEnabled()) return null
  try {
    const session = await registrySession()
    const page = await session.messages({
      filters: { metadata: { kind: INTENTION_KIND } },
      size: 100,
    })
    const intentions: ChronicleIntention[] = []
    for await (const message of page) {
      const meta = (message.metadata || {}) as Record<string, unknown>
      intentions.push({
        content: message.content,
        date: String(meta.date ?? ""),
        source: String(meta.source ?? ""),
        pr: String(meta.pr ?? ""),
        registeredAt: message.createdAt,
      })
    }
    return intentions
  } catch (error: any) {
    trace("honcho.chronicle.intentions.error", { error: error?.message })
    return null
  }
}

/**
 * Register a direction memory. Authored by the observed INTENTION_AUTHOR
 * peer so the deriver produces conclusions from it — that is what makes it
 * dialectic-recallable (and A/B-verified stronger than the episode table
 * for direction questions).
 */
export async function registerIntention(intention: {
  text: string
  date?: string
  source?: string
  pr?: string
}): Promise<{ state: "registered" | "disabled" | "error"; error?: string }> {
  if (!isHonchoEnabled()) return { state: "disabled" }
  try {
    const session = await registrySession()
    await session.addPeers([
      [INTENTION_AUTHOR, { observeMe: true, observeOthers: false }],
    ])
    await session.addMessages([
      {
        peerId: INTENTION_AUTHOR,
        content: intention.text,
        metadata: {
          kind: INTENTION_KIND,
          date: intention.date ?? "",
          source: intention.source ?? "api",
          pr: intention.pr ?? "",
          series: "miadi-chronicle",
        },
      },
    ])
    trace("honcho.chronicle.intention.register", { source: intention.source })
    return { state: "registered" }
  } catch (error: any) {
    trace("honcho.chronicle.intention.error", { error: error?.message })
    return { state: "error", error: error?.message }
  }
}

/**
 * Census: what exists, highest number, duplicates, gaps up to highest.
 * Deterministic full scan by design — the lab showed dialectic silently
 * under-reports duplicates (6/8); narrative recall is fine there, number
 * allocation is not.
 */
export async function chronicleCensus(): Promise<ChronicleCensus | null> {
  const records = await listEpisodes()
  if (records === null) return null
  const intentions = await listIntentions()

  const byEpisode = new Map<number, ChronicleRecord[]>()
  for (const record of records) {
    const list = byEpisode.get(record.episode) ?? []
    list.push(record)
    byEpisode.set(record.episode, list)
  }

  const numbers = [...byEpisode.keys()].sort((a, b) => a - b)
  const highest = numbers.length ? numbers[numbers.length - 1] : null
  const duplicates = numbers
    .filter((n) => (byEpisode.get(n) ?? []).length > 1)
    .map((n) => ({ episode: n, entries: byEpisode.get(n)! }))
  const taken = new Set(numbers)
  const gaps: number[] = []
  for (let n = 1; highest !== null && n < highest; n += 1) {
    if (!taken.has(n)) gaps.push(n)
  }

  trace("honcho.chronicle.census", {
    count: numbers.length,
    highest,
    duplicates: duplicates.length,
  })
  return {
    count: numbers.length,
    highest,
    numbers,
    duplicates,
    gaps,
    intentions: intentions?.length ?? 0,
  }
}

/** Is episode number N taken? Returns every registration under that number. */
export async function checkEpisode(
  episode: number
): Promise<{ episode: number; taken: boolean; entries: ChronicleRecord[] } | null> {
  if (!isHonchoEnabled()) return null
  try {
    const session = await registrySession()
    const page = await session.messages({
      filters: { metadata: { kind: EPISODE_KIND, episode } },
      size: 100,
    })
    const entries: ChronicleRecord[] = []
    for await (const message of page) {
      const meta = (message.metadata || {}) as Record<string, unknown>
      entries.push({
        episode,
        slug: String(meta.slug ?? ""),
        title: String(meta.title ?? ""),
        date: String(meta.date ?? ""),
        dir: String(meta.dir ?? ""),
        registeredAt: message.createdAt,
        messageId: message.id,
      })
    }
    trace("honcho.chronicle.check", { episode, taken: entries.length > 0 })
    return { episode, taken: entries.length > 0, entries }
  } catch (error: any) {
    trace("honcho.chronicle.check.error", { episode, error: error?.message })
    return null
  }
}

/**
 * Register one episode. Idempotent on (episode, dir): a second registration
 * of the same directory reports already-registered; the same number under a
 * DIFFERENT directory is recorded too — the census is where collisions
 * become visible, not silently merged.
 */
export async function registerEpisode(
  entry: ChronicleEntry
): Promise<{ state: "registered" | "already-registered" | "disabled" | "error"; error?: string }> {
  if (!isHonchoEnabled()) return { state: "disabled" }
  try {
    const session = await registrySession()
    const dir = entry.dir ?? ""

    if (dir) {
      const existing = await session.messages({
        filters: { metadata: { kind: EPISODE_KIND, episode: entry.episode, dir } },
        size: 1,
      })
      if (existing.items.length > 0) {
        trace("honcho.chronicle.register.already", { episode: entry.episode, dir })
        return { state: "already-registered" }
      }
    }

    const contentLines = [
      `Episode ${entry.episode} — ${entry.title}`,
      entry.goal ? `goal: ${entry.goal}` : null,
      dir ? `dir: ${dir}` : null,
    ].filter(Boolean)

    await session.addMessages([
      {
        peerId: CHRONICLE_PEER,
        content: contentLines.join("\n"),
        metadata: {
          kind: EPISODE_KIND,
          episode: entry.episode,
          slug: entry.slug ?? "",
          title: entry.title,
          date: entry.date ?? "",
          dir,
          series: "miadi-chronicle",
          source: entry.source ?? "api",
        },
      },
    ])
    trace("honcho.chronicle.register", { episode: entry.episode, dir })
    return { state: "registered" }
  } catch (error: any) {
    trace("honcho.chronicle.register.error", {
      episode: entry.episode,
      error: error?.message,
    })
    return { state: "error", error: error?.message }
  }
}
