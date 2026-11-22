/**
 *   GET /api/shoot/<episode>   the episode's production workspace with its jobs and takes
 *
 * What the shooting page (/shoot/<episode>) reads and refreshes: workspace.json's segments in film
 * order, each clip prompt version with the jobs that sent it, the takes the media generation door
 * kept under captures/, and what the configured provider can be asked for (no secret is read out).
 * Reading only: a job is submitted, and a clip made by hand recorded, at /api/media-generation/jobs.
 *
 *   200 { view, generation } · 404 no single episode answers, or it is hidden from the caller
 *   401 no reader credential · 403 a person whose role reads no API
 *
 * A reader of the API: a legacy token, the loopback or the trusted tailnet, or a signed-in person
 * whose role reads or writes it. Ref: jgwill/Miadi#1033, jgwill/Miadi#1036.
 */

import { NextResponse } from "next/server"
import { requireMiadiAuth } from "@/lib/api-gate"
import { forbidden, personAccess } from "@/lib/api-access"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { generationOptions } from "@/lib/production-workspace"
import { DeskError } from "@/app/ncp/desk/lib/desk-store"
import { loadShootView } from "@/app/shoot/load"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const reply = (body: unknown, status: number) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
const NOT_FOUND = { error: "episode_not_found", message: "No single episode answers to that." }

export async function GET(request: Request, context: { params: Promise<{ episode: string }> }) {
  const denied = requireMiadiAuth(request)
  if (denied) {
    const access = await personAccess(request)
    if (!access) return denied
    if (!access.tier) return forbidden(access, false)
  }
  const { episode: ref } = await context.params
  let loaded
  try {
    loaded = loadShootView(ref)
  } catch (error) {
    if (error instanceof DeskError) return reply(NOT_FOUND, 404)
    throw error
  }
  if (await episodeHiddenFromRequest(request, loaded.episode.name)) return reply(NOT_FOUND, 404)
  return reply({ view: loaded.view, generation: generationOptions() }, 200)
}
