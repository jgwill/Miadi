/**
 * Who asks the door. The factory's writer token is compared here. Everybody else is answered by the Miadi app
 * (/api/identity/me), with the credential the caller sent: a bearer token, or the app's sign-in cookie.
 */

import { createHash, timingSafeEqual } from "node:crypto"
import type { IncomingMessage } from "node:http"

export interface Identity {
  name: string
  write: boolean
  /** How the caller proved it: the writer token, a Miadi bearer token, or the app's sign-in cookie. */
  via?: "writer" | "bearer" | "cookie"
  /** Miadi does not answer now, and said this some time ago. It is enough to go on reading, never to write. */
  before?: boolean
}

/** What a request says of its caller. A media sign-in keeps one in memory, to ask Miadi again with it. */
export type Credentials = Pick<IncomingMessage, "headers">
/** Null: nobody. It throws MiadiUnavailable when it could not be asked. */
export type Identify = (req: Credentials) => Promise<Identity | null>

/** The Miadi app's sign-in cookie (lib/identity.ts IDENTITY_COOKIE). */
export const IDENTITY_COOKIE = "miadi_identity"

/** The app did not say who this is: it is down, restarting, or too slow. It is never the same as "nobody". */
export class MiadiUnavailable extends Error {
  constructor() {
    super("Miadi does not answer.")
    this.name = "MiadiUnavailable"
  }
}

export function cookieValue(header: string | undefined, name: string): string | undefined {
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=")
    if (i > 0 && part.slice(0, i).trim() === name) {
      const v = part.slice(i + 1).trim()
      return v || undefined
    }
  }
  return undefined
}

/** The Miadi token a request carries, whichever way it carries it. It is compared in memory, never printed. */
export function tokenOf(req: Credentials): string | undefined {
  const auth = req.headers.authorization
  if (auth) return /^Bearer\s+(\S+)$/i.exec(auth.trim())?.[1]
  const cookie = cookieValue(req.headers.cookie, IDENTITY_COOKIE)
  try {
    return cookie && decodeURIComponent(cookie)
  } catch {
    return undefined
  }
}

/** Constant-time comparison of a bearer token with the factory's writer token. */
export function writerIdentify(writerToken: string | undefined, fallback?: Identify): Identify {
  const expected = writerToken ? createHash("sha256").update(writerToken).digest() : undefined
  return async (req) => {
    const auth = req.headers.authorization ?? ""
    const m = /^Bearer\s+(.+)$/i.exec(auth)
    if (expected && m) {
      const got = createHash("sha256").update(m[1].trim()).digest()
      if (timingSafeEqual(got, expected)) return { name: "factory writer", write: true, via: "writer" }
    }
    return fallback ? fallback(req) : null
  }
}

/** Whether a token can be one that Miadi gave: a person's (`mwt_…`), or a shared one this host knows. */
export function miadiTokenShape(...shared: (string | undefined)[]): (token: string) => boolean {
  const known = new Set(shared.filter(Boolean))
  return (token) => /^mwt_[A-Za-z0-9_-]{16,128}$/.test(token) || known.has(token)
}

export interface MiadiIdentifyOptions {
  /** How long a caller waits for the app, in ms. */
  limitMs?: number
  /** How long the app may take to answer before the question is dropped, in ms. A late answer still counts for the next request. */
  dropMs?: number
  /** How long a person goes on reading on the app's last word while it does not answer, in ms. */
  standMs?: number
  /** Tokens that may be asked about. Any other is nobody's, and the app is not asked. */
  mayAsk?: (token: string) => boolean
}

/** Answers "nobody" are kept for a minute, and never more than this many. */
const MOST_NOBODIES = 1000

/**
 * Ask the Miadi app who the caller is, with the caller's own bearer token or its sign-in cookie (only that cookie
 * is forwarded). Its answers are kept for a minute per credential. A person whose permissions hold "*" may write;
 * any signed-in person may read. Only the app's 401 means nobody. When the app does not answer, a person it knew
 * within the last hour goes on reading, and for anybody else this throws MiadiUnavailable, which is not kept.
 */
export function miadiIdentify(identityUrl: string, ttlMs = 60_000, options: MiadiIdentifyOptions = {}): Identify & { kept(): number } {
  const { limitMs = 6_000, dropMs = 30_000, standMs = 3_600_000, mayAsk } = options
  const me = `${identityUrl.replace(/\/+$/, "")}/api/identity/me`
  const people = new Map<string, { at: number; identity: Identity }>()
  const nobodies = new Map<string, number>()
  const asking = new Map<string, { answer: Promise<Identity | null>; late: boolean }>()

  /** Both maps are in the order of their answers, so the old ones come first. */
  function forget(now: number): void {
    for (const [key, at] of nobodies) {
      if (now - at < ttlMs && nobodies.size <= MOST_NOBODIES) break
      nobodies.delete(key)
    }
    for (const [key, p] of people) {
      if (now - p.at < Math.max(standMs, ttlMs)) break
      people.delete(key)
    }
  }

  async function ask(key: string, headers: Record<string, string>, via: "bearer" | "cookie"): Promise<Identity | null> {
    // Cleared with the answer, so thousands of quick answers do not wait here for their limit.
    const drop = new AbortController()
    const timer = setTimeout(() => drop.abort(), dropMs)
    let said: { person?: { name?: string }; permissions?: string[] } | null
    try {
      const r = await fetch(me, { headers, signal: drop.signal })
      if (!r.ok) await r.body?.cancel()
      if (!r.ok && r.status !== 401) throw new MiadiUnavailable()
      said = r.ok ? ((await r.json()) as typeof said) : null
    } finally {
      clearTimeout(timer)
    }
    const now = Date.now()
    people.delete(key)
    nobodies.delete(key)
    forget(now)
    if (!said?.person) {
      nobodies.set(key, now)
      return null
    }
    const identity: Identity = { name: said.person.name ?? "signed in", write: (said.permissions ?? []).includes("*"), via }
    people.set(key, { at: now, identity })
    return identity
  }

  const identify = async (req: Credentials): Promise<Identity | null> => {
    const auth = req.headers.authorization
    const signedIn = cookieValue(req.headers.cookie, IDENTITY_COOKIE)
    if (!auth && !signedIn) return null
    if (mayAsk) {
      const token = tokenOf(req)
      if (!token || !mayAsk(token)) return null
    }
    const headers: Record<string, string> = auth ? { authorization: auth } : { cookie: `${IDENTITY_COOKIE}=${signedIn}` }
    const key = createHash("sha256").update(`${auth ?? ""}\n${headers.cookie ?? ""}`).digest("hex")
    const now = Date.now()
    const last = people.get(key)
    if (last && now - last.at < ttlMs) return last.identity
    const refused = nobodies.get(key)
    if (refused !== undefined && now - refused < ttlMs) return null

    const stands = (): Identity | null => (last && Date.now() - last.at < standMs ? { ...last.identity, write: false, before: true } : null)
    let asked = asking.get(key)
    if (asked?.late) {
      // Somebody already waited for this answer. A film's next request does not wait again, and a person Miadi has
      // not named yet asks anew.
      const before = stands()
      if (before) return before
      asked = undefined
    }
    if (!asked) {
      const question = { answer: ask(key, headers, auth ? "bearer" : "cookie"), late: false }
      const done = () => {
        if (asking.get(key) === question) asking.delete(key)
      }
      question.answer.then(done, done)
      asking.set(key, question)
      asked = question
    }
    const waited = asked
    let timer: NodeJS.Timeout | undefined
    try {
      return await Promise.race([
        waited.answer,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            waited.late = true
            reject(new MiadiUnavailable())
          }, limitMs)
        }),
      ])
    } catch {
      const before = stands()
      if (before) return before
      throw new MiadiUnavailable()
    } finally {
      clearTimeout(timer)
    }
  }
  return Object.assign(identify, { kept: () => people.size + nobodies.size })
}
