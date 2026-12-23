// The registry's entry door (Guillaume's brief of 2026-11-22 evening), for agents first:
//   GET    /api/screenwalks/registrations?format=entry         what an entry holds, field by field, and the operations
//   POST   /api/screenwalks/registrations                      create: one whole registration, validated before any write;
//                                                              for a walk already registered, the same entry amends it
//                                                              (dry_run first; then expected_revision and a note)
//   PATCH  /api/screenwalks/registrations/<id>                 amend: replace parts, with expected_revision and a note
//   DELETE /api/screenwalks/registrations/<id>                 remove a test record (expected_revision, confirm)
//   GET    /api/screenwalks/registrations/<id>?format=brief    the read door: verify what was written
// Token: Authorization: Bearer <token> or x-miadi-token; its person holds screenwalk_steward (or the writer token).
// An amendment is also the registrant's: the person whose wheel id the registration recorded.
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
// Its follow-ups are born with it, in the same commit: every segment of its follow-up and unfinished lists as a
// candidate, which a person promotes from the walk's page. An amendment that adds such segments bears them the same
// way (Guillaume's hybrid of 2026-12-21, jgwill/Miadi#1323). A walk registered before is left as it is.
// Once the answer is sent, the take-up model reads each one born and its answer is kept beside it (Guillaume's take of
// 2026-12-22). The registration never waits for it: `notes` and `followups.take_up` say whether it was asked.
// Seeing and registering take `screenwalk_steward` (the writer token holds it, naming the agent in `agent`);
// seeing also comes with `screenwalk_review` or a facilitator's seat in a circle of the episode. jgwill/Miadi#1016.
import path from "node:path"
import { noStore } from "@/app/explorer/lib/access"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { identityOf, type Identity } from "@/lib/identity"
import { scheduleTakeUp, takeUpNotes } from "@/lib/follow-up-take-up"
import { bringFollowUps, broughtWords } from "@/lib/screenwalk-portal"
import { schedulePublish } from "@/lib/screenwalk-review-publish"
import {
  actorOf,
  amendRefusal,
  findRegistration,
  identityGate,
  globalRights,
  landRegistration,
  listRegistrations,
  registrationAddresses,
  registrationErrorResponse,
  registrationSummary,
  resolveEpisodeFolder,
  rightsFor,
  saveRegistration,
  screenwalkDir,
  syncScreenwalkRecord,
  type FoundRegistration,
} from "@/lib/screenwalk-registry"
import {
  COVERAGE_LEVELS,
  RegistrationError,
  SCREENWALK_REGISTRATION_FILE,
  amendRegistration,
  amendmentChanges,
  amendmentFromEntry,
  createFromEntry,
  entryDescription,
  entryProblems,
  isRegistrationStatus,
  nameMatches,
  proposalNotes,
  registrationBrief,
  type EntryProblem,
  type NamesProposal,
} from "@/packages/episodic-memory-schema/src/screenwalk-registration"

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
 * `dry_run: true` writes nothing and answers with the record and the brief it would have. Guarded by
 * `screenwalk_steward`, by token.
 *
 * The same entry for a walk already registered is an amendment (Guillaume's brief of 2026-11-26): the check says so,
 * names the parts that differ from the record and the revision it would write, and writes nothing. The write names
 * the revision checked (`expected_revision`) and says why (`note`); without `expected_revision` a registered id is
 * refused as a duplicate, as before. The person who registered the walk, or a steward, amends it. Every answer says
 * which it is doing: `mode: "create"` or `mode: "amend"`.
 */
export async function POST(request: Request) {
  const gate = await identityGate(request)
  if (gate.response) return gate.response
  const { identity, global } = gate
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== "object" || Array.isArray(body)) return noStore({ error: "invalid", message: "The body is one JSON object: the registration's entry.", problems: [{ path: "(the body)", problem: "must be a JSON object" }] }, 400)
  const dryRun = body.dry_run === true || new URL(request.url).searchParams.get("dry_run") === "1"
  const id = typeof body.screenwalk === "string" ? body.screenwalk.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, "").replace(/^screenwalk-/, "") : ""
  const elsewhere = id ? findRegistration(id) : null
  if (elsewhere) return amendThroughTheDoor(request, { identity, global, body, found: elsewhere, dryRun })
  if (!global.steward) {
    return noStore({ error: "forbidden", mode: "create", missing: "screenwalk_steward", needs: { permission: "screenwalk_steward", label: "Steward screenwalk registrations" }, message: `${identity.person.name} does not hold screenwalk_steward (Steward screenwalk registrations). An admin gives it on /admin.` }, 403)
  }
  const episode = typeof body.episode === "string" ? resolveEpisodeFolder(body.episode) : null
  const entry = { ...body, screenwalk: id || body.screenwalk }
  const problems = entryProblems(entry)
  if (typeof body.episode === "string" && !episode) problems.push({ path: "episode", problem: `"${body.episode}" names no episode: give miadi-chronicle://<n>, its number, or its folder` })
  if (problems.length) {
    return noStore({ error: "invalid", mode: "create", message: `The entry is refused: ${problems.length} field${problems.length === 1 ? "" : "s"} refused, nothing written.`, problems }, 400)
  }
  if (!episode) return noStore({ error: "invalid", mode: "create", message: "The entry is refused: 1 field refused, nothing written.", problems: [{ path: "episode", problem: "is required: miadi-chronicle://<n>, its number, or its folder" }] }, 400)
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
    const notes = proposalNotes(record.rounds[0]?.proposal ?? {})
    const episodeDir = path.join(chronicleRoot(), episode)
    if (dryRun) {
      const would = bringFollowUps({ file: path.join(screenwalkDir(episodeDir, record.screenwalk), SCREENWALK_REGISTRATION_FILE), record, identity, agent: body.agent, by: "registration", dryRun: true })
      return noStore({ dry_run: true, written: false, mode: "create", id: record.screenwalk, reference: record.reference, episode, notes: [...notes, ...broughtWords(would, false)], followups: { would_be_born: would.born }, ...where, registration: record, brief: registrationBrief(record) })
    }
    const file = saveRegistration(episodeDir, record, null)
    const brought = bringFollowUps({ file, record, identity, agent: body.agent, by: "registration" })
    // A test record keeps no screenwalk record in the episode: its removal leaves the episode as it was.
    const synced = record.test ? null : syncScreenwalkRecord({ episodeDir, episodeFolder: episode }, record)
    const landing = await landRegistration([file, ...(synced ? [synced] : []), ...brought.files], `screenwalk ${record.screenwalk}: registered through the entry door by ${by.name}${record.test ? " (a test record)" : ""}`)
    // The registration is finished: its review of type screenwalk is published once this answer is sent (jgwill/Miadi#1182).
    schedulePublish(record, `registered through the entry door by ${by.name}`)
    const asked = scheduleTakeUp({ file, record }, brought.born)
    return noStore({ created: true, mode: "create", id: record.screenwalk, reference: record.reference, revision: record.revision, status: record.status, episode, notes: [...notes, ...broughtWords(brought), ...takeUpNotes(asked)], followups: { born: brought.born, ...(brought.owed ? { owed: brought.owed } : {}), ...(asked ? { take_up: asked } : {}) }, ...where, landing, registration: record }, 201)
  } catch (error) {
    return registrationErrorResponse(error)
  }
}

/**
 * The entry door's amend route: the entry of a walk already registered, read as an amendment of its record. The check
 * (`dry_run`) answers which parts differ and the revision it would write; the write lands that revision and its commit.
 */
async function amendThroughTheDoor(
  request: Request,
  input: { identity: Identity; global: Awaited<ReturnType<typeof globalRights>>; body: Record<string, unknown>; found: FoundRegistration; dryRun: boolean },
) {
  const { identity, global, body, found, dryRun } = input
  const record = found.record
  const where = registrationAddresses(request, record.screenwalk)
  const existing = { reference: record.reference, revision: record.revision, episode: found.episodeFolder, registered_by: record.registered.by.name, ...where }
  const refusal = amendRefusal(identity, global, record)
  if (refusal) {
    const answer = (await refusal.json()) as Record<string, unknown>
    return noStore({ ...answer, mode: "amend", existing }, 403)
  }
  const expectedGiven = body.expected_revision !== undefined && body.expected_revision !== null && body.expected_revision !== ""
  const expected = Number(body.expected_revision)
  if (!dryRun && !expectedGiven) {
    return noStore(
      {
        error: "duplicate",
        mode: "amend",
        message: `Screenwalk ${record.screenwalk} is already registered: ${record.reference}, revision ${record.revision}, in ${found.episodeFolder}. Nothing written. To amend it, check this entry (dry_run: true), then send it again with expected_revision: ${record.revision} and a note saying why.`,
        existing,
      },
      409,
    )
  }
  if (expectedGiven && (!Number.isInteger(expected) || expected !== record.revision)) {
    return noStore({ error: "conflict", mode: "amend", message: `The registration changed since it was read: revision ${record.revision}, not ${String(body.expected_revision)}. Check the entry again.`, existing }, 409)
  }
  const at = new Date().toISOString()
  const by = actorOf(identity, body.agent)
  const plan = amendmentFromEntry(record, body, { by: by.name, at })
  const problems: EntryProblem[] = [...plan.problems]
  if (typeof body.episode === "string" && body.episode.trim()) {
    const named = resolveEpisodeFolder(body.episode)
    if (named !== found.episodeFolder) problems.push({ path: "episode", problem: `the walk is kept by ${found.episodeFolder}; an amendment does not move it` })
  }
  const parts = Object.keys(plan.parts)
  if (!parts.length && !plan.problems.length) problems.push({ path: "(the entry)", problem: `reads the same as revision ${record.revision} in every part it gives${plan.unchanged.length ? ` (${plan.unchanged.join(", ")})` : ""}: there is nothing to amend` })
  const note = typeof body.note === "string" ? body.note : ""
  const summary = { mode: "amend", id: record.screenwalk, reference: record.reference, episode: found.episodeFolder, revision_from: record.revision, parts, unchanged: plan.unchanged, ignored: plan.ignored, existing }
  if (problems.length) {
    return noStore({ error: "invalid", ...summary, message: `An amendment of ${record.reference} (revision ${record.revision}) is refused: ${problems.length} field${problems.length === 1 ? "" : "s"} refused, nothing written.`, problems }, 400)
  }
  try {
    const next = amendRegistration(record, { parts: plan.parts, note, by: by.name, at, expectedRevision: record.revision })
    const round = next.rounds.find((r) => r.state === "open") ?? next.rounds[next.rounds.length - 1]
    const notes = proposalNotes((round?.proposal ?? {}) as NamesProposal)
    const changes = amendmentChanges(record, next, parts)
    if (dryRun) {
      const would = bringFollowUps({ file: found.file, record: next, identity, agent: body.agent, by: "amendment", dryRun: true })
      return noStore({ dry_run: true, written: false, ...summary, revision: next.revision, changes, notes: [...notes, ...broughtWords(would, false)], followups: { would_be_born: would.born }, ...where, registration: next, brief: registrationBrief(next) })
    }
    const file = saveRegistration(found.episodeDir, next, record.revision)
    const brought = bringFollowUps({ file, record: next, identity, agent: body.agent, by: "amendment" })
    const synced = next.test ? null : syncScreenwalkRecord(found, next)
    const landing = await landRegistration([file, ...(synced ? [synced] : []), ...brought.files], `screenwalk ${next.screenwalk}: amended through the entry door by ${by.name}, revision ${next.revision} (${parts.join(", ")})`)
    schedulePublish(next, `amended through the entry door by ${by.name}, revision ${next.revision}`)
    const asked = scheduleTakeUp({ file, record: next }, brought.born)
    return noStore({ amended: true, ...summary, revision: next.revision, status: next.status, changes, notes: [...notes, ...broughtWords(brought), ...takeUpNotes(asked)], followups: { born: brought.born, ...(brought.owed ? { owed: brought.owed } : {}), ...(asked ? { take_up: asked } : {}) }, ...where, landing, registration: next })
  } catch (error) {
    if (error instanceof RegistrationError) {
      const status = error.code === "conflict" || error.code === "not_open" ? 409 : 400
      return noStore({ error: error.code, ...summary, message: error.message, ...(error.problems ? { problems: error.problems } : {}) }, status)
    }
    return registrationErrorResponse(error)
  }
}

/** The door's own description: its operations, how a caller authenticates, and every field an entry may hold. */
function entryDoor(request: Request) {
  const base = registrationAddresses(request, "x").record_url.replace(/\/x$/, "")
  return {
    door: "the screenwalk registry's entry door",
    operations: {
      create: { method: "POST", url: base, body: "the entry (fields.entry); dry_run: true checks and previews without writing", answers: "201 { created, mode: create, id, reference, revision, status, episode, notes, followups, page_url, brief_url, record_url, landing, registration }. followups.born names the follow-ups born with the registration: every segment of the follow-up and unfinished lists, as a candidate promoted from the walk's page. followups.take_up says whether the take-up model was asked about them: its answers follow within a minute, at <record_url>/followups" },
      amend_by_entry: {
        method: "POST",
        url: base,
        body: "the entry of a walk already registered, whole or in part, with note (why). dry_run: true first: it answers mode: amend, the parts that differ, revision_from and revision. Then the same entry with expected_revision: revision_from writes it.",
        answers: "200 { amended, mode: amend, revision, parts, unchanged, ignored, notes, followups, landing, registration }, followups.born naming the candidates the added segments brought; without expected_revision, 409 duplicate as before",
        who: "the person who registered the walk, or a holder of screenwalk_steward",
      },
      amend: { method: "PATCH", url: `${base}/<id>`, body: `{ expected_revision, note, …the parts to replace, each whole: ${entryDescription().amend_parts.join(", ")} }`, answers: "200 { amended, revision, brief_url, landing, registration }", who: "the person who registered the walk, or a holder of screenwalk_steward" },
      remove: { method: "DELETE", url: `${base}/<id>?expected_revision=<n>&confirm=miadi-screenwalk:<id>`, body: "none", answers: "200 { removed, reference, landing }; a test record only" },
      verify: { method: "GET", url: `${base}/<id>?format=brief`, answers: "the brief a model reads (text/markdown)" },
      transcript: {
        method: "POST",
        url: `${base}/<id>`,
        body: '{ action: "transcript", expected_revision, text, source, agent?: { name, session?, seat? } }: the video\'s transcript, kept in the walk\'s folder. source says where the words come from (the method, what it covers, its sha256). A later one becomes the current text; the earlier file stays.',
        answers: "200 { registration, summary, landing }",
        who: "by token, a holder of screenwalk_steward (a script storing a transcript a machine made, named in agent); from the page, a steward or a reviewer signed in",
      },
    },
    token: "Authorization: Bearer <token>, or the x-miadi-token header. Creating takes a person holding screenwalk_steward (Steward screenwalk registrations), held by admins and given on /admin; the factory's writer token holds it too. Amending takes the person who registered the walk, or screenwalk_steward. A token is made at /me.",
    refusals: {
      "401 no_token": "no token was sent",
      "401 invalid_token": "the token is unknown, revoked, or its person left the wheel",
      "403 forbidden": "the token's person does not hold screenwalk_steward (missing names it); for an amendment, nor registered the walk",
      "400 invalid": "the entry is refused whole; problems lists every failing field by its path",
      "409 duplicate": "the id is already registered and no expected_revision was sent; existing names the record, and the check (dry_run) prepares the amendment",
      "409 conflict": "an amendment named a revision that is no longer the record's",
      "400 invalid (mode: amend)": "an amendment is refused whole: problems lists every failing field; an entry that differs in nothing is refused too",
    },
    ...entryDescription(),
  }
}
