import fs from "node:fs"
import path from "node:path"
import { Readable } from "node:stream"
import { companionRepliesDir, readCompanionReplies } from "@miadi/companion-ui/node"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { requireApiAccess } from "@/lib/api-access"

/**
 * GET /api/chronicle/companion/replies/<id>/steps/<n>/audio?episode=<folder>
 *
 * One step of a reply that walks the diagram (jgwill/smcraft Spec 84): the voice the
 * companion's phone page rendered for that step alone (`<replies>/audio/<id>/step-<n>.mp3`),
 * so the room's board plays a step's words while that step is lit. Served by byte range,
 * which iOS Safari needs. The reply must be one the companion keeps for that episode, and
 * the episode one the caller may read; a reply's voice is read as the room reads it.
 */

export const dynamic = "force-dynamic"

const REPLY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function parseRange(value: string | null, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value ?? "")
  if (!match || (!match[1] && !match[2])) return null
  let start: number
  let end: number
  if (!match[1]) {
    const suffix = Number.parseInt(match[2]!, 10)
    if (!Number.isInteger(suffix) || suffix <= 0) return null
    start = Math.max(0, size - suffix)
    end = size - 1
  } else {
    start = Number.parseInt(match[1], 10)
    end = match[2] ? Number.parseInt(match[2], 10) : size - 1
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= size || end < start) return null
  return { start, end: Math.min(end, size - 1) }
}

const missing = (message: string, status = 404) =>
  Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } })

export async function GET(request: Request, ctx: { params: Promise<{ id: string; n: string }> }) {
  const { id, n } = await ctx.params
  const episode = new URL(request.url).searchParams.get("episode") ?? ""
  const index = Number.parseInt(n, 10)
  if (!REPLY_ID.test(id) || !Number.isInteger(index) || index < 0 || index > 23 || String(index) !== n) return missing("no such step")
  if (await episodeHiddenFromRequest(request, episode)) {
    const denied = await requireApiAccess(request)
    if (denied) return denied
  }
  const dir = companionRepliesDir()
  if (!readCompanionReplies(dir, episode).some((reply) => reply.id === id)) return missing("no such reply in this episode")

  const file = path.join(dir, "audio", id, `step-${index}.mp3`)
  let size: number
  try {
    const stat = fs.lstatSync(file)
    if (!stat.isFile()) return missing("this step has no voice yet")
    size = stat.size
  } catch {
    return missing("this step has no voice yet")
  }
  const headers = { "content-type": "audio/mpeg", "accept-ranges": "bytes", "cache-control": "private, max-age=3600" }
  const asked = request.headers.get("range")
  if (!asked) {
    return new Response(Readable.toWeb(fs.createReadStream(file)) as ReadableStream, { headers: { ...headers, "content-length": String(size) } })
  }
  const range = parseRange(asked, size)
  if (!range) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } })
  return new Response(Readable.toWeb(fs.createReadStream(file, range)) as ReadableStream, {
    status: 206,
    headers: { ...headers, "content-range": `bytes ${range.start}-${range.end}/${size}`, "content-length": String(range.end - range.start + 1) },
  })
}
