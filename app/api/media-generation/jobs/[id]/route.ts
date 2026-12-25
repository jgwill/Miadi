/**
 *   GET /api/media-generation/jobs/<job_id>[?poll=1]   a job and its state (miadi-media:job/<job_id>)
 *
 * Public as the episode it belongs to is: a community episode's job is not named to a visitor.
 * `poll=1` asks the provider once where a job still on its way stands, at the provider's pace,
 * and keeps a result as the episode's take: the recovery when no webhook arrived. It changes the
 * job, so it takes the writer gate (a token in a header, never the cookie alone).
 *
 *   200 { reference, state, episode, job, prompt, take, record_path, polled } · 404 no such job
 *
 * Ref: jgwill/Miadi#1036 (lib/media-generation.ts).
 */

import { NextResponse } from "next/server"
import { requireMiadiAuth } from "@/lib/api-gate"
import { personAccess } from "@/lib/api-access"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { landDoorFiles } from "@/lib/chronicle-landing"
import { findJob, readJob } from "@/lib/media-generation"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
const NOT_FOUND = { error: "job_not_found", message: "No job answers to that id." }

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params
  const root = chronicleRoot()
  const located = findJob(root, decodeURIComponent(id ?? "").trim())
  if (!located || (await episodeHiddenFromRequest(request, located.episode.name))) return reply(NOT_FOUND, 404)

  const poll = new URL(request.url).searchParams.get("poll") === "1"
  if (poll) {
    const denied = requireMiadiAuth(request, { write: true })
    if (denied && (await personAccess(request))?.tier !== "write") return denied
  }
  const wrote: string[] = []
  const answer = await readJob(located.record.job.job_id, { root, wrote: (file: string) => void wrote.push(file) }, { poll })
  const landing = await landDoorFiles({ door: "GET /api/media-generation/jobs/{id}?poll=1", files: wrote, what: `media job ${located.record.job.job_id}` })
  return reply(landing ? { ...answer.body, landing } : answer.body, answer.status)
}
