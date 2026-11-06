/**
 * The browser as a known reader of the Miadi app (jgwill/Miadi#706).
 *
 * Reads that need no one (the catalog, files, search) stay on the local
 * checkout. Anything that depends on who is reading, and every write, goes
 * through the app's own routes, so the app keeps the one gate it already has
 * (`lib/api-access.ts`, `lib/identity.ts`, `lib/ceremony-access.ts`).
 *
 * Two tokens, each for what it is:
 * - `MIADI_PERSON_TOKEN` is a person. It is the bearer of every read, so a
 *   ceremony or circle shows what that person's seat allows and nothing more.
 *   Unset, `MIADI_ACCOUNT_TOKEN` is that person: who this Unix account acts for,
 *   written to `~/.miadi/person.env` when the account is bound (jgwill/Miadi#937).
 * - `MIADI_API_TOKEN_WRITER` passes the write gate. It is the bearer of writes,
 *   with the person named beside it in `x-miadi-person-token`, the way the app
 *   expects an agent acting for someone (`lib/review-ceremony.ts`).
 * - A person's own act in a talking circle (a turn, a witness, a diary entry,
 *   a close) goes with the person's token alone: those routes take the act
 *   from the bearer and refuse the writer token (`postAsPerson`).
 * Either alone works for what it can do. A token is only ever sent to the app
 * chosen at start, and never over plain http to a host that is not this one.
 */

import fs from "node:fs"
import { readWebBases } from "@miadi/inquiry-weave"

export const TOKEN_ENV = "MIADI_API_TOKEN_WRITER"
export const PERSON_TOKEN_ENV = "MIADI_PERSON_TOKEN"
export const ACCOUNT_TOKEN_ENV = "MIADI_ACCOUNT_TOKEN"
export const PERSON_TOKEN_HEADER = "x-miadi-person-token"

/** What `--env` may set. Anything else in the file (PATH included) is left alone. */
export const ENV_FILE_KEYS = [
  TOKEN_ENV,
  PERSON_TOKEN_ENV,
  ACCOUNT_TOKEN_ENV,
  "MIADI_CHRONICLE_ROOT",
  "MIADI_WEB_URL",
  "MIADI_URL_BASE_INTERNAL",
  "MIADI_URL_BASE",
  "MIADI_CHRONICLE_MW_URL",
  "MIADI_CHRONICLE_SUBMIT_ON_DELIVER",
] as const

/**
 * Load the allowed `KEY=value` lines of a file into the environment: `export`
 * prefixes, quotes and `#` comments are understood, nothing is expanded. A key
 * the file sets wins over one already set, since the file was named on purpose.
 * Returns the keys it set.
 */
export function loadEnvFile(path: string, env: NodeJS.ProcessEnv = process.env): string[] {
  const allowed = new Set<string>(ENV_FILE_KEYS)
  const loaded: string[] = []
  for (const raw of fs.readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#")) continue
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line)
    if (!m || !allowed.has(m[1]!)) continue
    let value = m[2]!
    const quoted = /^(["'])(.*?)\1(?:\s+#.*)?$/.exec(value)
    if (quoted) value = quoted[2]!
    else value = value.replace(/\s+#.*$/, "").trim()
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
  /** What the app lets this reader do (`/api/identity/me`), `*` for an admin. */
  permissions: string[]
}

/** The reader holds `permission`, by name or as an admin (`*`). */
export function holds(reader: Reader | null | undefined, permission: string): boolean {
  return Boolean(reader && (reader.permissions.includes(permission) || reader.permissions.includes("*")))
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    /** The answer's JSON, when it had one: a refusal can still carry a plan. */
    readonly body?: unknown,
  ) {
    super(message)
  }
}

/** A token may travel to https, or to plain http on this machine only. */
export function mayCarryToken(base: string): boolean {
  try {
    const url = new URL(base)
    if (url.protocol === "https:") return true
    return url.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
  } catch {
    return false
  }
}

export interface Tokens {
  writer?: string
  person?: string
}

export class MiadiApi {
  /** Set once the app has answered who is reading; false when it refused the token. */
  accepted: boolean | undefined

  constructor(
    readonly base: string,
    private readonly tokens: Tokens = {},
  ) {}

  /** A token is set (whether or not the app accepted it yet). */
  get signed(): boolean {
    return Boolean(this.tokens.writer || this.tokens.person)
  }

  /** A person is named, so seats apply. */
  get asPerson(): boolean {
    return Boolean(this.tokens.person)
  }

  /** Writes are offered: a token is set and the app did not refuse it. */
  get mayWrite(): boolean {
    return this.signed && this.accepted !== false
  }

  private headers(write: boolean, asPerson = false): Record<string, string> {
    const { writer, person } = this.tokens
    const bearer = asPerson ? person : write ? (writer ?? person) : (person ?? writer)
    const headers: Record<string, string> = {}
    if (bearer) headers.authorization = `Bearer ${bearer}`
    if (write && !asPerson && writer && person) headers[PERSON_TOKEN_HEADER] = person
    return headers
  }

  private async call<T>(
    method: "GET" | "POST",
    path: string,
    body?: unknown,
    options: { asPerson?: boolean; write?: boolean; timeoutMs?: number } = {},
  ): Promise<T> {
    const { asPerson = false, write = method === "POST", timeoutMs = 20_000 } = options
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      const response = await fetch(`${this.base}${path}`, {
        method,
        signal: controller.signal,
        headers: {
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...this.headers(write, asPerson),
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
        throw new ApiError(detail?.message ?? detail?.error ?? `${method} ${path}: HTTP ${response.status}`, response.status, detail?.error, json ?? undefined)
      }
      return json as T
    } finally {
      clearTimeout(timer)
    }
  }

  get<T>(path: string): Promise<T> {
    return this.call<T>("GET", path)
  }

  post<T>(path: string, body: unknown, options: { timeoutMs?: number } = {}): Promise<T> {
    return this.call<T>("POST", path, body, options)
  }

  /** A read whose answer depends on whether the write would pass (a shelf only a writer sees): sent as the write is. */
  getAsWriter<T>(path: string): Promise<T> {
    return this.call<T>("GET", path, undefined, { write: true })
  }

  /**
   * A person's own act: a turn, a witness, a diary entry, a close, a ceremony
   * opened. The person's token is the only bearer, since the circle routes
   * take the act from whoever the bearer is and refuse the writer token.
   */
  async postAsPerson<T>(path: string, body: unknown): Promise<T> {
    if (!this.tokens.person) throw new ApiError(`This is a person's act: set ${PERSON_TOKEN_ENV}.`, 0, "person_required")
    if (this.accepted === false) throw new ApiError("The app refused the token.", 401, "token_refused")
    return this.call<T>("POST", path, body, { asPerson: true })
  }

  /** Who the app says is reading. Marks the client refused on 401 or 403. */
  async me(): Promise<Reader | null> {
    if (!this.signed) return null
    try {
      const me = await this.get<{
        person?: { id: string; name: string; role?: string }
        api_tier?: string
        circles?: Array<{ id: string; name: string }>
        permissions?: unknown
      }>("/api/identity/me")
      this.accepted = Boolean(me.person)
      if (!me.person) return null
      return {
        id: me.person.id,
        name: me.person.name,
        role: me.person.role,
        tier: me.api_tier,
        circles: (me.circles ?? []).map((circle) => ({ id: circle.id, name: circle.name })),
        permissions: Array.isArray(me.permissions) ? me.permissions.filter((p): p is string => typeof p === "string") : [],
      }
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) this.accepted = false
      throw error
    }
  }

  /** Would the episode door take a write (a lineage edge) from this client? The room's lineage form asks the same. */
  async mayMint(): Promise<boolean> {
    if (!this.mayWrite) return false
    try {
      const body = await this.call<{ capabilities?: { mint?: boolean } }>("GET", "/api/chronicle/episodes", undefined, { write: true })
      return body?.capabilities?.mint === true
    } catch {
      return false
    }
  }

  /** Would the app record a write from this client? The web room asks the attention door the same. */
  async mayAnswer(): Promise<boolean> {
    if (!this.mayWrite) return false
    try {
      const body = await this.call<{ capabilities?: { answer?: boolean } }>("GET", "/api/chronicle/attention?capabilities=1", undefined, { write: true })
      return body?.capabilities?.answer === true
    } catch {
      return false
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

export interface Connection {
  api: MiadiApi | null
  /** Why a token was not attached, when one was set. */
  warning?: string
}

/**
 * The app this browser talks to. `--url` wins; otherwise the local app, then
 * the tailnet one (`MIADI_URL_BASE_INTERNAL`). The public front is used only
 * when named with `--url`, so a token never goes there by accident. Probes
 * carry no token.
 */
export async function connectApi(url?: string, env: NodeJS.ProcessEnv = process.env): Promise<Connection> {
  const tokens: Tokens = {
    writer: env[TOKEN_ENV]?.trim() || undefined,
    person: env[PERSON_TOKEN_ENV]?.trim() || env[ACCOUNT_TOKEN_ENV]?.trim() || undefined,
  }
  const make = (base: string): Connection => {
    const clean = base.replace(/\/+$/, "")
    if ((tokens.writer || tokens.person) && !mayCarryToken(clean)) {
      return { api: new MiadiApi(clean), warning: `${clean} is plain http on another host: the token stays home and the app is read-only.` }
    }
    return { api: new MiadiApi(clean, tokens) }
  }
  if (url) return make(url)
  const bases = readWebBases(env)
  for (const base of [bases.local, bases.internal]) {
    if (base && (await answers(base.replace(/\/+$/, "")))) return make(base)
  }
  return { api: null }
}

// ---------------------------------------------------------------------------
// The routes the browser uses, typed as the app answers them (checked 2026-10-01)
// ---------------------------------------------------------------------------

export function answerAttention(
  api: MiadiApi,
  episode: string,
  id: string,
  answer: string,
): Promise<{ ok: boolean; result?: { synchronized?: boolean } }> {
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
 * What a ceremony shows a seated reader: its kind, direction, intention,
 * episode, circle and whether it is closed. Never its turns: those are
 * people's words, read in the circle (jgwill/Miadi#680, D3).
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
  return {
    kind: "ceremony",
    id: view.ceremony.id,
    type: view.ceremony.type,
    direction: view.ceremony.direction,
    intentions: (Array.isArray(intentions) ? intentions : intentions ? [intentions] : []).map((line) => line.replace(/\s+/g, " ").trim()),
    episode: view.episode?.episode_path,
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

export type LineageField = "relates_to" | "continues_from"

export interface LineageResult {
  ok?: boolean
  edges?: Array<{ from: string; to: string; field: string; manifest: { alreadyPresent?: boolean; wrote?: boolean }; wheel: { state: string; error?: string } }>
  landing?: unknown
  drift?: string[]
}

/**
 * Relate one episode to another, as the room's lineage form does
 * (`app/chronicle/components/EpisodeLineage.tsx`): the door writes episode.yaml,
 * puts the edge and its words on the wheel, and lands the commit.
 */
export function authorLineage(
  api: MiadiApi,
  episode: string,
  edge: { field: LineageField; to: string; relation: string; reverse?: string },
): Promise<LineageResult> {
  return api.post(`/api/chronicle/episodes/${encodeURIComponent(episode)}/lineage`, edge)
}

/** What a lineage answer means, in the room's words. */
export function lineageMessage(result: LineageResult, target: string, both: boolean): { ok: boolean; message: string } {
  const edges = result.edges ?? []
  const kept = edges.filter((edge) => edge.manifest.alreadyPresent)
  const owed = edges.filter((edge) => edge.wheel.state === "pending")
  const parts = [
    kept.length === edges.length && edges.length ? `${target} was already related; its words were kept.` : `${target} is related${both ? ", both ways" : ""}.`,
  ]
  if (owed.length) parts.push(`The wheel is owed: ${owed.map((edge) => edge.wheel.error ?? edge.wheel.state).join("; ")}`)
  return { ok: owed.length === 0, message: parts.join(" ") }
}

export function addReview(
  api: MiadiApi,
  episode: string,
  review: string,
): Promise<{ ok?: boolean; review?: { title?: string; id?: string }; ceremony?: { state?: string } }> {
  return api.post(`/api/chronicle/episodes/${encodeURIComponent(episode)}/reviews`, { review })
}
