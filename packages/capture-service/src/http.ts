/**
 * The plain-HTTP toolbox — JSON bodies in, JSON answers out, and ranged file
 * serving for playback. `@miadi/node-service-kit` owns durability, identity,
 * and formatting; it deliberately carries no HTTP server, so this file is the
 * one place the service touches `node:http` primitives.
 */

import type { IncomingMessage, ServerResponse } from "node:http"
import { createReadStream, promises as fs } from "node:fs"

/** A refusal with a status the dispatcher should answer with. */
export class HttpRefusal extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = "HttpRefusal"
    this.status = status
  }
}

const MAX_BODY_BYTES = 1_000_000

/**
 * Read a JSON request body. An empty body reads as `{}` — every POST verb here
 * accepts a bare press of the button. Oversize and unparseable bodies refuse
 * with their own words rather than a stack trace.
 */
export async function readJsonBody(
  req: IncomingMessage,
  maxBytes = MAX_BODY_BYTES,
): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  let total = 0
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    total += buf.length
    if (total > maxBytes) throw new HttpRefusal(413, "request body too large")
    chunks.push(buf)
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim()
  if (raw.length === 0) return {}
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    throw new HttpRefusal(400, "request body is not JSON")
  }
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new HttpRefusal(400, "request body must be a JSON object")
  }
  return parsed as Record<string, unknown>
}

export function sendJson(res: ServerResponse, status: number, body: unknown): void {
  const payload = `${JSON.stringify(body, null, 2)}\n`
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload),
  })
  res.end(payload)
}

const MIME_BY_EXTENSION: Record<string, string> = {
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/opus",
  aac: "audio/aac",
  amr: "audio/amr",
  flac: "audio/flac",
  webm: "video/webm",
  mp4: "video/mp4",
  mov: "video/quicktime",
  mkv: "video/x-matroska",
  mid: "audio/midi",
  midi: "audio/midi",
}

export function mimeOf(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? ""
  return MIME_BY_EXTENSION[ext] ?? "application/octet-stream"
}

const RANGE_RE = /^bytes=(\d*)-(\d*)$/

/**
 * Serve a file honoring a single `Range: bytes=…` request — the playback
 * contract a seeking audio element expects: 206 with `Content-Range` for a
 * satisfiable range, 416 for an unsatisfiable one, 200 whole otherwise.
 */
export async function serveFileRanged(
  req: IncomingMessage,
  res: ServerResponse,
  filepath: string,
  contentType: string,
): Promise<void> {
  const stat = await fs.stat(filepath)
  const size = stat.size
  const rangeHeader = req.headers.range

  let start = 0
  let end = size - 1
  let partial = false

  if (typeof rangeHeader === "string") {
    const match = RANGE_RE.exec(rangeHeader.trim())
    if (match) {
      const [, rawStart, rawEnd] = match
      if (rawStart === "" && rawEnd === "") {
        // "bytes=-" names nothing; serve whole.
      } else if (rawStart === "") {
        // Suffix range: the final N bytes.
        const suffix = Number(rawEnd)
        if (suffix === 0 || size === 0) {
          res.writeHead(416, { "content-range": `bytes */${size}` })
          res.end()
          return
        }
        start = Math.max(0, size - suffix)
        partial = true
      } else {
        start = Number(rawStart)
        end = rawEnd === "" ? size - 1 : Math.min(Number(rawEnd), size - 1)
        if (start >= size || start > end) {
          res.writeHead(416, { "content-range": `bytes */${size}` })
          res.end()
          return
        }
        partial = true
      }
    }
  }

  const headers: Record<string, string | number> = {
    "content-type": contentType,
    "accept-ranges": "bytes",
    "content-length": end - start + 1,
  }
  if (partial) {
    headers["content-range"] = `bytes ${start}-${end}/${size}`
    res.writeHead(206, headers)
  } else {
    res.writeHead(200, headers)
  }

  if (req.method === "HEAD") {
    res.end()
    return
  }

  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(filepath, { start, end })
    stream.on("error", (err) => {
      res.destroy()
      reject(err)
    })
    res.on("close", resolve)
    stream.pipe(res)
  })
}
