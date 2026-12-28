/**
 * The media door: media.sanctuaireagentique.com. It checks a share or a sign-in, then redirects to a provider
 * read URL that lives for minutes (R2), or streams the bytes when the provider has none. It never makes a bucket
 * public. It also takes uploads from a writer, so a host without provider credentials can store media.
 *
 * A browser signed in to Miadi reaches the door under the app's own host, at a path prefix the tunnel routes to the
 * door (miadi.sanctuaireagentique.com/media/...). The app's sign-in cookie is host-only and never widened: the
 * door reads it there, where the browser already sends it, and media.sanctuaireagentique.com sends a browser there.
 * The media host's own sign-in keeps that credential in memory and asks Miadi again with it, so it ends with Miadi's.
 */

import { createWriteStream, mkdirSync, rmSync } from "node:fs"
import { createHash, randomBytes } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import { pipeline } from "node:stream/promises"
import { MediaError, isMediaError, fileSource, type ByteRange, type MediaService, type Stage, STAGES } from "@miadi/media-provider"
import { refusePrivateMedia } from "@miadi/inquiry-weave/private-media"
import { IDENTITY_COOKIE, MiadiUnavailable, cookieValue, tokenOf, type Credentials, type Identify, type Identity } from "./identity.js"
import { EMBED_CSP, PAGE_CSP, PIECE_NAME, READINGS, VERSION, bookHrefOf, embedPage, episodeDirOf, piecePage, readingPage, resolveNamedPiece, saidPage, signInPage, whyNothingOpens, type NamedPiece, type Reading } from "./pages.js"
import { asShared, digestOf, type MediaState, type Purpose, type StoredRecord } from "./state.js"

/** The media host's own sign-in, host-only, made from a hand-off. */
export const SESSION_COOKIE = "miadi_media_session"
/** Binds a hand-off to the browser that started it: one cookie for each, its state in the cookie's name. */
export const STATE_COOKIE = "miadi_media_state"
/** The door paths a hand-off may return to: never a URL. */
const TARGET = /^\/(?:o\/[0-9a-f]{64}|m\/[A-Za-z0-9_-]{16,64}|\d{1,4}\/[a-z0-9][a-z0-9-]{0,79}(?:\/v\d{1,3})?)$/
const STATE = /^[A-Za-z0-9_-]{16,64}$/

export interface DoorOptions {
  service: MediaService
  state: MediaState
  identify: Identify
  /** Lifetime of a provider read URL, in seconds. */
  readSeconds?: number
  /** Public base of the door, for the links it returns. */
  publicUrl: string
  /** Largest upload taken through the door, in bytes. */
  maxUploadBytes?: number
  /** Path prefixes the door also answers under, as the tunnel routes them from the app's host ("/media"). */
  prefixes?: string[]
  /**
   * Where a browser with no credential is sent to open an address signed in: the door under the app's host
   * ("https://miadi.sanctuaireagentique.com/media"). Absent: it is answered 401.
   */
  signedInUrl?: string
  /** The app's page where a person signs in, named on the page a browser without the cookie sees. */
  signInPage?: string
  /** The app's public base, for the links to an episode's page and its sign-in ("https://miadi.sanctuaireagentique.com"). */
  appUrl?: string
  /** The chronicle, where /<episode number>/<name> finds the piece an episode names under media:. */
  chronicleRoot?: string
  /** Where the app keeps the books of films, by the film's SHA-256. A film that has one links to its page. */
  filmBooksDir?: string
  /** More folders of this host whose files are private, beside those of the chronicle (MIADI_PRIVATE_MEDIA_DIRS). */
  privateFolders?: readonly string[]
  /** How long the storage has to give a first byte before the door says it does not answer, in ms. */
  storageLimitMs?: number
  /** How long the media host's own sign-in lasts. */
  sessionHours?: number
}

const SHARE_ID = /^[A-Za-z0-9_-]{16,64}$/

function send(res: ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8", headers: Record<string, string | string[]> = {}): void {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers })
  res.end(body)
}

function json(res: ServerResponse, status: number, value: unknown): void {
  send(res, status, JSON.stringify(value, null, 2) + "\n", "application/json; charset=utf-8")
}

function sendPage(res: ServerResponse, status: number, body: string, headers: Record<string, string | string[]> = {}): void {
  send(res, status, body, "text/html; charset=utf-8", { "Content-Security-Policy": PAGE_CSP, "Referrer-Policy": "no-referrer", ...headers })
}

function parseRange(header: string | undefined, size: number): ByteRange | null | "invalid" {
  if (!header) return null
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!m || (!m[1] && !m[2])) return "invalid"
  let start: number
  let end: number
  if (!m[1]) {
    const suffix = Number(m[2])
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number(m[1])
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1
  }
  if (start > end || start >= size) return "invalid"
  return { start, end }
}

function fileName(record: StoredRecord): string | undefined {
  return record.name ?? (record.title ? record.title : undefined)
}

function wantsHtml(req: IncomingMessage): boolean {
  return /text\/html/.test(String(req.headers.accept ?? ""))
}

/** A browser opening an address, as opposed to a player, an agent or the page's own script. */
function isBrowser(req: IncomingMessage): boolean {
  return wantsHtml(req) && req.method !== "HEAD"
}

/** Waits for a promise, and no longer than a limit. */
async function within<T>(ms: number, work: Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout | undefined
  try {
    return await Promise.race([work, new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("too late")), ms)))])
  } finally {
    clearTimeout(timer)
  }
}

export function createDoor(options: DoorOptions): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const { service, state, identify, publicUrl } = options
  const prefixes = (options.prefixes ?? []).map((p) => "/" + p.replace(/^\/+|\/+$/g, "")).filter((p) => p !== "/")
  const appUrl = (options.appUrl ?? "https://miadi.sanctuaireagentique.com").replace(/\/+$/, "")
  const secure = publicUrl.startsWith("https:")
  const sessionMs = (options.sessionHours ?? 8) * 3_600_000
  const readSeconds = options.readSeconds ?? 300
  const maxUpload = options.maxUploadBytes ?? 5 * 1024 ** 3
  const storageLimitMs = options.storageLimitMs ?? 4_000
  // Both hold the Miadi credential they were made from. They live in this memory alone: never written, never logged.
  const codes = new Map<string, { held: Credentials; to: string; state: string; exp: number }>()
  const sessions = new Map<string, { held: Credentials; exp: number }>()
  /** Hand-offs that wait for Miadi's answer. A sign-out meanwhile ends them too. */
  const waiting = new Set<{ held: Credentials; ended: boolean }>()

  function sweep(): void {
    const now = Date.now()
    for (const [k, v] of codes) if (v.exp < now) codes.delete(k)
    for (const [k, v] of sessions) if (v.exp < now) sessions.delete(k)
  }

  // Behind https the names begin with __Host-, which a browser takes only from this host, over https, for the whole host.
  const named = (name: string) => (secure ? `__Host-${name}` : name)
  function cookie(name: string, value: string, maxAge: number): string {
    return `${named(name)}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`
  }

  function redirect(res: ServerResponse, location: string, headers: Record<string, string | string[]> = {}): void {
    res.writeHead(302, { Location: location, "Cache-Control": "no-store", ...headers })
    res.end()
  }

  /**
   * On the media host its own sign-in first, as Miadi answers for it now: a revoked token or a deactivated person is
   * out once that answer is a minute old. Then a bearer token, the writer, or (under the app's host) the app's cookie.
   */
  async function whoIs(req: IncomingMessage, base: string): Promise<Identity | null> {
    const sid = base ? undefined : cookieValue(req.headers.cookie, named(SESSION_COOKIE))
    const session = sid ? sessions.get(sid) : undefined
    if (sid && session) {
      const who = session.exp > Date.now() ? await identify(session.held) : null
      if (who) return { ...who, write: false, via: "cookie" }
      sessions.delete(sid)
    }
    return identify(req)
  }

  /** Whether the bytes come, read as a reader reads them: one byte, and not for long. */
  async function readingOf(record: StoredRecord): Promise<Reading> {
    try {
      const signed = await within(storageLimitMs, service.signedRead(record.custodies, { seconds: 60, disposition: "inline" }))
      if (signed) {
        const r = await fetch(signed.url, { headers: { range: "bytes=0-0" }, signal: AbortSignal.timeout(storageLimitMs) })
        await r.body?.cancel()
        // 416: an empty object has no first byte, and it is there.
        return r.ok || r.status === 416 ? READINGS.ready : r.status === 404 ? READINGS.missing : READINGS.storage
      }
      if (record.bytes === 0) return READINGS.ready
      const opened = await within(storageLimitMs, service.open(record.custodies, { start: 0, end: 0 }))
      await within(storageLimitMs, (async () => { for await (const _ of opened.body) break })())
      return READINGS.ready
    } catch (error) {
      return isMediaError(error, "not_found") ? READINGS.missing : READINGS.storage
    }
  }

  const STATUS: Record<Reading["state"], number> = { ready: 200, signed_out: 401, closed: 404, missing: 404, storage: 503, miadi: 503, error: 500 }
  const later = (reading: Reading): Record<string, string> => (STATUS[reading.state] === 503 ? { "Retry-After": "60" } : {})

  async function serve(req: IncomingMessage, res: ServerResponse, record: StoredRecord, purpose: Purpose, pageHref: string): Promise<void> {
    // A browser that opens or downloads the bytes reads a page when they do not come, never the storage's own words.
    if (isBrowser(req)) {
      const reading = await readingOf(record)
      if (reading.state !== "ready") {
        sendPage(res, STATUS[reading.state], readingPage(reading, pageHref), later(reading))
        return
      }
    }
    const disposition = purpose === "download" ? "attachment" : "inline"
    const signed = await service.signedRead(record.custodies, { seconds: readSeconds, disposition, filename: fileName(record) })
    if (signed) {
      res.writeHead(302, { Location: signed.url, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" })
      res.end()
      return
    }
    const range = parseRange(req.headers.range, record.bytes)
    if (range === "invalid") {
      send(res, 416, "Range not satisfiable\n", "text/plain; charset=utf-8", { "Content-Range": `bytes */${record.bytes}` })
      return
    }
    const opened = await service.open(record.custodies, range ?? undefined)
    const name = fileName(record)
    const headers: Record<string, string> = {
      "Content-Type": record.mimeType,
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      // These bytes answer under the app's host too: a stored page or drawing runs nothing there.
      "Content-Security-Policy": "sandbox",
      "Content-Disposition": name ? `${disposition}; filename*=UTF-8''${encodeURIComponent(name)}` : disposition,
    }
    if (range) {
      headers["Content-Range"] = `bytes ${range.start}-${range.end}/${record.bytes}`
      headers["Content-Length"] = String((range.end as number) - range.start + 1)
      res.writeHead(206, headers)
    } else {
      headers["Content-Length"] = String(record.bytes)
      res.writeHead(200, headers)
    }
    if (req.method === "HEAD") {
      res.end()
      return
    }
    for await (const chunk of opened.body) res.write(chunk)
    res.end()
  }

  async function upload(req: IncomingMessage, res: ServerResponse, who: { name: string }): Promise<void> {
    const declared = Number(req.headers["content-length"] ?? NaN)
    if (Number.isFinite(declared) && declared > maxUpload) {
      json(res, 413, { error: "too_large", max_bytes: maxUpload })
      return
    }
    const stageHeader = String(req.headers["x-miadi-stage"] ?? "working")
    if (!(STAGES as readonly string[]).includes(stageHeader)) {
      json(res, 400, { error: "invalid_stage", stages: STAGES })
      return
    }
    const header = (n: string) => {
      const v = req.headers[n]
      return typeof v === "string" && v.trim() ? decodeURIComponent(v.trim()) : undefined
    }
    const tmpDir = path.join(state.dir, "incoming")
    mkdirSync(tmpDir, { recursive: true, mode: 0o750 })
    const tmp = path.join(tmpDir, randomBytes(12).toString("hex"))
    try {
      let seen = 0
      const hash = createHash("sha256")
      await pipeline(
        req,
        async function* (source) {
          for await (const chunk of source) {
            seen += (chunk as Buffer).length
            if (seen > maxUpload) throw new MediaError("size_mismatch", "The upload is larger than the door takes.")
            hash.update(chunk as Buffer)
            yield chunk
          }
        },
        createWriteStream(tmp, { mode: 0o600 }),
      )
      const name = header("x-miadi-name")
      const nature = header("x-miadi-nature")
      const refused = await refusePrivateMedia(
        { nature, names: [name, header("x-miadi-title")], sha256: hash.digest("hex"), bytes: seen },
        { chronicleRoot: options.chronicleRoot, folders: options.privateFolders },
      )
      if (refused) {
        if (refused.code === "not_compared") console.error(`miadi-media-door: a file was refused, because ${refused.at} cannot be read.`)
        json(res, refused.code === "private" ? 403 : 503, { error: refused.code === "private" ? "private_media" : "not_compared", message: refused.reason })
        return
      }
      const mimeType = String(req.headers["content-type"] ?? "application/octet-stream").split(";")[0].trim()
      const record = await service.put({
        source: { ...fileSource(tmp, mimeType), name },
        stage: stageHeader as Stage,
        mimeType,
        episode: header("x-miadi-episode"),
        ...(nature === "rendering" ? { nature: "rendering" as const } : {}),
        production: header("x-miadi-production"),
        title: header("x-miadi-title"),
        name,
      })
      const stored: StoredRecord = {
        ...record,
        at: new Date().toISOString(),
        by: who.name,
        ...(header("x-miadi-episode") ? { episode: header("x-miadi-episode") } : {}),
        ...(header("x-miadi-production") ? { production: header("x-miadi-production") } : {}),
        ...(header("x-miadi-title") ? { title: header("x-miadi-title") } : {}),
        ...(name ? { name } : {}),
      }
      state.addRecord(stored)
      json(res, 201, { ...stored, url: `${publicUrl}/o/${record.digest}` })
    } finally {
      rmSync(tmp, { force: true })
    }
  }

  return async (req, res) => {
    const method = req.method ?? "GET"
    let checking = false
    let again: string | undefined
    /** What a person, the page's script or an agent reads when a piece does not open. */
    const answer = (reading: Reading, words = reading.say): void => {
      const status = STATUS[reading.state]
      if (checking) send(res, status, JSON.stringify(reading), "application/json; charset=utf-8", later(reading))
      else if (isBrowser(req) && method === "GET") sendPage(res, status, readingPage(reading, again), later(reading))
      else send(res, status, `${words}\n`, "text/plain; charset=utf-8", { ...later(reading), ...(status === 401 ? { "WWW-Authenticate": 'Bearer realm="miadi-media"' } : {}) })
    }
    try {
      const url = new URL(req.url ?? "/", "http://door")
      const base = prefixes.find((p) => url.pathname === p || url.pathname.startsWith(p + "/")) ?? ""
      const parts = url.pathname.slice(base.length).split("/").filter(Boolean)
      const reads = method === "GET" || method === "HEAD"
      const raw = url.searchParams.get("raw") === "1"
      checking = reads && url.searchParams.get("check") === "1"

      if (parts.length === 0 && reads) {
        send(res, 200, "Miadi media door. A shared link opens at /m/<share>. Media objects are private.\n")
        return
      }
      if (parts[0] === "health" && parts.length === 1) {
        json(res, 200, { ok: true })
        return
      }

      // The sign-in hand-off. Under the app's host the door reads the app's cookie and gives a code that is used once,
      // lives a minute and is bound to one door path; the media host changes it for its own host-only cookie.
      if (parts[0] === "auth" && parts[1] === "handoff" && parts.length === 2 && method === "GET" && base) {
        const to = url.searchParams.get("to") ?? ""
        const st = url.searchParams.get("state") ?? ""
        if (!TARGET.test(to) || !STATE.test(st)) {
          sendPage(res, 400, saidPage({ title: "This sign-in link is not valid.", say: "Open the address you were given again." }))
          return
        }
        const back = (what: string) => redirect(res, `${publicUrl}/auth/callback?${what}&to=${encodeURIComponent(to)}&state=${st}`)
        const signedIn = cookieValue(req.headers.cookie, IDENTITY_COOKIE)
        const held: Credentials = { headers: req.headers.authorization ? { authorization: req.headers.authorization } : { cookie: `${IDENTITY_COOKIE}=${signedIn}` } }
        const asked = { held, ended: false }
        let who: Identity | null
        waiting.add(asked)
        try {
          who = await identify(req)
        } catch (error) {
          if (!(error instanceof MiadiUnavailable)) throw error
          back("error=unavailable")
          return
        } finally {
          waiting.delete(asked)
        }
        if (!who || asked.ended) {
          back("error=signin")
          return
        }
        sweep()
        const code = randomBytes(24).toString("base64url")
        codes.set(code, { held, to, state: st, exp: Date.now() + 60_000 })
        back(`code=${code}`)
        return
      }
      if (parts[0] === "auth" && parts[1] === "callback" && parts.length === 2 && method === "GET" && !base) {
        const to = url.searchParams.get("to") ?? ""
        const st = url.searchParams.get("state") ?? ""
        const code = url.searchParams.get("code") ?? ""
        // Whatever comes of it, a code is tried once.
        const given = codes.get(code)
        codes.delete(code)
        const mine = `${STATE_COOKIE}_${st}`
        const clearState: Record<string, string> = STATE.test(st) ? { "Set-Cookie": cookie(mine, "", 0) } : {}
        const refuse = (title: string) => sendPage(res, 400, saidPage({ title, say: "Open the piece again to sign in.", ...(TARGET.test(to) ? { again: { href: to, label: "Open it again" } } : {}) }), clearState)
        if (!TARGET.test(to) || !STATE.test(st) || cookieValue(req.headers.cookie, named(mine)) !== "1") {
          refuse("This sign-in did not start in this browser.")
          return
        }
        const failed = url.searchParams.get("error")
        if (failed === "signin") {
          sendPage(res, 401, signInPage(appUrl, to), clearState)
          return
        }
        if (failed === "unavailable") {
          sendPage(res, 503, readingPage(READINGS.miadi, to), { ...clearState, ...later(READINGS.miadi) })
          return
        }
        if (!given || given.exp < Date.now() || given.to !== to || given.state !== st) {
          refuse("This sign-in link was used or has expired.")
          return
        }
        const sid = randomBytes(24).toString("base64url")
        sessions.set(sid, { held: given.held, exp: Date.now() + sessionMs })
        redirect(res, to, { "Set-Cookie": [cookie(SESSION_COOKIE, sid, Math.floor(sessionMs / 1000)), cookie(mine, "", 0)] })
        return
      }
      // Miadi's own sign-out calls this with the credential it signs out. A browser of the media host ends its own sign-in.
      if (parts[0] === "auth" && parts[1] === "signout" && parts.length === 2 && method === "POST") {
        const token = tokenOf(req)
        if (token) {
          for (const kept of [codes, sessions]) for (const [k, v] of kept) if (tokenOf(v.held) === token) kept.delete(k)
          for (const asked of waiting) if (tokenOf(asked.held) === token) asked.ended = true
        }
        const sid = base ? undefined : cookieValue(req.headers.cookie, named(SESSION_COOKIE))
        if (sid) sessions.delete(sid)
        res.writeHead(204, { "Cache-Control": "no-store", ...(sid ? { "Set-Cookie": cookie(SESSION_COOKIE, "", 0) } : {}) })
        res.end()
        return
      }

      if (parts[0] === "m" && (parts.length === 2 || (parts.length === 3 && parts[2] === "embed")) && reads) {
        const share = SHARE_ID.test(parts[1]) ? state.findShare(parts[1]) : undefined
        const found = share && state.findRecord(share.digest)
        if (!share || !found) {
          answer(READINGS.closed, "This link does not open, or no longer does.")
          return
        }
        const record = asShared(found, share)
        again = `/m/${share.id}`
        if (checking) {
          answer(await readingOf(record))
          return
        }
        const shown = { title: record.title ?? record.name ?? "Miadi media", mime: record.mimeType, freshSeconds: readSeconds }
        if (parts.length === 3) {
          sendPage(res, 200, embedPage({ ...shown, src: `${base}/m/${share.id}?raw=1` }), { "Content-Security-Policy": EMBED_CSP })
          return
        }
        if (isBrowser(req) && !raw) {
          if (base) {
            redirect(res, `${publicUrl}/m/${share.id}`)
            return
          }
          sendPage(res, 200, piecePage({ ...shown, src: `/m/${share.id}?raw=1`, downloadHref: share.purpose === "download" ? `/m/${share.id}?raw=1` : undefined }))
          return
        }
        await serve(req, res, record, share.purpose, `${base ? publicUrl : ""}/m/${share.id}`)
        return
      }

      const short = (parts.length === 2 || (parts.length === 3 && VERSION.test(parts[2]))) && /^\d{1,4}$/.test(parts[0]) && PIECE_NAME.test(parts[1])
      if (((parts[0] === "o" && parts.length === 2) || short) && reads) {
        const target = short ? `/${parts.join("/")}` : `/o/${parts[1]}`
        const browser = isBrowser(req) && !checking
        const nav = browser && !raw
        if (TARGET.test(target)) again = `${base ? publicUrl : ""}${target}`
        if (nav && base) {
          // A page opened under the app's host is shown at its media address.
          redirect(res, `${publicUrl}${TARGET.test(target) ? target : "/"}`)
          return
        }
        const who = await whoIs(req, base)
        if (!who) {
          if (browser && !base && options.signedInUrl && TARGET.test(target)) {
            const st = randomBytes(16).toString("base64url")
            redirect(res, `${options.signedInUrl.replace(/\/+$/, "")}/auth/handoff?to=${encodeURIComponent(target)}&state=${st}`, { "Set-Cookie": cookie(`${STATE_COOKIE}_${st}`, "1", 300) })
            return
          }
          if (browser) sendPage(res, 401, signInPage(appUrl, again ?? "/"))
          else answer(READINGS.signed_out, "Sign in to read a media object by its address.")
          return
        }
        let digest: string
        let piece: NamedPiece | null = null
        if (short) {
          const [number, name, version] = [Number(parts[0]), parts[1], parts[2]]
          piece = options.chronicleRoot ? resolveNamedPiece(options.chronicleRoot, number, name, version) : null
          if (!piece) {
            const dir = browser && options.chronicleRoot ? episodeDirOf(options.chronicleRoot, number) : null
            if (browser) sendPage(res, 404, saidPage({ title: "This piece is not stored.", say: whyNothingOpens(options.chronicleRoot, number, name, version), episodeHref: dir ? `${appUrl}/chronicle/${encodeURIComponent(dir)}#film` : undefined }))
            else answer(READINGS.missing, "No episode names a piece here.")
            return
          }
          digest = piece.digest
        } else {
          try {
            digest = digestOf(decodeURIComponent(parts[1]))
          } catch {
            send(res, 400, "Not a media address.\n")
            return
          }
        }
        const record = state.findRecord(digest)
        if (!record) {
          answer(READINGS.missing, "No media record holds this address.")
          return
        }
        if (checking) {
          answer(await readingOf(record))
          return
        }
        if (nav) {
          const episode = piece?.episode ?? record.episode
          const episodeHref = episode ? `${appUrl}/chronicle/${encodeURIComponent(episode)}${record.mimeType.startsWith("video/") ? "#film" : ""}` : undefined
          // The bytes by their digest: the short address may name another version while somebody watches this one.
          const bytes = `/o/${record.digest}?raw=1`
          const bookHref = piece ? bookHrefOf(options.filmBooksDir, appUrl, Number(parts[0]), piece) : undefined
          sendPage(res, 200, piecePage({ title: piece?.title ?? record.title ?? record.name ?? record.address, mime: record.mimeType, src: bytes, bookHref, episodeHref, downloadHref: `${bytes}&download=1`, freshSeconds: readSeconds }))
          return
        }
        await serve(req, res, record, url.searchParams.get("download") === "1" ? "download" : "stream", again ?? target)
        return
      }

      if (parts[0] === "o" && parts.length === 1 && (method === "PUT" || method === "POST")) {
        const who = await identify(req)
        // What Miadi said before it stopped answering is not enough to store something.
        if (who?.before) throw new MiadiUnavailable()
        if (!who) {
          send(res, 401, "Sign in to store media.\n", "text/plain; charset=utf-8", { "WWW-Authenticate": 'Bearer realm="miadi-media"' })
          return
        }
        if (!who.write) {
          json(res, 403, { error: "not_a_writer" })
          return
        }
        if (who.via === "cookie" && method !== "PUT") {
          json(res, 403, { error: "put_only", message: "A browser signed in by its cookie stores with PUT." })
          return
        }
        await upload(req, res, who)
        return
      }

      send(res, 404, "Not found.\n")
    } catch (error) {
      if (res.headersSent) {
        res.destroy(error as Error)
        return
      }
      if (error instanceof MiadiUnavailable) {
        answer(READINGS.miadi)
        return
      }
      // A writer who stores reads the reason. Whoever reads a piece reads what to do, and the reason stays in this log.
      const code = isMediaError(error) ? error.code : "door_error"
      if (isMediaError(error) && !(method === "GET" || method === "HEAD")) {
        json(res, code === "not_found" ? 404 : code === "size_mismatch" ? 413 : 400, { error: code, message: error.message })
        return
      }
      console.error(`miadi-media-door: ${method} failed:`, error)
      answer(isMediaError(error) ? (code === "not_found" ? READINGS.missing : READINGS.storage) : READINGS.error)
    }
  }
}
