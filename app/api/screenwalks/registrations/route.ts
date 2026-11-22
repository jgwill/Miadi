// GET  /api/screenwalks/registrations[?status=<status>][&name=<words>][&coverage=thin|partial|complete]
//                                                          the screenwalk registrations this person may see; `name`
//                                                          keeps those holding a name heard, likely or settled as it
// POST /api/screenwalks/registrations                       register an uploaded screenwalk with the names proposed for it
//   { screenwalk, episode, video: { url, uploaded_title, duration?, published_at?, channel?, badges?, uploaded_description?, captions? },
//     proposal: { safe_title?, title?, description? }, submit?, basis?, knowledge?, stages?, editing?,
//     agent?: { name, session?, seat? }, proposed_by?: { name, session?, seat? } }   (the agent whose run wrote the proposal)
//
// A registration is kept in its episode at captures/screenwalk-<id>/registration.json and landed in the chronicle.
// Seeing and registering take `screenwalk_steward` (the writer token holds it, naming the agent in `agent`);
// seeing also comes with `screenwalk_review` or a facilitator's seat in a circle of the episode. jgwill/Miadi#1016.
import path from "node:path"
import { noStore } from "@/app/explorer/lib/access"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { identityOf } from "@/lib/identity"
import {
  actorOf,
  findRegistration,
  globalRights,
  landRegistration,
  listRegistrations,
  registrationErrorResponse,
  registrationSummary,
  resolveEpisodeFolder,
  rightsFor,
  saveRegistration,
  syncScreenwalkRecord,
} from "@/lib/screenwalk-registry"
import { COVERAGE_LEVELS, isRegistrationStatus, nameMatches, registerScreenwalk } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const rights = await globalRights(identity)
  const query = new URL(request.url).searchParams
  const status = query.get("status")
  const name = query.get("name")?.trim().slice(0, 100) || null
  const coverage = query.get("coverage")
  if (status && !isRegistrationStatus(status)) return noStore({ error: "bad_request", message: "status is proposed, needs_review, approved, approved_with_changes or rejected." }, 400)
  if (coverage && !(COVERAGE_LEVELS as readonly string[]).includes(coverage)) return noStore({ error: "bad_request", message: "coverage is thin, partial or complete." }, 400)
  const visible = listRegistrations()
    .map((found) => ({ found, rights: rightsFor(rights, found.episodeFolder) }))
    .filter(({ rights: r }) => r.steward || r.reviewer)
    .filter(({ found }) => !status || found.record.status === status)
    .filter(({ found }) => !name || found.record.names.some((n) => nameMatches(n, name)))
    .filter(({ found }) => !coverage || found.record.coverage?.level === coverage)
  if (!visible.length && !rights.steward && !rights.reviewer && !rights.facilitates.size) {
    return noStore({ error: "forbidden", message: "Screenwalk registrations are seen by their stewards and reviewers." }, 403)
  }
  const registrations = visible.map(({ found, rights: r }) => registrationSummary(found, r))
  return noStore({ registrations, count: registrations.length, rights: { steward: rights.steward, reviewer: rights.reviewer } })
}

export async function POST(request: Request) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const rights = await globalRights(identity)
  if (!rights.steward) return noStore({ error: "forbidden", message: "Registering a screenwalk takes the right to steward screenwalk registrations." }, 403)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body) return noStore({ error: "bad_request", message: "The body is JSON." }, 400)
  const episode = typeof body.episode === "string" ? resolveEpisodeFolder(body.episode) : null
  if (!episode) return noStore({ error: "bad_request", message: "Name the episode that keeps the screenwalk: its folder, miadi-chronicle://<n> or its number." }, 400)
  const id = typeof body.screenwalk === "string" ? body.screenwalk.trim().toLowerCase().replace(/^screenwalk-/, "") : ""
  const elsewhere = id ? findRegistration(id) : null
  if (elsewhere) return noStore({ error: "conflict", message: `Screenwalk ${id} is already registered in ${elsewhere.episodeFolder}.` }, 409)
  try {
    const by = actorOf(identity, body.agent)
    const record = registerScreenwalk({
      screenwalk: id,
      episode,
      at: new Date().toISOString(),
      by,
      ...(body.proposed_by && typeof body.proposed_by === "object" ? { proposedBy: actorOf(identity, body.proposed_by) } : {}),
      video: (body.video ?? {}) as never,
      proposal: (body.proposal ?? {}) as never,
      submit: body.submit !== false,
      ...(typeof body.basis === "string" ? { basis: body.basis } : {}),
      ...(body.knowledge && typeof body.knowledge === "object" ? { knowledge: body.knowledge as never } : {}),
      ...(body.stages && typeof body.stages === "object" ? { stages: body.stages as never } : {}),
      ...(body.editing && typeof body.editing === "object" ? { editing: body.editing as never } : {}),
    })
    const episodeDir = path.join(chronicleRoot(), episode)
    const file = saveRegistration(episodeDir, record, null)
    const synced = syncScreenwalkRecord({ episodeDir, episodeFolder: episode }, record)
    const landing = await landRegistration([file, ...(synced ? [synced] : [])], `screenwalk ${record.screenwalk}: registered by ${by.name}, names proposed for review`)
    return noStore({ registration: record, landing }, 201)
  } catch (error) {
    return registrationErrorResponse(error)
  }
}
