/**
 * The browser as a known reader of the Miadi app (phase P2, jgwill/Miadi#706).
 *
 * Reads that need no one (the catalog, files, search) stay on the local
 * checkout. Anything that depends on who is reading, and every write, goes
 * through the app's own routes with the writer token, so the app keeps the
 * one gate it already has (`lib/api-access.ts`, `lib/identity.ts`).
 *
 * - the token: `MIADI_API_TOKEN_WRITER`, sent as `Authorization: Bearer`
 * - the app: `--url`, else the first of MIADI_WEB_URL (or 127.0.0.1:3335),
 *   MIADI_URL_BASE_INTERNAL, MIADI_URL_BASE whose /api/health answers
 * - `--env <file>` loads either or both from a file before anything is read
 */

import fs from "node:fs"
import { readWebBases } from "@miadi/inquiry-weave"

export const TOKEN_ENV = "MIADI_API_TOKEN_WRITER"

/**
 * Load `KEY=value` lines into the environment: `export` prefixes, quotes and
 * `#` comments are understood, nothing is expanded. A key given by the file
 * wins over one already set, since the file was named on purpose.
 */
export function loadEnvFile(path: string, env: NodeJS.ProcessEnv = process.env): string[] {
  const loaded: string[] = []
  for (const raw of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line)
    if (!m) continue
    let value = m[2]!
    const quoted = /^(["'])([\s\S]*)\1$/.exec(value)
    if (quoted) value = quoted[2]!
    else value = value.replace(/\s+#.*$/, "")
    env[m[1]!] = value
    loaded.push(m[1]!)
  }
  return loaded
}

export interface Reader {
  id: string
  name: string
  role?: string
  tier?: string
  /** Circles the reader sits in. */
  circles: Array<{ id: string; name: string }>
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message)
  }
}

export class MiadiApi {
  constructor(
    readonly base: string,
    private readonly token?: string,
  ) {}

  get signed(): boolean {
    return Boolean(this.token)
  }

  private async call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 20_000)
    try {
      const response = await fetch(`${this.base}${path}`, {
        method,
        signal: controller.signal,
        headers: {
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...(this.token ? { authorization: `Bearer ${this.token}` } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      })
      const text = await response.text()
      let json: unknown = null
      try {
        json = text ? JSON.parse(text) : null
      } catch {
        json = null
      }
      if (!response.ok) {
        const detail = json as { error?: string; message?: string } | null
        throw new ApiError(detail?.message ?? detail?.error ?? `${method} ${path}: HTTP ${response.status}`, response.status, detail?.error)
      }
      return json as T
    } finally {
      clearTimeout(timer)
    }
  }

  get<T>(path: string): Promise<T> {
    return this.call<T>("GET", path)
  }

  post<T>(path: string, body: unknown): Promise<T> {
    return this.call<T>("POST", path, body)
  }

  async me(): Promise<Reader | null> {
    if (!this.token) return null
    const me = await this.get<{
      person?: { id: string; name: string; role?: string }
      api_tier?: string
      circles?: Array<{ id: string; name: string }>
    }>("/api/identity/me")
    if (!me.person) return null
    return {
      id: me.person.id,
      name: me.person.name,
      role: me.person.role,
      tier: me.api_tier,
      circles: (me.circles ?? []).map((circle) => ({ id: circle.id, name: circle.name })),
    }
  }
}

async function answers(base: string): Promise<boolean> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  try {
    const response = await fetch(`${base}/api/health`, { signal: controller.signal })
    return response.ok
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** The app this browser talks to, or null when none answers. */
export async function connectApi(url?: string, env: NodeJS.ProcessEnv = process.env): Promise<MiadiApi | null> {
  const token = env[TOKEN_ENV]?.trim() || undefined
  if (url) return new MiadiApi(url.replace(/\/+$/, ""), token)
  const bases = readWebBases(env)
  for (const base of [bases.local, bases.internal, bases.public]) {
    if (base && (await answers(base.replace(/\/+$/, "")))) return new MiadiApi(base.replace(/\/+$/, ""), token)
  }
  return null
}

// ---------------------------------------------------------------------------
// The routes P2 uses, typed as the app answers them (checked 2026-09-30)
// ---------------------------------------------------------------------------

export interface AttentionItem {
  id: string
  question: string
  unlocks?: string
  asked?: string
  state: "open" | "answered" | string
  answer: string | null
  answered_at: string | null
  episode?: string
}

export async function listAttention(api: MiadiApi, episode: string): Promise<{ items: AttentionItem[]; canAnswer: boolean }> {
  const result = await api.get<{ capabilities?: { answer?: boolean }; items?: AttentionItem[] }>(
    `/api/chronicle/attention?episode=${encodeURIComponent(episode)}&state=all`,
  )
  return { items: result.items ?? [], canAnswer: Boolean(result.capabilities?.answer) }
}

export function answerAttention(api: MiadiApi, episode: string, id: string, answer: string): Promise<{ ok: boolean }> {
  return api.post("/api/chronicle/attention", { episode, id, answer, expectedState: "open" })
}

export interface CeremonyCard {
  kind: "ceremony"
  id: string
  type?: string
  direction?: string
  intentions: string[]
  episode?: string
  circle?: string
  closed: boolean
  /** What this reader may do here, as the app says (`can`). */
  can: string[]
}

export interface CircleCard {
  kind: "circle"
  id: string
  name: string
  intention?: string
  direction?: string
  type?: string
  active: boolean
  facilitator?: string
  ceremonies: number
  can: string[]
}

const trueKeys = (can: unknown): string[] =>
  can && typeof can === "object" ? Object.entries(can as Record<string, unknown>).filter(([, v]) => v === true).map(([k]) => k) : []

/**
 * What a ceremony shows a reader the app lets in: its kind, direction,
 * intention, episode, circle and whether it is closed. Never its turns: those
 * are people's words, read in the circle (jgwill/Miadi#680, D3).
 */
export async function ceremonyCard(api: MiadiApi, id: string): Promise<CeremonyCard> {
  const view = await api.get<{
    ceremony: { id: string; type?: string; direction?: string; intentions?: string[] | string }
    episode?: { episode_path?: string; episode_number?: number } | null
    circle?: { name?: string } | null
    closed?: boolean
    can?: unknown
  }>(`/api/ceremony/${encodeURIComponent(id)}`)
  const intentions = view.ceremony.intentions
  const episode = view.episode?.episode_path
  return {
    kind: "ceremony",
    id: view.ceremony.id,
    type: view.ceremony.type,
    direction: view.ceremony.direction,
    intentions: (Array.isArray(intentions) ? intentions : intentions ? [intentions] : []).map((line) => line.replace(/\s+/g, " ").trim()),
    episode,
    circle: view.circle?.name,
    closed: Boolean(view.closed),
    can: trueKeys(view.can),
  }
}

export async function circleCard(api: MiadiApi, id: string): Promise<CircleCard> {
  const view = await api.get<{
    circle: { id: string; name: string; intention?: string; direction?: string; circle_type?: string; active?: boolean; facilitator_name?: string }
    ceremonies?: unknown[]
    can?: unknown
  }>(`/api/circles/${encodeURIComponent(id)}`)
  return {
    kind: "circle",
    id: view.circle.id,
    name: view.circle.name,
    intention: view.circle.intention?.replace(/\s+/g, " ").trim(),
    direction: view.circle.direction,
    type: view.circle.circle_type,
    active: view.circle.active !== false,
    facilitator: view.circle.facilitator_name,
    ceremonies: Array.isArray(view.ceremonies) ? view.ceremonies.length : 0,
    can: trueKeys(view.can),
  }
}

export function addReview(api: MiadiApi, episode: string, review: string): Promise<{ ok?: boolean; review?: { title?: string; id?: string } }> {
  return api.post(`/api/chronicle/episodes/${encodeURIComponent(episode)}/reviews`, { review })
}
