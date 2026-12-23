/**
 * The media door: media.sanctuaireagentique.com. It checks a share or a sign-in, then redirects to a provider
 * read URL that lives for minutes (R2), or streams the bytes when the provider has none. It never makes a bucket
 * public. It also takes uploads from a writer, so a host without provider credentials can store media.
 *
 * A browser signed in to Miadi reaches the door under the app's own host, at a path prefix the tunnel routes to the
 * door (miadi.sanctuaireagentique.com/media/...). The app's sign-in cookie is host-only and never widened: the
 * door reads it there, where the browser already sends it, and media.sanctuaireagentique.com sends a browser there.
 */

import { createWriteStream, mkdirSync, rmSync } from "node:fs"
import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import path from "node:path"
import { pipeline } from "node:stream/promises"
import { MediaError, isMediaError, fileSource, type ByteRange, type MediaService, type Stage, STAGES } from "@miadi/media-provider"
import { digestOf, privateMediaReason, type MediaState, type Purpose, type StoredRecord } from "./state.js"

export interface Identity {
  name: string
  write: boolean
  /** How the caller proved it: the writer token, a Miadi bearer token, or the app's sign-in cookie. */
  via?: "writer" | "bearer" | "cookie"
}

/** The Miadi app's sign-in cookie (lib/identity.ts IDENTITY_COOKIE). */
export const IDENTITY_COOKIE = "miadi_identity"

export type Identify = (req: IncomingMessage) => Promise<Identity | null>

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
}

const SHARE_ID = /^[A-Za-z0-9_-]{16,64}$/

function send(res: ServerResponse, status: number, body: string, type = "text/plain; charset=utf-8", headers: Record<string, string> = {}): void {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers })
  res.end(body)
}

function json(res: ServerResponse, status: number, value: unknown): void {
  send(res, status, JSON.stringify(value, null, 2) + "\n", "application/json; charset=utf-8")
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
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

/**
 * Ask the Miadi app who the caller is, with the caller's own bearer token or its sign-in cookie (only that cookie
 * is forwarded). Answers are kept for a minute per credential. A person whose permissions hold "*" may write; any
 * signed-in person may read.
 */
export function miadiIdentify(identityUrl: string, ttlMs = 60_000): Identify {
  const cache = new Map<string, { at: number; identity: Identity | null }>()
  return async (req) => {
    const auth = req.headers.authorization
    const signedIn = cookieValue(req.headers.cookie, IDENTITY_COOKIE)
    const cookie = !auth && signedIn ? `${IDENTITY_COOKIE}=${signedIn}` : undefined
    if (!auth && !cookie) return null
    const key = createHash("sha256").update(`${auth ?? ""}\n${cookie ?? ""}`).digest("hex")
    const hit = cache.get(key)
    if (hit && Date.now() - hit.at < ttlMs) return hit.identity
    let identity: Identity | null = null
    try {
      const r = await fetch(`${identityUrl.replace(/\/+$/, "")}/api/identity/me`, {
        headers: { ...(auth ? { authorization: auth } : {}), ...(cookie ? { cookie } : {}) },
      })
      if (r.ok) {
        const me = (await r.json()) as { person?: { name?: string }; permissions?: string[] }
        if (me.person) identity = { name: me.person.name ?? "signed in", write: (me.permissions ?? []).includes("*"), via: auth ? "bearer" : "cookie" }
      }
    } catch {
      identity = null
    }
    cache.set(key, { at: Date.now(), identity })
    return identity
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

function wantsHtml(req: IncomingMessage): boolean {
  return /text\/html/.test(String(req.headers.accept ?? ""))
}

export function createDoor(options: DoorOptions): (req: IncomingMessage, res: ServerResponse) => Promise<void> {
  const { service, state, identify, publicUrl } = options
  const prefixes = (options.prefixes ?? []).map((p) => "/" + p.replace(/^\/+|\/+$/g, "")).filter((p) => p !== "/")
  const readSeconds = options.readSeconds ?? 300
  const maxUpload = options.maxUploadBytes ?? 5 * 1024 ** 3

  async function serve(req: IncomingMessage, res: ServerResponse, record: StoredRecord, purpose: Purpose): Promise<void> {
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

  function embedPage(shareId: string, record: StoredRecord, base: string): string {
    const src = `${base}/m/${shareId}`
    const title = escapeHtml(record.title ?? record.name ?? "Miadi media")
    const kind = record.mimeType.split("/")[0]
    const media =
      kind === "video" ? `<video src="${src}" controls playsinline preload="metadata"></video>`
      : kind === "audio" ? `<audio src="${src}" controls preload="metadata"></audio>`
      : kind === "image" ? `<img src="${src}" alt="${title}">`
      : `<a href="${src}">${title}</a>`
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><style>html,body{margin:0;height:100%;background:#000;color:#eee;font-family:system-ui,sans-serif}body{display:flex;align-items:center;justify-content:center}video,img{max-width:100%;max-height:100vh}audio{width:min(640px,94vw)}a{color:#9cf}</style></head><body>${media}</body></html>`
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
      await pipeline(
        req,
        async function* (source) {
          for await (const chunk of source) {
            seen += (chunk as Buffer).length
            if (seen > maxUpload) throw new MediaError("size_mismatch", "The upload is larger than the door takes.")
            yield chunk
          }
        },
        createWriteStream(tmp, { mode: 0o600 }),
      )
      const name = header("x-miadi-name")
      const nature = header("x-miadi-nature")
      const refused = privateMediaReason({ nature })
      if (refused) {
        json(res, 403, { error: "private_media", message: refused })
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
    try {
      const url = new URL(req.url ?? "/", "http://door")
      const base = prefixes.find((p) => url.pathname === p || url.pathname.startsWith(p + "/")) ?? ""
      const parts = url.pathname.slice(base.length).split("/").filter(Boolean)
      const method = req.method ?? "GET"

      if (parts.length === 0 && (method === "GET" || method === "HEAD")) {
        send(res, 200, "Miadi media door. A shared link opens at /m/<share>. Media objects are private.\n")
        return
      }
      if (parts[0] === "health" && parts.length === 1) {
        json(res, 200, { ok: true })
        return
      }

      if (parts[0] === "m" && (parts.length === 2 || (parts.length === 3 && parts[2] === "embed")) && (method === "GET" || method === "HEAD")) {
        const share = SHARE_ID.test(parts[1]) ? state.findShare(parts[1]) : undefined
        const record = share && state.findRecord(share.digest)
        if (!share || !record) {
          send(res, 404, "This link does not open, or no longer does.\n")
          return
        }
        if (parts.length === 3) {
          send(res, 200, embedPage(share.id, record, base), "text/html; charset=utf-8", { "Content-Security-Policy": "default-src 'self'; media-src * blob:; img-src * data:; style-src 'unsafe-inline'; frame-ancestors *", "Referrer-Policy": "no-referrer" })
          return
        }
        await serve(req, res, record, share.purpose)
        return
      }

      if (parts[0] === "o" && parts.length === 2 && (method === "GET" || method === "HEAD")) {
        const who = await identify(req)
        if (!who) {
          if (wantsHtml(req) && !base && options.signedInUrl) {
            res.writeHead(302, { Location: `${options.signedInUrl.replace(/\/+$/, "")}/o/${parts[1]}${url.search}`, "Cache-Control": "no-store" })
            res.end()
            return
          }
          if (wantsHtml(req) && base) {
            const page = options.signInPage ?? "/me"
            send(res, 401, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign in to Miadi</title></head><body style="font-family:system-ui,sans-serif;max-width:40rem;margin:3rem auto;padding:0 1rem"><p>This media object opens for a person signed in to Miadi.</p><p><a href="${escapeHtml(page)}">Sign in</a>, then open this link again.</p></body></html>`, "text/html; charset=utf-8")
            return
          }
          send(res, 401, "Sign in to read a media object by its address.\n", "text/plain; charset=utf-8", { "WWW-Authenticate": 'Bearer realm="miadi-media"' })
          return
        }
        let digest: string
        try {
          digest = digestOf(decodeURIComponent(parts[1]))
        } catch {
          send(res, 400, "Not a media address.\n")
          return
        }
        const record = state.findRecord(digest)
        if (!record) {
          send(res, 404, "No media record holds this address.\n")
          return
        }
        await serve(req, res, record, url.searchParams.get("download") === "1" ? "download" : "stream")
        return
      }

      if (parts[0] === "o" && parts.length === 1 && (method === "PUT" || method === "POST")) {
        const who = await identify(req)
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
      const code = isMediaError(error) ? error.code : "door_error"
      const status = code === "not_found" ? 404 : code === "size_mismatch" ? 413 : isMediaError(error) ? 400 : 500
      json(res, status, { error: code, message: error instanceof Error ? error.message : String(error) })
    }
  }
}
