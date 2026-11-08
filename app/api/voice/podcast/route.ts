import { randomBytes } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { NextRequest, NextResponse } from "next/server"
import { resolveDoorEpisode } from "@miadi/inquiry-weave"
import { sessionJoins } from "@miadi/hooks-interpreter"
import { startTeamSession, TideError } from "@miadi/tide"
import { personAccess, requireApiAccess } from "@/lib/api-access"
import { factoryDir } from "@/lib/factory-review-ready"
import { recordTeamChange } from "@/lib/factory-teams"
import { identityOf, may } from "@/lib/identity"
import {
  isSessionId,
  listPodcasts,
  newPodcastId,
  parsePodcastBody,
  podcastsDir,
  readPodcast,
  seatLaunch,
  seatPrimer,
  terminalName,
  type PodcastRecord,
} from "@/lib/podcast-requests"
import { notHeld } from "@/lib/tide-annotate-access"
import { teamActorOf } from "@/lib/tide-team-actor"
import { sessionMinute } from "@/lib/tide-team-session"
import { doorContext, errorResponse } from "@/app/api/chronicle/episodes/shared"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * A podcast from a message: send text or a session, get a terminal that writes and speaks it
 * (Episode 569, jgwill/Miadi#920, rispecs/podcast-dialogue).
 *
 * POST { content?, session?, episode?, ceremony?, focus?, listener?, cast?, minutes?, lang?, writer?, team? }
 *   `session` is a tmux session's name or an agent session's id: its last message is what the
 *   podcast speaks about when no content is sent, and its earlier exchanges are context.
 *   A folder under `$MIADI_FACTORY_DIR/podcasts` holds the request. A new terminal on `team`
 *   (default T6) runs the `mia-ava-podcast` skill there, and Jev says which files it reads.
 *   Answers 202 { id, state, terminal, status }, and GET .../<id> follows it to the track.
 *
 * Gate: starting a terminal runs an agent with permissions bypassed, so a POST takes a named person
 * who holds `tide_submit`, never the writer token alone (William's ruling, 2026-08-02, as
 * /api/tide/teams/sessions). A browser's request from another site is refused, and the body must be
 * JSON, which a plain form cannot send without a preflight. The launcher and the model come from
 * this host's table, never from the request.
 *
 * GET lists the requests, newest first. Gate: as /api/chronicle/episodes/{ref}/sessions, since a
 * session's name and pane are the operator's, not the public's.
 *
 * Answers: 202 started; 400 a bad body; 401 no person; 403 another site, or the permission is not
 * held; 404 no such session or episode; 409 `mct` refused; 415 not JSON; 502 `mct` or tmux failed.
 */

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })

const publicOrigin = () => process.env.MIADI_PUBLIC_URL?.trim() || "https://miadi.sanctuaireagentique.com"

export async function GET(req: NextRequest) {
  const denied = await requireApiAccess(req, { write: true, readOnly: true })
  if (denied) return denied
  return json({ podcasts: listPodcasts(podcastsDir(factoryDir()), publicOrigin()) })
}

/** The session a reference names, by id or by its tmux session's name; the newest when a name was used again. */
function findSession(ref: string) {
  const joins = sessionJoins()
  if (isSessionId(ref)) return joins.find((j) => j.session_id === ref) ?? null
  const named = joins.filter((j) => j.name === ref || j.recorded?.tmux?.split(":")[0] === ref || j.live?.tmux_session === ref)
  return named.sort((a, b) => String(b.last_seen ?? "").localeCompare(String(a.last_seen ?? "")))[0] ?? null
}

export async function POST(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site")
  if (site === "cross-site" || site === "same-site") return json({ error: "Forbidden", message: "A podcast request is refused from another site" }, 403)
  if (!/^application\/json\b/i.test(req.headers.get("content-type") ?? "")) return json({ error: "Unsupported Media Type", message: "The body must be application/json" }, 415)

  const presented = await identityOf(req).catch(() => null)
  const person = presented && !presented.system ? presented : ((await personAccess(req).catch(() => null))?.identity ?? null)
  if (!person) return json({ error: "Unauthorized", message: "A podcast request needs a named Miadi person who holds tide_submit" }, 401)
  if (!(await may(person, "tide_submit"))) return notHeld(person, "tide_submit")

  let raw: unknown
  try {
    raw = await req.json()
  } catch {
    return json({ error: "Bad Request", message: "invalid JSON" }, 400)
  }
  const parsed = parsePodcastBody(raw)
  if ("error" in parsed) return json({ error: "Bad Request", message: parsed.error }, 400)
  const body = parsed.body

  const session = body.session ? findSession(body.session) : null
  if (body.session && !session) return json({ error: "Not Found", message: `No agent session answers to ${body.session} on this host` }, 404)

  let episode: PodcastRecord["episode"] = null
  const episodeRef = body.episode ?? session?.episode?.id ?? null
  if (episodeRef) {
    try {
      const identity = await resolveDoorEpisode(doorContext(), episodeRef)
      episode = { path: identity.name, number: identity.number ?? null }
    } catch (error) {
      if (body.episode) return errorResponse(error)
    }
  }

  const minute = sessionMinute()
  const id = newPodcastId(minute, randomBytes(4).toString("hex"))
  const dir = podcastsDir(factoryDir())
  const folder = path.join(dir, id)
  const terminal = terminalName(body.team, session?.name ?? body.session ?? episode?.path ?? null, minute)
  const record: PodcastRecord = {
    id,
    at: new Date().toISOString(),
    by: await teamActorOf(req),
    session: session ? { id: session.session_id, name: session.name ?? null } : null,
    episode,
    ceremony: body.ceremony,
    focus: body.focus,
    listener: body.listener,
    cast: body.cast,
    minutes: body.minutes,
    lang: body.lang,
    writer: body.writer,
    team: body.team,
    terminal: null,
  }
  const write = () => fs.writeFileSync(path.join(folder, "request.json"), `${JSON.stringify(record, null, 2)}\n`)
  fs.mkdirSync(folder, { recursive: true, mode: 0o750 })
  if (body.content) fs.writeFileSync(path.join(folder, "content.md"), `${body.content}\n`, { mode: 0o640 })
  write()

  const launch = seatLaunch(body.writer)
  let answer
  try {
    answer = await startTeamSession({
      team: body.team,
      session: terminal,
      cwd: folder,
      launch,
      remote: true,
      prompt: seatPrimer({ id, folder, team: body.team, writer: body.writer }),
      run: true,
    })
  } catch (err) {
    record.refused = err instanceof Error ? err.message : String(err)
    write()
    return json({ error: "Bad Gateway", message: record.refused, id }, err instanceof TideError ? 502 : 500)
  }
  if (answer.state !== "started") {
    record.refused = answer.reason ?? `mct answered ${answer.state}`
    write()
    return json({ error: "Conflict", message: record.refused, id }, 409)
  }

  record.terminal = { session: answer.session ?? terminal, pane: answer.pane ?? null }
  write()
  try {
    recordTeamChange(factoryDir(), {
      session: record.terminal.session,
      team: { id: body.team, name: answer.team?.name ?? null, source: "declared" },
      previous: null,
      by: record.by as Parameters<typeof recordTeamChange>[1]["by"],
      started: { cwd: folder, launch, bypass: answer.bypass === true, remote: answer.remote === true, primer: answer.primer === true },
    })
  } catch (err) {
    // The terminal runs; a ledger that cannot be written is said, not hidden.
    console.error("[voice/podcast] started but the team ledger line was not written", err)
  }

  const view = readPodcast(dir, id, publicOrigin())
  return json({ id, state: view?.state ?? "started", terminal: record.terminal, team: body.team, writer: body.writer, folder, status: `/api/voice/podcast/${id}` }, 202)
}
