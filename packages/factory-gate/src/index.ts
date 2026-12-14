/**
 * @miadi/factory-gate — admit a write in a service outside the factory, on the factory's own answer.
 *
 * A service that is not the factory (a studio on a phone, an episode room) holds one secret of its own:
 * the writer token, `MIADI_API_TOKEN_WRITER`. A person holds a token the factory issued, and only the
 * factory knows whose it is. This gate admits the writer token by comparing it here, and admits any
 * other token only when the factory, asked at `GET /api/identity/me` with that token as Bearer, says
 * the token is a person's whose API tier is `write`. The writer token is never sent anywhere.
 *
 * The factory's answer is kept for a short while, under a SHA-256 of the token, never the token itself.
 * When the factory cannot be reached the write is refused and nothing is kept, so the next request asks
 * again. A token is sent only over HTTPS, or over plain HTTP to loopback or a tailnet address.
 */

/** The identity cookie the factory sets (Miadi `lib/identity.ts`), so one sign-in reads the same on every host. */
export const IDENTITY_COOKIE = "miadi_identity"

/** The factory asked when neither the option, `MIADI_URL` nor `MIADI_URL_BASE` names one. */
export const DEFAULT_FACTORY_URL = "https://miadi.sanctuaireagentique.com"

/** The factory's API tier for a token (Miadi `lib/api-access.ts`). */
export type ApiTier = "write" | "read" | null

/** Why a request was not admitted to write. */
export type RefusalReason =
  /** No token was presented. */
  | "no-token"
  /** The factory says the token is nobody's (401 or 403), or its answer names no person. */
  | "not-a-person"
  /** The token is a person's, and the factory gives it reads only. */
  | "read-tier"
  /** The factory could not be asked: network error, timeout, redirect, or a status other than 2xx, 401 and 403. */
  | "factory-unreachable"
  /** The factory URL is not one a token may be sent to (not HTTPS, and not loopback or the tailnet over HTTP). */
  | "insecure-factory-url"

export interface FactoryPerson {
  id: string
  name: string
  role: string | null
}

export interface Admission {
  /** True when the caller may write. */
  write: boolean
  /** How the caller was admitted: the writer token this host holds, or a person the factory vouches for. */
  via: "writer" | "person" | null
  /** The factory's tier for the token, when the factory answered for a person. */
  tier: ApiTier
  /** The person the factory named, when it named one. */
  person: FactoryPerson | null
  /** Why the caller may not write, or null when it may. */
  reason: RefusalReason | null
}

export interface FactoryGateOptions {
  /** The writer token this host holds. Default: `MIADI_API_TOKEN_WRITER`, read at each call. An unset one admits nobody. */
  writerToken?: string | null
  /** The factory's base URL. Default: `MIADI_URL`, then `MIADI_URL_BASE`, read at each call, then {@link DEFAULT_FACTORY_URL}. */
  factoryUrl?: string | null
  /** How long a write admission is kept, in ms. Default 60 000. */
  admitMs?: number
  /** How long a refusal the factory gave (nobody's, or read tier) is kept, in ms. Default 15 000. */
  refuseMs?: number
  /** How long one question to the factory may take, in ms. Default 10 000. */
  timeoutMs?: number
  /** The most answers kept at once. Default 500. */
  maxEntries?: number
  /** The fetch to use. Default: the global fetch. */
  fetch?: typeof fetch
  /** The clock, in ms. Default `Date.now`. */
  now?: () => number
}

export interface FactoryGate {
  /** Whether the token `request` presents may write, and who it is. */
  admit(request: Request): Promise<Admission>
  /** Whether `token` may write, and who it is. Use it to check a token a sign-in form posts. */
  admitToken(token: string | null | undefined): Promise<Admission>
  /** Shorthand for `(await admit(request)).write`. */
  mayWrite(request: Request): Promise<boolean>
  /** Forget every kept answer. */
  clear(): void
}

function env(name: string): string | undefined {
  const value = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[name]
  return value?.trim() || undefined
}

function cookieToken(request: Request): string | null {
  const raw = request.headers.get("cookie")
  if (!raw) return null
  for (const part of raw.split(";")) {
    const [key, ...rest] = part.trim().split("=")
    if (key === IDENTITY_COOKIE) {
      const value = rest.join("=").trim()
      try {
        return value ? decodeURIComponent(value) : null
      } catch {
        return null
      }
    }
  }
  return null
}

/** The token a request presents: `Authorization: Bearer <t>`, `x-miadi-token: <t>`, `?token=<t>`, or the identity cookie, in that order. */
export function presentedToken(request: Request): string | null {
  const auth = request.headers.get("authorization")
  if (auth && /^Bearer\s+/i.test(auth)) {
    const token = auth.replace(/^Bearer\s+/i, "").trim()
    if (token) return token
  }
  const header = request.headers.get("x-miadi-token")
  if (header?.trim()) return header.trim()
  try {
    const token = new URL(request.url).searchParams.get("token")
    if (token?.trim()) return token.trim()
  } catch {
    // A malformed URL is not a credential.
  }
  return cookieToken(request)
}

/** Compares without leaking where the first differing byte is. It does not hide length. */
export function tokensMatch(expected: string, presented: string): boolean {
  if (expected.length !== presented.length) return false
  let diff = 0
  for (let i = 0; i < expected.length; i += 1) diff |= expected.charCodeAt(i) ^ presented.charCodeAt(i)
  return diff === 0
}

function isLoopbackOrTailnet(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase()
  if (host === "localhost" || host === "::1") return true
  const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (!v4) return false
  const [a, b] = [Number(v4[1]), Number(v4[2])]
  if (a === 127) return true
  // 100.64.0.0/10: the tailnet's addresses, carried inside WireGuard.
  return a === 100 && b >= 64 && b <= 127
}

/**
 * The URL a token may be sent to, `<factory>/api/identity/me`, or null when the factory URL is not one:
 * not a URL, carries credentials, or is plain HTTP to anything but loopback or a tailnet address.
 */
export function identityEndpoint(factoryUrl: string): URL | null {
  let url: URL
  try {
    url = new URL(factoryUrl)
  } catch {
    return null
  }
  if (url.username || url.password) return null
  const secure = url.protocol === "https:" || (url.protocol === "http:" && isLoopbackOrTailnet(url.hostname))
  if (!secure) return null
  url.pathname = `${url.pathname.replace(/\/+$/, "")}/api/identity/me`
  url.search = ""
  url.hash = ""
  return url
}

async function keyOf(token: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(token))
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("")
}

const refusal = (reason: RefusalReason, extra: Partial<Admission> = {}): Admission => ({
  write: false,
  via: null,
  tier: null,
  person: null,
  reason,
  ...extra,
})

const WRITER: Admission = { write: true, via: "writer", tier: "write", person: null, reason: null }

interface Kept {
  admission: Admission
  until: number
}

/** A gate with its own kept answers. Create one per process, at module scope. */
export function createFactoryGate(options: FactoryGateOptions = {}): FactoryGate {
  const admitMs = options.admitMs ?? 60_000
  const refuseMs = options.refuseMs ?? 15_000
  const timeoutMs = options.timeoutMs ?? 10_000
  const maxEntries = Math.max(1, options.maxEntries ?? 500)
  const now = options.now ?? Date.now
  const kept = new Map<string, Kept>()
  const asking = new Map<string, Promise<Admission>>()

  const writerToken = () => (options.writerToken === undefined ? env("MIADI_API_TOKEN_WRITER") : options.writerToken?.trim() || undefined)
  const factoryUrl = () => (options.factoryUrl === undefined ? (env("MIADI_URL") ?? env("MIADI_URL_BASE")) : options.factoryUrl?.trim() || undefined) ?? DEFAULT_FACTORY_URL

  function keep(key: string, admission: Admission, ms: number): void {
    kept.delete(key)
    kept.set(key, { admission, until: now() + ms })
    while (kept.size > maxEntries) {
      const oldest = kept.keys().next().value
      if (oldest === undefined) break
      kept.delete(oldest)
    }
  }

  async function askFactory(endpoint: URL, token: string): Promise<Admission> {
    const fetchImpl = options.fetch ?? globalThis.fetch
    let response: Response
    try {
      response = await fetchImpl(endpoint, {
        headers: { accept: "application/json", authorization: `Bearer ${token}` },
        // A redirect would carry the question elsewhere: the gate asks the factory it names, or nobody.
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      return refusal("factory-unreachable")
    }
    if (response.status === 401 || response.status === 403) return refusal("not-a-person")
    if (!response.ok) return refusal("factory-unreachable")
    const me = (await response.json().catch(() => null)) as {
      person?: { id?: unknown; name?: unknown; role?: unknown }
      api_tier?: unknown
    } | null
    if (!me?.person || typeof me.person.id !== "string" || !me.person.id) return refusal("not-a-person")
    const person: FactoryPerson = {
      id: me.person.id,
      name: typeof me.person.name === "string" ? me.person.name : me.person.id,
      role: typeof me.person.role === "string" ? me.person.role : null,
    }
    const tier: ApiTier = me.api_tier === "write" || me.api_tier === "read" ? me.api_tier : null
    if (tier !== "write") return refusal("read-tier", { tier, person })
    return { write: true, via: "person", tier, person, reason: null }
  }

  async function admitToken(raw: string | null | undefined): Promise<Admission> {
    const token = raw?.trim()
    if (!token) return refusal("no-token")
    const writer = writerToken()
    if (writer && tokensMatch(writer, token)) return WRITER

    const endpoint = identityEndpoint(factoryUrl())
    if (!endpoint) return refusal("insecure-factory-url")

    const key = `${endpoint.href}\n${await keyOf(token)}`
    const hit = kept.get(key)
    if (hit && hit.until > now()) return hit.admission
    if (hit) kept.delete(key)

    const pending = asking.get(key)
    if (pending) return pending
    const question = askFactory(endpoint, token)
      .then((admission) => {
        if (admission.reason !== "factory-unreachable") keep(key, admission, admission.write ? admitMs : refuseMs)
        return admission
      })
      .finally(() => asking.delete(key))
    asking.set(key, question)
    return question
  }

  return {
    admit: (request) => admitToken(presentedToken(request)),
    admitToken,
    mayWrite: async (request) => (await admitToken(presentedToken(request))).write,
    clear: () => {
      kept.clear()
    },
  }
}
