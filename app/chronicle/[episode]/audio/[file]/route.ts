/**
 * Audio stream for an episode room (jgwill/Miadi#506).
 *
 * Streams a `.mp3` / `.ogg` from THAT episode's folder only. Every request is
 * sanitized: the resolved path must stay inside the chronicle root, the segment
 * must be a bare filename (no separators, no `..`), and the extension must be
 * audio — anything else is 404. Supports Range requests so the player can seek.
 */

import fs from "node:fs/promises"
import path from "node:path"
import { resolveAudioPath } from "../../../lib/episodeRoom"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"

export const dynamic = "force-dynamic"

const CONTENT_TYPE: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
}

export async function GET(
  req: Request,
  ctx: { params: Promise<{ episode: string; file: string }> },
) {
  const { episode, file } = await ctx.params
  if (await episodeHiddenFromRequest(req, decodeURIComponent(episode))) return new Response("Not found", { status: 404 }) // #712
  const abs = resolveAudioPath(decodeURIComponent(episode), decodeURIComponent(file))
  if (!abs) return new Response("Not found", { status: 404 })

  let size: number
  try {
    const stat = await fs.stat(abs)
    if (!stat.isFile()) return new Response("Not found", { status: 404 })
    size = stat.size
  } catch {
    return new Response("Not found", { status: 404 })
  }

  const type = CONTENT_TYPE[path.extname(abs).toLowerCase()] ?? "application/octet-stream"
  const range = req.headers.get("range")

  const baseHeaders: Record<string, string> = {
    "Content-Type": type,
    "Accept-Ranges": "bytes",
    // private: an episode can become community-only, and a shared cache would
    // keep serving its audio to visitors (jgwill/Miadi#712).
    "Cache-Control": "private, max-age=3600",
  }

  const readSlice = async (start: number, end: number): Promise<Uint8Array> => {
    const len = end - start + 1
    const fh = await fs.open(abs, "r")
    try {
      const buf = Buffer.alloc(len)
      await fh.read(buf, 0, len, start)
      return buf
    } finally {
      await fh.close()
    }
  }

  if (range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range)
    if (m) {
      const start = m[1] ? parseInt(m[1], 10) : 0
      const end = m[2] ? parseInt(m[2], 10) : size - 1
      if (start >= size || end >= size || start > end) {
        return new Response("Range Not Satisfiable", {
          status: 416,
          headers: { "Content-Range": `bytes */${size}` },
        })
      }
      const body = await readSlice(start, end)
      return new Response(body, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${size}`,
          "Content-Length": String(end - start + 1),
        },
      })
    }
  }

  const body = await readSlice(0, size - 1)
  return new Response(body, {
    status: 200,
    headers: { ...baseHeaders, "Content-Length": String(size) },
  })
}
