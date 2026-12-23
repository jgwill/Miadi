/**
 *   GET  /api/chronicle/episodes/{ref}/threads   the episode's plot threads (public, as the room shows them)
 *   POST /api/chronicle/episodes/{ref}/threads   { act: "open" | "beat" | "state", ..., dryRun?, land? }
 *
 *     open   { code, thread, wanted_result, current_reality, state, opened_at, opened_by_beat?, carried_by?, keeper? }
 *     beat   { code, ref, at, what }      the ref is checked before anything is written
 *     state  { code, state, note? }
 *
 * `by` is the signed-in person, or with the shared writer token the seat named in `by`. The
 * file's header says who keeps it; the door records who acted. Ref: jgwill/Miadi#780 (Episode
 * 560, desk-plot-threads-for-every-episode-261026.md, P1).
 */

import { NextResponse } from "next/server"
import { requireMiadiAuth } from "@/lib/api-gate"
import { personAccess, requireApiAccess } from "@/lib/api-access"
import { episodeHiddenFromRequest, requestIsSignedIn } from "@/lib/chronicle-audience"
import { forReader } from "@/lib/host-text"
import { readThreads } from "@/app/chronicle/lib/threads"
import { threadDoor, ThreadDoorError, type ThreadAct } from "@/app/chronicle/lib/threads-door"
import type { ThreadDomain, ThreadState } from "@/app/chronicle/lib/threads-text"
import { resolveDeskEpisode } from "@/app/ncp/desk/lib/desk-store"
import { noStore, optionalBoolean, optionalString, readJsonBody, refOf, type RefRouteContext } from "../../shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const episode = resolveDeskEpisode(await refOf(context))
    if (await episodeHiddenFromRequest(request, episode.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404)
    }
    // A visitor reads the threads without the host's paths. A person signed in, an accepted token and a
    // caller on the host read them whole, as the episode's proof (jgwill/Miadi#1361).
    const whole = (await requestIsSignedIn(request)) || (await requireApiAccess(request)) === null
    const record = forReader(readThreads(episode.name), whole)
    return noStore({ episode: { path: episode.name, number: episode.number, address: episode.address }, keeper: record?.keeper ?? null, threads: record?.threads ?? [] })
  } catch (error) {
    return noStore({ error: "not_found", message: (error as Error).message }, 404)
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  // The writer gate, as for every chronicle write; a signed-in person with the write tier passes too.
  const denied = requireMiadiAuth(request, { write: true })
  const access = await personAccess(request)
  if (denied && access?.tier !== "write") return denied
  const read = await readJsonBody(request)
  if ("denied" in read) return read.denied
  const body = read.body
  const person = access?.identity && !access.identity.system ? access.identity.person : null
  const by = person?.name ?? optionalString(body.by)
  if (!by) return noStore({ error: "bad_request", message: "Name who is acting in `by`." }, 400)
  if (by.length > 200) return noStore({ error: "bad_request", message: "`by` is longer than 200 characters." }, 400)

  const kind = optionalString(body.act)
  let act: ThreadAct
  if (kind === "open") {
    act = {
      act: "open",
      keeper: optionalString(body.keeper),
      thread: {
        code: optionalString(body.code) ?? "",
        thread: optionalString(body.thread) ?? "",
        wanted_result: optionalString(body.wanted_result) ?? "",
        current_reality: optionalString(body.current_reality) ?? "",
        state: (optionalString(body.state) ?? "emerging") as ThreadState,
        opened_at: optionalString(body.opened_at) ?? new Date().toISOString().slice(0, 10),
        domain: optionalString(body.domain) as ThreadDomain | undefined,
        opened_by_beat: optionalString(body.opened_by_beat),
        carried_by: optionalString(body.carried_by),
      },
    }
  } else if (kind === "beat") {
    act = { act: "beat", code: optionalString(body.code) ?? "", ref: optionalString(body.ref) ?? "", at: optionalString(body.at) ?? "", what: optionalString(body.what) ?? "" }
  } else if (kind === "state") {
    act = { act: "state", code: optionalString(body.code) ?? "", state: optionalString(body.state) as ThreadState, note: optionalString(body.note) }
  } else {
    return noStore({ error: "bad_request", message: '`act` is "open", "beat" or "state".' }, 400)
  }

  try {
    const result = await threadDoor(await refOf(context), act, by, {
      dryRun: optionalBoolean(body.dryRun, false),
      land: optionalBoolean(body.land, true),
    })
    return noStore(result, result.dryRun ? 200 : 201)
  } catch (error) {
    if (error instanceof ThreadDoorError) {
      const code = { 400: "bad_request", 404: "not_found", 409: "conflict", 422: "refused" }[error.status]
      return noStore({ error: code, message: error.message }, error.status)
    }
    return NextResponse.json({ error: "server_error", message: (error as Error).message }, { status: 500 })
  }
}
