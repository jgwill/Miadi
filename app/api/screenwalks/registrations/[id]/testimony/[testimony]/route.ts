// GET /api/screenwalks/registrations/<id>/testimony/<testimony id>   the recording, to those who may see the registration
//
// Streams the file the registration names, with its type, and a byte range when the player asks for one.
// jgwill/Miadi#1016.
import fs from "node:fs"
import path from "node:path"
import { Readable } from "node:stream"
import { noStore } from "@/app/explorer/lib/access"
import { identityOf } from "@/lib/identity"
import { findRegistration, registryRights } from "@/lib/screenwalk-registry"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string; testimony: string }> }

export async function GET(request: Request, { params }: Context) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const { id, testimony } = await params
  const found = findRegistration(id)
  const rights = found ? await registryRights(identity, found.episodeFolder) : null
  const t = found?.record.testimonies.find((x) => x.id === testimony)
  if (!found || !rights || (!rights.steward && !rights.reviewer) || !t) return noStore({ error: "not_found", message: "No recording answers to that id." }, 404)
  const file = path.resolve(found.episodeDir, t.file)
  if (!file.startsWith(path.join(found.episodeDir, "captures") + path.sep)) return noStore({ error: "not_found", message: "No recording answers to that id." }, 404)
  let size: number
  try {
    size = fs.statSync(file).size
  } catch {
    return noStore({ error: "not_found", message: "The recording is named but its file is missing." }, 404)
  }
  const headers: Record<string, string> = { "content-type": t.mime, "accept-ranges": "bytes", "cache-control": "private, no-store" }
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "")
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]))
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } })
    const stream = Readable.toWeb(fs.createReadStream(file, { start, end })) as ReadableStream
    return new Response(stream, { status: 206, headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) } })
  }
  return new Response(Readable.toWeb(fs.createReadStream(file)) as ReadableStream, { headers: { ...headers, "content-length": String(size) } })
}
