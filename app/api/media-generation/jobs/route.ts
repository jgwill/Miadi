/**
 *   POST /api/media-generation/jobs   submit a prompt version through the configured provider, or record a clip made by hand
 *
 * JSON, for a job the provider runs (`origin` "api", the default):
 *
 *   { episode: 44, segment: "3", shot?: "A", kind: "video" | "image" | "music", model, parameters?,
 *     prompt: { version?, revision_of?, does?, why?, says?, text?, reason? }, completion?: "webhook" | "polling", by? }
 *
 *   201 the job, recorded as submitted with the provider's job id · 422 a request the provider
 *   cannot meet, which never left the host · 409 a prompt version sent before with other words ·
 *   503 the provider's key is not set · 502 the provider did not answer (the attempt is kept)
 *
 * multipart/form-data, for a clip made by hand in the provider's own app (`origin` "manual"):
 *
 *   request = the JSON above without `model` (platform?, model?, ended_at?, note? as known)
 *   clip    = the file
 *
 *   201 the manual job and its take · 409 the same clip is already a take of the episode
 *
 * Writer-gated as every chronicle write: the writer token (then `by` names who acts), or a
 * signed-in person with the write tier. The job is kept in the episode at
 * media-generation/jobs/<job_id>.json and the take under captures/<tlid>/, the media beside it
 * outside git. The records are committed (`landing`). Ref: jgwill/Miadi#1036,
 * jgwill/Miadi#1034.
 */

import { NextResponse } from "next/server"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { requireMiadiAuth } from "@/lib/api-gate"
import { personAccess } from "@/lib/api-access"
import { landDoorFiles } from "@/lib/chronicle-landing"
import { MAX_CLIP_BYTES, recordManualJob, submitJob, type ManualInput, type MediaEpisode } from "@/lib/media-generation"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { DeskError, resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
const isRec = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value)

export async function POST(request: Request) {
  const denied = requireMiadiAuth(request, { write: true })
  const access = await personAccess(request)
  if (denied && access?.tier !== "write") return denied
  const person = access?.identity && !access.identity.system ? access.identity.person : null

  let body: Record<string, unknown>
  let clip: ManualInput["clip"] | null = null
  if ((request.headers.get("content-type") ?? "").toLowerCase().startsWith("multipart/form-data")) {
    const declared = Number.parseInt(request.headers.get("content-length") ?? "", 10)
    if (Number.isFinite(declared) && declared > MAX_CLIP_BYTES + 1024 * 1024) return reply({ error: "too_large", message: "A clip is at most 200 MB." }, 413)
    const form = await request.formData().catch(() => null)
    const raw = form?.get("request")
    const file = form?.get("clip")
    if (typeof raw !== "string") return reply({ error: "bad_request", message: "Send the job's JSON as the form field `request`." }, 400)
    if (!file || typeof file === "string") return reply({ error: "bad_request", message: "Send the clip as the form field `clip`." }, 400)
    if (file.size > MAX_CLIP_BYTES) return reply({ error: "too_large", message: "A clip is at most 200 MB." }, 413)
    try {
      body = JSON.parse(raw)
    } catch {
      return reply({ error: "invalid_json", message: "`request` must be JSON." }, 400)
    }
    clip = { bytes: new Uint8Array(await file.arrayBuffer()), mime_type: file.type, ...(file.name ? { filename: file.name } : {}) }
  } else {
    try {
      body = await request.json()
    } catch {
      return reply({ error: "invalid_json", message: "request body must be JSON" }, 400)
    }
  }
  if (!isRec(body)) return reply({ error: "invalid_json", message: "request body must be a JSON object" }, 400)

  const by = person?.name ?? (typeof body.by === "string" && body.by.trim() ? body.by.trim().slice(0, 200) : null)
  if (!by) return reply({ error: "bad_request", message: "Name who is acting in `by`." }, 400)
  const origin = body.origin ?? (clip ? "manual" : "api")
  if (origin !== "api" && origin !== "manual") return reply({ error: "bad_request", message: '`origin` is "api" or "manual".' }, 400)
  if (origin === "manual" && !clip) return reply({ error: "bad_request", message: "A manual job uploads its clip: send multipart/form-data with `request` and `clip`." }, 400)
  if (origin === "api" && clip) return reply({ error: "bad_request", message: "A clip is uploaded only for a manual job." }, 400)

  let episode: MediaEpisode
  try {
    const found = resolveDeskEpisode(String(body.episode ?? ""))
    episode = { name: found.name, number: found.number, dir: resolveEpisodeDir(found.name, { root: chronicleRoot() }).dir }
  } catch (error) {
    if (error instanceof DeskError) return reply({ error: "episode_not_found", message: "No single episode answers to `episode`." }, 404)
    throw error
  }

  const wrote: string[] = []
  const deps = { root: chronicleRoot(), wrote: (file: string) => void wrote.push(file) }
  const answer = origin === "manual" ? await recordManualJob({ episode, body, by, clip: clip! }, deps) : await submitJob({ episode, body, by }, deps)
  const landing = await landDoorFiles({ door: "POST /api/media-generation/jobs", files: wrote, what: `a ${body.kind} job`, by })
  return reply(landing ? { ...answer.body, landing } : answer.body, answer.status)
}
