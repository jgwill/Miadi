/**
 * The screenwalk registry: every screenwalk registration the chronicle holds, read and written where each one
 * lives, `captures/screenwalk-<id>/registration.json` in its episode (the record is defined in
 * `@miadi/episodic-memory-schema`, `screenwalk-registration.ts`). Server only.
 *
 * Who may do what (`registryRights`): a steward (`screenwalk_steward`, an admin, or an agent holding the writer
 * token) registers a screenwalk, proposes its names again and marks knowledge as checked; a reviewer
 * (`screenwalk_review`, a steward who is a person, or a facilitator of a circle opened for the screenwalk's
 * episode) approves, approves with changes, rejects, and records testimony. A decision and a recording are a
 * person's, never the writer token's.
 *
 * Each change is landed in the chronicle by path, as a teaching request is (`landPaths`): committed, and pushed
 * unless `MIADI_SCREENWALK_LANDING` says otherwise (`off`: written only; `commit`: committed, not pushed).
 * Ref: jgwill/Miadi#1016.
 */

import { createHash } from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { NextResponse } from "next/server"
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity"
import { chronicleGitRoot, landPaths, observeGit, preflightChronicle, pushMain, withChronicleLock } from "@miadi/inquiry-weave"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { identityFromToken, may, presentedIdentityToken, type Identity } from "@/lib/identity"
import { wheel } from "@/lib/wheel"
import {
  RegistrationError,
  SCREENWALK_REGISTRATION_FILE,
  SCREENWALK_TESTIMONY_FOLDER,
  RELATION_WORDS,
  approvedNames,
  aspectsRepeatSegments,
  isRegistrationId,
  nameMatches,
  registrationCounts,
  uncheckedCount,
  toScreenwalkRegistration,
  type HeardName,
  type RegistrationActor,
  type RegistrationRelation,
  type ScreenwalkRegistration,
  type Testimony,
} from "@/packages/episodic-memory-schema/src/screenwalk-registration"

export const STEWARD = "screenwalk_steward"
export const REVIEWER = "screenwalk_review"

const EPISODE_NUMBER = /-episode-0*(\d+)-/

export interface FoundRegistration {
  record: ScreenwalkRegistration
  /** The episode folder's absolute path. */
  episodeDir: string
  /** The folder's name, as `record.episode` should read. */
  episodeFolder: string
  episodeNumber?: number
  /** `registration.json`'s absolute path. */
  file: string
}

export function episodeNumberOf(folder: string): number | undefined {
  const m = EPISODE_NUMBER.exec(folder)
  return m ? Number(m[1]) : undefined
}

export function screenwalkDir(episodeDir: string, id: string): string {
  return path.join(episodeDir, "captures", `screenwalk-${id}`)
}

function readOne(episodeDir: string, id: string): FoundRegistration | null {
  const file = path.join(screenwalkDir(episodeDir, id), SCREENWALK_REGISTRATION_FILE)
  let raw: unknown
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch {
    return null
  }
  const record = toScreenwalkRegistration(raw)
  if (!record) return null
  const episodeFolder = path.basename(episodeDir)
  const n = episodeNumberOf(episodeFolder)
  return { record, episodeDir, episodeFolder, ...(n !== undefined ? { episodeNumber: n } : {}), file }
}

/** Every registration in the chronicle, newest registration first. */
export function listRegistrations(root = chronicleRoot()): FoundRegistration[] {
  const out: FoundRegistration[] = []
  for (const episode of fs.readdirSync(root, { withFileTypes: true })) {
    if (!episode.isDirectory() || episode.name.startsWith(".")) continue
    const captures = path.join(root, episode.name, "captures")
    let folders: fs.Dirent[]
    try {
      folders = fs.readdirSync(captures, { withFileTypes: true })
    } catch {
      continue
    }
    for (const f of folders) {
      if (!f.isDirectory() || !f.name.startsWith("screenwalk-")) continue
      const found = readOne(path.join(root, episode.name), f.name.slice("screenwalk-".length))
      if (found) out.push(found)
    }
  }
  return out.sort((a, b) => Date.parse(b.record.registered.at) - Date.parse(a.record.registered.at))
}

export function findRegistration(id: string, root = chronicleRoot()): FoundRegistration | null {
  // A route hands its segment still percent-encoded: `miadi-screenwalk%3A2611200743-001` for the address form.
  let raw = id
  try {
    raw = decodeURIComponent(id)
  } catch {}
  const wanted = raw.trim().toLowerCase().replace(/^miadi-screenwalk:(\/\/)?/, "").replace(/^screenwalk-/, "")
  if (!isRegistrationId(wanted)) return null
  return listRegistrations(root).find((r) => r.record.screenwalk === wanted) ?? null
}

/** The episode folder a reference names: a folder name, `miadi-chronicle://<n>` or a number. */
export function resolveEpisodeFolder(ref: string, root = chronicleRoot()): string | null {
  const trimmed = ref.trim()
  const n = /^(?:miadi-chronicle:(?:\/\/)?)?0*(\d+)$/.exec(trimmed)?.[1]
  const folders = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.name.startsWith("."))
  if (n) return folders.find((d) => episodeNumberOf(d.name) === Number(n))?.name ?? null
  return folders.find((d) => d.name === trimmed)?.name ?? null
}

function writeAtomic(file: string, content: string): void {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmp, content)
  fs.renameSync(tmp, file)
}

/**
 * Write a registration, refusing when the file on disk is no longer the revision the change was made from.
 * `previous` is the revision the caller read; null for a new registration (refused when one exists).
 */
export function saveRegistration(episodeDir: string, record: ScreenwalkRegistration, previous: number | null): string {
  const file = path.join(screenwalkDir(episodeDir, record.screenwalk), SCREENWALK_REGISTRATION_FILE)
  const onDisk = readOne(episodeDir, record.screenwalk)
  if (previous === null && onDisk) throw new RegistrationError("conflict", `Screenwalk ${record.screenwalk} is already registered in this episode.`)
  if (previous !== null && onDisk?.record.revision !== previous) {
    throw new RegistrationError("conflict", `The registration changed since it was read: revision ${onDisk?.record.revision ?? "none"}, not ${previous}. Read it again.`)
  }
  writeAtomic(file, `${JSON.stringify(record, null, 2)}\n`)
  return file
}

/**
 * Keep the screenwalk record (`screenwalk.json`) beside its registration: create it when the episode has none,
 * so the room's Screenwalks card shows the video, and give it the approved safe title and title once a person
 * approved them. Every other key of an existing record is kept as written. Returns the file when it changed.
 */
export function syncScreenwalkRecord(found: Pick<FoundRegistration, "episodeDir" | "episodeFolder">, record: ScreenwalkRegistration): string | null {
  // A test record leaves no screenwalk record in its episode, whatever act runs on it: its removal leaves nothing.
  if (record.test) return null
  const file = path.join(screenwalkDir(found.episodeDir, record.screenwalk), "screenwalk.json")
  let before: string | null = null
  let current: Record<string, unknown> | null = null
  try {
    before = fs.readFileSync(file, "utf8")
    current = JSON.parse(before) as Record<string, unknown>
  } catch {}
  const approved = approvedNames(record)
  const next: Record<string, unknown> = current ?? {
    screenwalk: record.screenwalk,
    reference: record.reference,
    state: "Published",
    episode: found.episodeFolder,
    sessions: [],
    closings: [],
    transcriptions: [],
    outputs: [],
  }
  const video = { ...((next.video as Record<string, unknown> | undefined) ?? {}) }
  if (!video.url) video.url = record.video.url
  if (record.video.published_at && !video.published_at) video.published_at = record.video.published_at
  if (approved?.safe_title) video.safe_title = approved.safe_title
  if (approved?.title) video.title = approved.title
  else if (!video.title) video.title = record.video.uploaded_title
  next.video = video
  const text = `${JSON.stringify(next, null, 2)}\n`
  // Compared with the bytes read, not with `current`: `next` is that same object when the record existed.
  if (before !== null && current && `${JSON.stringify(JSON.parse(before), null, 2)}\n` === text) return null
  writeAtomic(file, text)
  return file
}

const EXT: Record<string, string> = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "m4a",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "video/webm": "webm",
  "video/mp4": "mp4",
  "video/quicktime": "mov",
}
export const MAX_TESTIMONY_BYTES = 200 * 1024 * 1024

/** The kind and extension a recording's type allows, or null when it is not a recording kept here. */
export function testimonyType(mime: string): { kind: "audio" | "video"; ext: string; mime: string } | null {
  const base = mime.split(";")[0].trim().toLowerCase()
  const ext = EXT[base]
  return ext ? { kind: base.startsWith("video/") ? "video" : "audio", ext, mime: base } : null
}

const stampOf = (at: Date) => at.toISOString().replace(/\D/g, "").slice(2, 14)
const slug = (name: string) => name.normalize("NFKD").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 40) || "person"

/** Store a recording's bytes in the screenwalk's testimony folder and describe them. The record is the caller's to update. */
export function storeTestimony(
  found: Pick<FoundRegistration, "episodeDir" | "record">,
  input: { id: string; bytes: Buffer; mime: string; by: RegistrationActor; round: number; seconds?: number; at: Date },
): Testimony {
  const type = testimonyType(input.mime)
  if (!type) throw new RegistrationError("invalid", "A recording is audio or video (webm, ogg, mp4, m4a, mp3, wav, mov).")
  if (!input.bytes.length) throw new RegistrationError("invalid", "The recording is empty.")
  if (input.bytes.length > MAX_TESTIMONY_BYTES) throw new RegistrationError("invalid", "A recording kept here is 200 MB at most.")
  const name = `${stampOf(input.at)}-${slug(input.by.name)}-${input.id.slice(0, 8)}.${type.ext}`
  const relative = `captures/screenwalk-${found.record.screenwalk}/${SCREENWALK_TESTIMONY_FOLDER}/${name}`
  const file = path.join(found.episodeDir, relative)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, input.bytes, { flag: "wx" })
  return {
    id: input.id,
    at: input.at.toISOString(),
    by: input.by,
    round: input.round,
    kind: type.kind,
    file: relative,
    mime: type.mime,
    bytes: input.bytes.length,
    sha256: createHash("sha256").update(input.bytes).digest("hex"),
    ...(input.seconds !== undefined && Number.isFinite(input.seconds) && input.seconds >= 0 ? { seconds: Math.round(input.seconds) } : {}),
  }
}

export const MAX_TRANSCRIPT_CHARS = 400_000

/** Store a transcript's text as `captures/screenwalk-<id>/transcript-<stamp>.txt`; the record is the caller's to update. */
export function storeTranscriptText(found: Pick<FoundRegistration, "episodeDir" | "record">, textIn: string, at: Date): string {
  const text = textIn.replace(/\r\n?/g, "\n").trim()
  if (!text) throw new RegistrationError("invalid", "The transcript is empty.")
  if (text.length > MAX_TRANSCRIPT_CHARS) throw new RegistrationError("invalid", "A transcript kept here is 400,000 characters at most.")
  const relative = `captures/screenwalk-${found.record.screenwalk}/transcript-${stampOf(at)}.txt`
  const file = path.join(found.episodeDir, relative)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${text}\n`, { flag: "wx" })
  return relative
}

/** The current transcript's text, or null when none is stored or its file is missing. */
export function readTranscriptText(found: Pick<FoundRegistration, "episodeDir" | "record">): string | null {
  const relative = found.record.knowledge.transcript.file
  if (!relative) return null
  const file = path.resolve(found.episodeDir, relative)
  if (!file.startsWith(path.join(found.episodeDir, "captures") + path.sep)) return null
  try {
    return fs.readFileSync(file, "utf8")
  } catch {
    return null
  }
}

export type Landing = { state: "landed" | "committed"; sha?: string } | { state: "written"; observed: string } | { state: "owed"; observed: string }

/** Commit (and push, by default) the files a change wrote, by path. Never throws: a landing that failed is owed. */
export async function landRegistration(files: string[], subject: string, body?: string): Promise<Landing> {
  const mode = (process.env.MIADI_SCREENWALK_LANDING || "push").trim().toLowerCase()
  if (mode === "off") return { state: "written", observed: "MIADI_SCREENWALK_LANDING=off: written, not committed" }
  try {
    const gitRoot = await chronicleGitRoot(chronicleRoot())
    return await withChronicleLock(gitRoot, async () => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return { state: "owed", observed: preflight.message ?? `the chronicle checkout is not ready (${preflight.code ?? preflight.branch})` } as Landing
      const result = await landPaths({
        gitRoot,
        paths: files.map((f) => path.relative(gitRoot, f)),
        subject,
        body: body ?? "A screenwalk registration: the names proposed for an uploaded screenwalk, a person's decision on them, and what the video holds (jgwill/Miadi#1016).",
        push: mode !== "commit",
      })
      if (result.commit.state === "committed" && (mode === "commit" || result.push.state === "pushed")) {
        return { state: mode === "commit" ? "committed" : "landed", ...(result.commit.sha ? { sha: result.commit.sha } : {}) } as Landing
      }
      return { state: "owed", observed: `${result.integration.state}: ${result.commit.observed}; ${result.push.observed}` } as Landing
    })
  } catch (error) {
    return { state: "owed", observed: (error as Error).message }
  }
}

export interface RegistryRights {
  steward: boolean
  reviewer: boolean
  /** True for a person (not the writer token): decisions and recordings need one. */
  person: boolean
}

/** The episode folders of the active circles this person facilitates. Empty when the wheel cannot be read. */
export async function facilitatedEpisodes(identity: Identity): Promise<Set<string>> {
  const out = new Set<string>()
  try {
    const [nodes, edges] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })])
    for (const node of nodes.items) {
      const circle = circleFromNode(node)
      if (!circle?.active || !circle.episode_path) continue
      const facilitates =
        circle.facilitator_id === identity.person.id || membersOf(circle.id, edges.items).some((m) => m.person_id === identity.person.id && m.role === "facilitator")
      if (facilitates) out.add(circle.episode_path)
    }
  } catch {}
  return out
}

/** The rights the identity holds across the registry, before any episode is named. */
export async function globalRights(identity: Identity): Promise<RegistryRights & { facilitates: Set<string> }> {
  const person = !identity.system && !identity.person.id.startsWith("system:")
  const steward = (await may(identity, STEWARD)) || identity.system === "writer"
  const reviewer = person && (steward || (await may(identity, REVIEWER)))
  const facilitates = person && !reviewer ? await facilitatedEpisodes(identity) : new Set<string>()
  return { steward, reviewer, person, facilitates }
}

/** What the identity may do with one episode's registrations: a facilitator of a circle of that episode reviews them. */
export function rightsFor(global: Awaited<ReturnType<typeof globalRights>>, episodeFolder: string): RegistryRights {
  return { steward: global.steward, reviewer: global.reviewer || global.facilitates.has(episodeFolder), person: global.person }
}

/** What the identity may do with the registrations of one episode. */
export async function registryRights(identity: Identity, episodeFolder: string): Promise<RegistryRights> {
  return rightsFor(await globalRights(identity), episodeFolder)
}

/** One registration as the dashboard's list and the registry door show it. */
export function registrationSummary(found: FoundRegistration, rights: RegistryRights) {
  const r = found.record
  const last = r.rounds[r.rounds.length - 1]
  const approved = approvedNames(r)
  // Aspects that repeat the segments are counted once, as segments (Iggy's walk, finding 14).
  const knowledge = [...r.knowledge.segments, ...(aspectsRepeatSegments(r) ? [] : r.knowledge.aspects), ...r.knowledge.sources, ...r.knowledge.questions]
  return {
    screenwalk: r.screenwalk,
    reference: r.reference,
    episode: found.episodeFolder,
    episode_number: found.episodeNumber ?? null,
    status: r.status,
    revision: r.revision,
    round: last?.round ?? 0,
    current: approved ? { safe_title: approved.safe_title, title: approved.title, description: approved.description } : (last?.proposal ?? {}),
    approved: !!approved,
    registered: r.registered,
    video: { url: r.video.url, uploaded_title: r.video.uploaded_title, duration: r.video.duration ?? null },
    transcript: r.knowledge.transcript.state,
    schema: r.schema,
    migrated: !!r.schema_history?.length,
    test: r.test === true,
    amendments: r.amendments?.length ?? 0,
    coverage: r.coverage?.level ?? null,
    detail: registrationCounts(r),
    counts: {
      segments: r.knowledge.segments.length,
      sources: r.knowledge.sources.length,
      questions: r.knowledge.questions.length,
      testimonies: r.testimonies.length,
      unverified: uncheckedCount(r),
      knowledge: knowledge.length,
    },
    rights: { steward: rights.steward, reviewer: rights.reviewer },
  }
}

export type RegistrationSummary = ReturnType<typeof registrationSummary>

/** Relations other registrations hold toward this one (`miadi-screenwalk:<id>` as their target), in their words read inward. */
export function relationsInto(all: FoundRegistration[], record: ScreenwalkRegistration): { from: string; relation: RegistrationRelation; words: string }[] {
  const out: { from: string; relation: RegistrationRelation; words: string }[] = []
  for (const other of all) {
    if (other.record.screenwalk === record.screenwalk) continue
    for (const relation of other.record.relations) {
      if (relation.target.replace(/^miadi-screenwalk:(\/\/)?/, "") === record.screenwalk) out.push({ from: other.record.screenwalk, relation, words: RELATION_WORDS[relation.kind].in })
    }
  }
  return out
}

/** A timeframe written in a relation's words: `1:05–3:10`, or one moment. */
export interface WrittenTimeframe {
  start: string
  end?: string
}

const TIME = String.raw`\d{1,2}:\d{2}(?::\d{2})?`
const TIMEFRAME = new RegExp(`(${TIME})(?:\\s*[–—-]\\s*(${TIME}))?`, "g")

/** The timeframes a relation's words name, in order, and those words with the timeframes taken out. */
export function writtenTimeframes(words: string | undefined): { timeframes: WrittenTimeframe[]; rest: string } {
  if (!words) return { timeframes: [], rest: "" }
  const timeframes: WrittenTimeframe[] = []
  for (const m of words.matchAll(TIMEFRAME)) timeframes.push({ start: m[1], ...(m[2] ? { end: m[2] } : {}) })
  const rest = words.replace(TIMEFRAME, "").replace(/^[\s.,;:–—-]+/, "").replace(/\s{2,}/g, " ").trim()
  return { timeframes, rest }
}

/** One relation a walk kept by an episode holds toward that episode, with the walk it comes from. */
export interface EpisodeRelation {
  walk: { screenwalk: string; reference: string; title: string; video_url: string; duration: string | null }
  relation: RegistrationRelation
  /** The relation's words, read from the walk: "correlates with", "reviews". */
  words: string
  /** What groups it on the episode: the label's own heading before its colon ("SharedSpark possibility"), or its kind. */
  group: string
  /** The label without that heading. */
  text: string
  timeframes: WrittenTimeframe[]
  /** The note with its timeframes taken out ("For Jerry's hunting."). */
  note: string
}

/** True when a relation's target is this episode: `miadi-chronicle://<n>` (any zeros), or the episode's folder. */
function targetsEpisode(target: string, episodeFolder: string, episodeNumber: number | undefined): boolean {
  const t = target.trim()
  if (t === episodeFolder) return true
  const n = /^miadi-chronicle:(?:\/\/)?0*(\d+)$/.exec(t)?.[1]
  return n !== undefined && episodeNumber !== undefined && Number(n) === episodeNumber
}

/**
 * The relations the walks an episode keeps hold toward that episode, read from their registrations at the time of
 * reading (Guillaume's brief of 2026-11-26): nothing is copied, so the episode's view follows each record, revision
 * by revision. A test record is left out. Ordered by walk, then as each walk lists them.
 */
export function relationsTowardEpisode(all: FoundRegistration[], episodeFolder: string): EpisodeRelation[] {
  const n = episodeNumberOf(episodeFolder)
  const out: EpisodeRelation[] = []
  for (const found of all) {
    const r = found.record
    if (found.episodeFolder !== episodeFolder || r.test) continue
    const approved = approvedNames(r)
    const last = r.rounds[r.rounds.length - 1]
    const title = approved?.title ?? last?.proposal.title ?? r.video.uploaded_title
    for (const relation of r.relations) {
      if (!targetsEpisode(relation.target, episodeFolder, n)) continue
      const heading = relation.label ? /^([^:]{3,60}):\s+([\s\S]+)$/.exec(relation.label) : null
      const fromLabel = writtenTimeframes(heading ? undefined : relation.label)
      const fromNote = writtenTimeframes(relation.note)
      out.push({
        walk: { screenwalk: r.screenwalk, reference: r.reference, title, video_url: r.video.url, duration: r.video.duration ?? null },
        relation,
        words: RELATION_WORDS[relation.kind].out,
        group: heading ? heading[1].trim() : RELATION_WORDS[relation.kind].out,
        text: heading ? heading[2].trim() : (relation.label ?? ""),
        timeframes: [...fromNote.timeframes, ...(fromNote.timeframes.length ? [] : fromLabel.timeframes)],
        note: fromNote.rest,
      })
    }
  }
  return out.sort((a, b) => a.walk.screenwalk.localeCompare(b.walk.screenwalk))
}

/** Every name as heard across the registrations given, with where it sits, for one confirmation pass. */
export function namesAcross(found: FoundRegistration[], options: { q?: string; state?: HeardName["state"] } = {}) {
  return found
    .flatMap((f) => f.record.names.map((name) => ({ screenwalk: f.record.screenwalk, episode_number: f.episodeNumber ?? null, revision: f.record.revision, name })))
    .filter((x) => (!options.q || nameMatches(x.name, options.q)) && (!options.state || x.name.state === options.state))
    .sort((a, b) => (a.name.likely ?? a.name.heard).localeCompare(b.name.likely ?? b.name.heard) || a.screenwalk.localeCompare(b.screenwalk))
}

/** The actor a request acts as: the signed-in person, or the agent the writer token names in the body. */
export function actorOf(identity: Identity, agent?: unknown): RegistrationActor {
  const a = (agent && typeof agent === "object" ? agent : {}) as Record<string, unknown>
  const named = typeof a.name === "string" && a.name.trim() ? a.name.trim().slice(0, 120) : null
  if (identity.system || identity.person.id.startsWith("system:") || named) {
    const actor: RegistrationActor = { kind: "agent", name: named ?? identity.person.name }
    if (typeof a.session === "string" && a.session.trim()) actor.session = a.session.trim().slice(0, 80)
    if (typeof a.seat === "string" && a.seat.trim()) actor.seat = a.seat.trim().slice(0, 200)
    return actor
  }
  return { kind: "person", name: identity.person.name, id: identity.person.id }
}

/** A refusal in the registry's words: a conflict or a closed round is 409, a bad input 400. */
export function registrationErrorResponse(error: unknown) {
  const headers = { "cache-control": "no-store" }
  if (error instanceof RegistrationError) {
    return NextResponse.json(
      { error: error.code, message: error.message, ...(error.problems ? { problems: error.problems } : {}) },
      { status: error.code === "conflict" || error.code === "not_open" ? 409 : 400, headers },
    )
  }
  return NextResponse.json({ error: "failed", message: error instanceof Error ? error.message : String(error) }, { status: 500, headers })
}

// ── the entry door's guard, addresses and removal ────────────────────────────────────────────────────────────────

const NO_STORE = { "cache-control": "no-store" }

/**
 * The entry door's guard (Guillaume's brief of 2026-11-22 evening, D2): a token, valid, whose person holds
 * `screenwalk_steward`, or the factory's writer token. Each refusal names what is missing. A token from the sign-in
 * cookie writes from the page only, so another site cannot write with a visitor's cookie; a script sends its token
 * in a header.
 */
export async function stewardGate(request: Request): Promise<{ identity: Identity; global: Awaited<ReturnType<typeof globalRights>>; response?: undefined } | { response: NextResponse }> {
  const gate = await identityGate(request)
  if (gate.response) return gate
  const { identity, global } = gate
  if (!global.steward) {
    return { response: NextResponse.json({ error: "forbidden", missing: STEWARD, needs: STEWARD_NEEDS, message: `${identity.person.name} does not hold screenwalk_steward (Steward screenwalk registrations). An admin gives it on /admin.` }, { status: 403, headers: NO_STORE }) }
  }
  return { identity, global }
}

const STEWARD_NEEDS = { permission: STEWARD, label: "Steward screenwalk registrations" }

/**
 * The entry door's token checks, before any right is asked: a token, valid, and a sign-in cookie only from the page
 * itself. Each refusal names what is missing. Creating then asks for `screenwalk_steward` (`stewardGate`); amending
 * asks for the registrant or a steward (`amendRefusal`).
 */
export async function identityGate(request: Request): Promise<{ identity: Identity; global: Awaited<ReturnType<typeof globalRights>>; response?: undefined } | { response: NextResponse }> {
  const token = presentedIdentityToken(request)
  const needs = STEWARD_NEEDS
  if (!token) {
    return { response: NextResponse.json({ error: "no_token", needs, message: "No token. Send a Miadi token as Authorization: Bearer <token> or in x-miadi-token, or sign in on the page; its person must hold screenwalk_steward (Steward screenwalk registrations)." }, { status: 401, headers: NO_STORE }) }
  }
  const identity = await identityFromToken(token).catch(() => null)
  if (!identity) {
    return { response: NextResponse.json({ error: "invalid_token", needs, message: "The token is not valid: it is unknown, revoked, or its person left the wheel. Make a token at /me." }, { status: 401, headers: NO_STORE }) }
  }
  const fromHeader = !!(request.headers.get("authorization") || request.headers.get("x-miadi-token"))
  if (!fromHeader) {
    const origin = request.headers.get("origin")
    const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host")
    let sameHost = false
    try {
      sameHost = !!origin && !!host && new URL(origin).host === host
    } catch {}
    if (!sameHost) return { response: NextResponse.json({ error: "forbidden", needs, message: "A sign-in cookie writes from the page only. A script sends its token as Authorization: Bearer <token> or in x-miadi-token." }, { status: 403, headers: NO_STORE }) }
  }
  return { identity, global: await globalRights(identity) }
}

/**
 * True when the identity is the person who registered the walk: the wheel id the registration recorded is theirs.
 * A walk registered by an agent the writer token named records no id, and its stewards amend it.
 */
export function isRegistrant(identity: Identity, record: ScreenwalkRegistration): boolean {
  const id = record.registered.by.id
  return !identity.system && !!id && id === identity.person.id
}

/**
 * Who amends a registered walk (Guillaume's brief of 2026-11-26): the person who registered it, or a holder of
 * `screenwalk_steward` (the factory's writer token holds it). Null when the identity may; otherwise the refusal, in words.
 * The rule reads only the wheel id on the token and the one on the record, so it holds whether a registering agent
 * signs in with a token of her own or acts inside a person's account.
 */
export function amendRefusal(identity: Identity, global: Awaited<ReturnType<typeof globalRights>>, record: ScreenwalkRegistration): NextResponse | null {
  if (global.steward || isRegistrant(identity, record)) return null
  return NextResponse.json(
    {
      error: "forbidden",
      missing: STEWARD,
      needs: { ...STEWARD_NEEDS, or: "the person who registered the walk" },
      message: `${identity.person.name} may not amend ${record.reference}: an amendment is made by the person who registered it (${record.registered.by.name}) or by a holder of screenwalk_steward (Steward screenwalk registrations), which an admin gives on /admin.`,
    },
    { status: 403, headers: NO_STORE },
  )
}

/** Where a registration is read: its page, its brief (the read door), its record, on the public front when one is named. */
export function registrationAddresses(request: Request, id: string) {
  const forwarded = request.headers.get("x-forwarded-host")
  const base = (process.env.MIADI_PUBLIC_URL || (forwarded ? `https://${forwarded}` : new URL(request.url).origin)).replace(/\/$/, "")
  const enc = encodeURIComponent(id)
  return {
    page_url: `${base}/screenwalks/${enc}`,
    brief_url: `${base}/api/screenwalks/registrations/${enc}?format=brief`,
    record_url: `${base}/api/screenwalks/registrations/${enc}`,
  }
}

/**
 * Remove a test record and everything kept with it (its folder, `captures/screenwalk-<id>/`: the registration, any
 * stored transcript), and land the removal: committed and pushed. A test record never has a screenwalk record in the
 * episode (`syncScreenwalkRecord`), so its removal leaves the episode as it was.
 */
export async function removeTestRegistration(found: FoundRegistration, subject: string): Promise<Landing> {
  if (!found.record.test) return { state: "owed", observed: "not a test record: nothing removed" }
  const dir = path.dirname(found.file)
  fs.rmSync(dir, { recursive: true, force: true })
  const mode = (process.env.MIADI_SCREENWALK_LANDING || "push").trim().toLowerCase()
  if (mode === "off") return { state: "written", observed: "MIADI_SCREENWALK_LANDING=off: removed, not committed" }
  try {
    const gitRoot = await chronicleGitRoot(chronicleRoot())
    return await withChronicleLock(gitRoot, async () => {
      const preflight = await preflightChronicle(gitRoot)
      if (!preflight.ok) return { state: "owed", observed: preflight.message ?? "the chronicle checkout is not ready" } as Landing
      const rel = path.relative(gitRoot, dir)
      const tracked = await observeGit(gitRoot, ["ls-files", "--", rel])
      if (!tracked.ok || !tracked.out.trim()) return { state: "written", observed: "nothing of it was ever committed: nothing to land" } as Landing
      const removed = await observeGit(gitRoot, ["rm", "-r", "--quiet", "--cached", "--ignore-unmatch", "--", rel])
      if (!removed.ok) return { state: "owed", observed: `git rm: ${removed.out}` } as Landing
      const committed = await observeGit(gitRoot, ["commit", "--quiet", "-m", subject, "-m", "A test record of the screenwalk registry's entry door, removed through the door (jgwill/Miadi#1016).", "--", rel])
      if (!committed.ok) return { state: "owed", observed: `git commit: ${committed.out}` } as Landing
      const sha = await observeGit(gitRoot, ["rev-parse", "--short", "HEAD"])
      if (mode === "commit") return { state: "committed", ...(sha.ok ? { sha: sha.out } : {}) } as Landing
      const push = await pushMain(gitRoot)
      return push.state === "pushed" ? ({ state: "landed", ...(sha.ok ? { sha: sha.out } : {}) } as Landing) : ({ state: "owed", observed: push.observed } as Landing)
    })
  } catch (error) {
    return { state: "owed", observed: (error as Error).message }
  }
}

/** How this server lands a registry write in the chronicle: pushed (the default), committed only, or written only. */
export function landingMode(): "push" | "commit" | "off" {
  const mode = (process.env.MIADI_SCREENWALK_LANDING || "push").trim().toLowerCase()
  return mode === "off" ? "off" : mode === "commit" ? "commit" : "push"
}
