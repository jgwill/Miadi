// The registry's entry door (Guillaume's brief of 2026-11-22 evening), for agents first:
//   GET    /api/screenwalks/registrations?format=entry         what an entry holds, field by field, and the operations
//   POST   /api/screenwalks/registrations                      create: one whole registration, validated before any write
//   PATCH  /api/screenwalks/registrations/<id>                 amend: replace parts, with expected_revision and a note
//   DELETE /api/screenwalks/registrations/<id>                 remove a test record (expected_revision, confirm)
//   GET    /api/screenwalks/registrations/<id>?format=brief    the read door: verify what was written
// Token: Authorization: Bearer <token> or x-miadi-token; its person holds screenwalk_steward (or the writer token).
//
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
  registrationAddresses,
  registrationErrorResponse,
  registrationSummary,
  resolveEpisodeFolder,
  rightsFor,
  saveRegistration,
  stewardGate,
  syncScreenwalkRecord,
} from "@/lib/screenwalk-registry"
import { COVERAGE_LEVELS, createFromEntry, entryDescription, entryProblems, isRegistrationStatus, nameMatches, registrationBrief } from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

export async function GET(request: Request) {
  // The entry door describes itself to anyone: what it takes is not a secret, what it holds is.
  if (new URL(request.url).searchParams.get("format") === "entry") return noStore(entryDoor(request))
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

/**
 * The entry door's create operation (Guillaume's brief of 2026-11-22 evening): one whole registration as data, in
 * one call. Validated field by field before anything is written and refused whole with each failing field's path;
 * an id already registered is refused, naming the record that holds it; `dry_run: true` writes nothing and answers
 * with the record and the brief it would have. Guarded by `screenwalk_steward`, by token.
 */
export async function POST(request: Request) {
  const gate = await stewardGate(request)
  if (gate.response) return gate.response
  const { identity } = gate
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== "object" || Array.isArray(body)) return noStore({ error: "invalid", message: "The body is one JSON object: the registration's entry.", problems: [{ path: "(the body)", problem: "must be a JSON object" }] }, 400)
  const dryRun = body.dry_run === true || new URL(request.url).searchParams.get("dry_run") === "1"
  const id = typeof body.screenwalk === "string" ? body.screenwalk.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, "").replace(/^screenwalk-/, "") : ""
  const elsewhere = id ? findRegistration(id) : null
  if (elsewhere) {
    const where = registrationAddresses(request, elsewhere.record.screenwalk)
    return noStore(
      {
        error: "duplicate",
        message: `Screenwalk ${id} is already registered: ${elsewhere.record.reference}, revision ${elsewhere.record.revision}, in ${elsewhere.episodeFolder}. Nothing written. Amend it with PATCH ${where.record_url}.`,
        existing: { reference: elsewhere.record.reference, revision: elsewhere.record.revision, episode: elsewhere.episodeFolder, ...where },
      },
      409,
    )
  }
  const episode = typeof body.episode === "string" ? resolveEpisodeFolder(body.episode) : null
  const entry = { ...body, screenwalk: id || body.screenwalk }
  const problems = entryProblems(entry)
  if (typeof body.episode === "string" && !episode) problems.push({ path: "episode", problem: `"${body.episode}" names no episode: give miadi-chronicle://<n>, its number, or its folder` })
  if (problems.length) {
    return noStore({ error: "invalid", message: `The entry is refused: ${problems.length} field${problems.length === 1 ? "" : "s"} refused, nothing written.`, problems }, 400)
  }
  if (!episode) return noStore({ error: "invalid", message: "The entry is refused: 1 field refused, nothing written.", problems: [{ path: "episode", problem: "is required: miadi-chronicle://<n>, its number, or its folder" }] }, 400)
  try {
    const by = actorOf(identity, body.agent)
    const record = createFromEntry({
      entry,
      episodeFolder: episode,
      at: new Date().toISOString(),
      by,
      ...(body.proposed_by && typeof body.proposed_by === "object" ? { proposedBy: actorOf(identity, body.proposed_by) } : {}),
    })
    const where = registrationAddresses(request, record.screenwalk)
    if (dryRun) return noStore({ dry_run: true, written: false, id: record.screenwalk, reference: record.reference, episode, ...where, registration: record, brief: registrationBrief(record) })
    const episodeDir = path.join(chronicleRoot(), episode)
    const file = saveRegistration(episodeDir, record, null)
    // A test record keeps no screenwalk record in the episode: its removal leaves the episode as it was.
    const synced = record.test ? null : syncScreenwalkRecord({ episodeDir, episodeFolder: episode }, record)
    const landing = await landRegistration([file, ...(synced ? [synced] : [])], `screenwalk ${record.screenwalk}: registered through the entry door by ${by.name}${record.test ? " (a test record)" : ""}`)
    return noStore({ created: true, id: record.screenwalk, reference: record.reference, revision: record.revision, status: record.status, episode, ...where, landing, registration: record }, 201)
  } catch (error) {
    return registrationErrorResponse(error)
  }
}

/** The door's own description: its operations, how a caller authenticates, and every field an entry may hold. */
function entryDoor(request: Request) {
  const base = registrationAddresses(request, "x").record_url.replace(/\/x$/, "")
  return {
    door: "the screenwalk registry's entry door",
    operations: {
      create: { method: "POST", url: base, body: "the entry (fields.entry); dry_run: true checks and previews without writing", answers: "201 { created, id, reference, revision, status, episode, page_url, brief_url, record_url, landing, registration }" },
      amend: { method: "PATCH", url: `${base}/<id>`, body: `{ expected_revision, note, …the parts to replace, each whole: ${entryDescription().amend_parts.join(", ")} }`, answers: "200 { amended, revision, brief_url, landing, registration }" },
      remove: { method: "DELETE", url: `${base}/<id>?expected_revision=<n>&confirm=miadi-screenwalk:<id>`, body: "none", answers: "200 { removed, reference, landing }; a test record only" },
      verify: { method: "GET", url: `${base}/<id>?format=brief`, answers: "the brief a model reads (text/markdown)" },
    },
    token: "Authorization: Bearer <token>, or the x-miadi-token header. Its person must hold screenwalk_steward (Steward screenwalk registrations), held by admins and given on /admin; the factory's writer token holds it too. A token is made at /me.",
    refusals: {
      "401 no_token": "no token was sent",
      "401 invalid_token": "the token is unknown, revoked, or its person left the wheel",
      "403 forbidden": "the token's person does not hold screenwalk_steward (missing names it)",
      "400 invalid": "the entry is refused whole; problems lists every failing field by its path",
      "409 duplicate": "the id is already registered; existing names the record",
      "409 conflict": "an amendment named a revision that is no longer the record's",
    },
    ...entryDescription(),
  }
}
