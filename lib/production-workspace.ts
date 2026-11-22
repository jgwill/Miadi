/**
 * An episode's production workspace, read for the shooting page (jgwill/Miadi#1033).
 *
 * `<vessel>/workspace.json` (`miadi.production-workspace.v1`) holds the script segments in film
 * order and each clip prompt's versions (does, why, says), as Episode 578's ERD draws them
 * (Workspace, ScriptSegment, ClipPrompt, ClipPromptVersion). Episode 44's is the first, converted
 * from its hand-made timeline. The jobs and takes are not in it: the media generation door keeps
 * them beside it (lib/media-generation.ts), and this module joins the three into one view.
 *
 * Reading only. Nothing here writes, sends or freezes.
 *
 * Server only. No `@/` import and type-only sibling imports, so
 * `node --experimental-strip-types --test lib/production-workspace.test.ts` runs its tests.
 */

import fs from "node:fs"
import path from "node:path"
import { sha256Hex } from "@miadi/media-generation"
import { ELEVENLABS_IMAGE_MODELS, ELEVENLABS_MUSIC_MODELS, ELEVENLABS_MUSIC_PARAMETERS, ELEVENLABS_VIDEO_MODELS, ELEVENLABS_WEBHOOK_SECRET_ENV, ElevenLabsMediaProvider } from "@miadi/media-generation-elevenlabs"
import type { JobRecord, TakeRecord } from "./media-generation"
import type { GenerationOptions, MusicalDesire, ShootJob, ShootPrompt, ShootSegment, ShootTake, ShootVersion, ShootView, WorkspaceVersion } from "./shoot"

export const WORKSPACE_SCHEMA = "miadi.production-workspace.v1"
export const WORKSPACE_FILE = "workspace.json"

/** The same forms the media generation door accepts for a segment and a shot. */
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/
const SHOT = /^[A-Z]{1,2}$/
const TERMINAL = ["succeeded", "failed", "cancelled", "expired"]

type Rec = Record<string, unknown>
const isRec = (value: unknown): value is Rec => typeof value === "object" && value !== null && !Array.isArray(value)
const str = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

export interface WorkspacePrompt {
  prompt_id: string
  shot: string
  versions: WorkspaceVersion[]
}

export interface WorkspaceSegment {
  segment_id: string
  number: string
  film_order: number
  title: string
  field: string | null
  field_note?: string
  source_script: string | null
  status: string
  status_note?: string
  omitted: boolean
  says?: string
  prompts: WorkspacePrompt[]
}

export interface Workspace {
  schema: typeof WORKSPACE_SCHEMA
  workspace_id: string
  episode: { path: string; number: number }
  title: string | null
  state: string
  numbering_frozen_at: string | null
  derived_from: { path?: string; commit?: string; take?: string } | null
  segments: WorkspaceSegment[]
  musical_desires: MusicalDesire[]
}

export type WorkspaceRead = { file: "absent" } | { file: "invalid"; problems: string[] } | { file: "ok"; workspace: Workspace }

/** The text the door sends for a version: its `text`, or does, why and says as paragraphs, in that order. */
export function composePromptText(version: Pick<WorkspaceVersion, "does" | "why" | "says" | "text">): string {
  if (typeof version.text === "string" && version.text.length > 0) return version.text
  return [str(version.does), str(version.why), str(version.says)].filter(Boolean).join("\n\n")
}

// ---------------------------------------------------------------------------
// Reading workspace.json

function parseVersion(raw: unknown, at: string, problems: string[]): WorkspaceVersion | null {
  if (!isRec(raw)) {
    problems.push(`${at}: a version is an object`)
    return null
  }
  const version = raw.version
  if (!Number.isInteger(version) || (version as number) < 1) {
    problems.push(`${at}: version is an integer from 1`)
    return null
  }
  const revision_of = raw.revision_of === undefined ? null : raw.revision_of
  if (revision_of !== null && (!Number.isInteger(revision_of) || (revision_of as number) >= (version as number))) {
    problems.push(`${at}: revision_of names an earlier version`)
  }
  const written_by = str(raw.written_by)
  const written_at = str(raw.written_at)
  if (!written_by) problems.push(`${at}: written_by names who wrote it`)
  if (!written_at || Number.isNaN(new Date(written_at).getTime())) problems.push(`${at}: written_at is an ISO 8601 time`)
  const parsed: WorkspaceVersion = {
    version: version as number,
    revision_of: (revision_of as number | null) ?? null,
    ...(str(raw.does) ? { does: raw.does as string } : {}),
    ...(str(raw.why) ? { why: raw.why as string } : {}),
    ...(str(raw.says) ? { says: raw.says as string } : {}),
    ...(typeof raw.text === "string" && raw.text.length > 0 ? { text: raw.text } : {}),
    written_by: written_by ?? "unknown",
    written_at: written_at ?? "unknown",
    ...(str(raw.reason) ? { reason: raw.reason as string } : {}),
    ...(raw.superseded === true ? { superseded: true } : {}),
    ...(str(raw.source_commit) ? { source_commit: raw.source_commit as string } : {}),
  }
  if (!composePromptText(parsed)) problems.push(`${at}: a version needs text, or does, why and says`)
  return parsed
}

function parsePrompt(raw: unknown, segmentId: string, at: string, problems: string[]): WorkspacePrompt | null {
  if (!isRec(raw)) {
    problems.push(`${at}: a prompt is an object`)
    return null
  }
  const shot = str(raw.shot) ?? "A"
  if (!SHOT.test(shot)) problems.push(`${at}: shot is a capital letter, A by default`)
  const prompt_id = str(raw.prompt_id) ?? `${segmentId}/${shot}`
  if (prompt_id !== `${segmentId}/${shot}`) problems.push(`${at}: prompt_id is ${segmentId}/${shot}, the segment and the shot`)
  const versions = Array.isArray(raw.versions) ? raw.versions : []
  if (!Array.isArray(raw.versions)) problems.push(`${at}: versions is a list`)
  const parsed = versions.flatMap((v, i) => parseVersion(v, `${at}.versions[${i}]`, problems) ?? [])
  const seen = new Set<number>()
  for (const v of parsed) {
    if (seen.has(v.version)) problems.push(`${at}: version ${v.version} is written twice`)
    seen.add(v.version)
  }
  return { prompt_id, shot, versions: parsed.sort((a, b) => a.version - b.version) }
}

function parseSegment(raw: unknown, at: string, problems: string[]): WorkspaceSegment | null {
  if (!isRec(raw)) {
    problems.push(`${at}: a segment is an object`)
    return null
  }
  const segment_id = str(raw.segment_id) ?? (typeof raw.number === "string" || typeof raw.number === "number" ? String(raw.number) : undefined)
  if (!segment_id || !SEGMENT.test(segment_id)) {
    problems.push(`${at}: segment_id is a segment name such as 3 or 3A`)
    return null
  }
  const film_order = raw.film_order
  if (!Number.isInteger(film_order)) problems.push(`${at}: film_order is an integer`)
  const title = str(raw.title)
  if (!title) problems.push(`${at}: title is written`)
  const prompts = Array.isArray(raw.prompts) ? raw.prompts : []
  if (raw.prompts !== undefined && !Array.isArray(raw.prompts)) problems.push(`${at}: prompts is a list`)
  return {
    segment_id,
    number: str(typeof raw.number === "number" ? String(raw.number) : raw.number) ?? segment_id,
    film_order: Number.isInteger(film_order) ? (film_order as number) : Number.MAX_SAFE_INTEGER,
    title: title ?? segment_id,
    field: str(raw.field) ?? null,
    ...(str(raw.field_note) ? { field_note: raw.field_note as string } : {}),
    source_script: str(raw.source_script) ?? null,
    status: str(raw.status) ?? "unknown",
    ...(str(raw.status_note) ? { status_note: raw.status_note as string } : {}),
    omitted: raw.omitted === true,
    ...(str(raw.says) ? { says: raw.says as string } : {}),
    prompts: prompts.flatMap((p, i) => parsePrompt(p, segment_id, `${at}.prompts[${i}]`, problems) ?? []),
  }
}

function parseDesire(raw: unknown, at: string, problems: string[]): MusicalDesire | null {
  if (!isRec(raw) || !str(raw.desire_id) || !str(raw.label)) {
    problems.push(`${at}: a musical desire has a desire_id and a label`)
    return null
  }
  const optional = (key: string) => (str(raw[key]) ? { [key]: raw[key] as string } : {})
  return {
    desire_id: raw.desire_id as string,
    label: raw.label as string,
    after_segment_id: str(raw.after_segment_id) ?? null,
    status: str(raw.status) ?? "unknown",
    ...optional("source"),
    ...optional("composition"),
    ...optional("cue"),
    ...optional("status_note"),
    ...optional("open_question"),
  }
}

/** A workspace from its JSON, or every problem found in it. */
export function parseWorkspace(raw: unknown): { ok: true; workspace: Workspace } | { ok: false; problems: string[] } {
  if (!isRec(raw)) return { ok: false, problems: ["workspace.json is not a JSON object"] }
  const problems: string[] = []
  if (raw.schema !== WORKSPACE_SCHEMA) problems.push(`schema is ${WORKSPACE_SCHEMA}`)
  if (!Array.isArray(raw.segments)) problems.push("segments is a list")
  const segments = (Array.isArray(raw.segments) ? raw.segments : []).flatMap((s, i) => parseSegment(s, `segments[${i}]`, problems) ?? [])
  const ids = new Set<string>()
  for (const s of segments) {
    if (ids.has(s.segment_id)) problems.push(`segment ${s.segment_id} is written twice`)
    ids.add(s.segment_id)
  }
  const desires = (Array.isArray(raw.musical_desires) ? raw.musical_desires : []).flatMap((d, i) => parseDesire(d, `musical_desires[${i}]`, problems) ?? [])
  if (problems.length) return { ok: false, problems }
  const episode = isRec(raw.episode) ? raw.episode : {}
  const derived = isRec(raw.derived_from) ? raw.derived_from : null
  return {
    ok: true,
    workspace: {
      schema: WORKSPACE_SCHEMA,
      workspace_id: str(raw.workspace_id) ?? "workspace",
      episode: { path: str(episode.path) ?? "", number: Number.isInteger(episode.number) ? (episode.number as number) : 0 },
      title: str(raw.title) ?? null,
      state: str(raw.state) ?? "not ready",
      numbering_frozen_at: str(raw.numbering_frozen_at) ?? null,
      derived_from: derived ? { ...(str(derived.path) ? { path: derived.path as string } : {}), ...(str(derived.commit) ? { commit: derived.commit as string } : {}), ...(str(derived.take) ? { take: derived.take as string } : {}) } : null,
      segments: [...segments].sort((a, b) => a.film_order - b.film_order || a.number.localeCompare(b.number, undefined, { numeric: true })),
      musical_desires: desires,
    },
  }
}

/** The episode's workspace.json, read. */
export function readWorkspace(episodeDir: string): WorkspaceRead {
  let text: string
  try {
    text = fs.readFileSync(path.join(episodeDir, WORKSPACE_FILE), "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { file: "absent" }
    return { file: "invalid", problems: [`workspace.json could not be read: ${(error as Error).message}`] }
  }
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { file: "invalid", problems: ["workspace.json is not JSON"] }
  }
  const parsed = parseWorkspace(raw)
  return parsed.ok ? { file: "ok", workspace: parsed.workspace } : { file: "invalid", problems: parsed.problems }
}

// ---------------------------------------------------------------------------
// The view: workspace, jobs and takes joined

function jobOf(record: JobRecord): ShootJob {
  const { job, prompt } = record
  return {
    job_id: job.job_id,
    reference: job.reference,
    state: job.state,
    terminal: TERMINAL.includes(job.state),
    origin: job.origin,
    provider: job.provider,
    model: job.model,
    media_kind: job.media_kind,
    segment_id: job.segment_id ?? prompt?.segment_id ?? null,
    shot: job.shot ?? prompt?.shot ?? null,
    prompt_id: prompt?.prompt_id ?? "unknown",
    prompt_version: prompt?.version ?? 0,
    submitted_by: job.submitted_by,
    submitted_at: job.submitted_at,
    ended_at: job.ended_at ?? null,
    completion_via: job.completion_via ?? null,
    take: record.take,
    failure: job.failure ? { reason: job.failure.reason, ...(job.failure.message ? { message: job.failure.message } : {}) } : null,
  }
}

/** Whether `captures/<tlid>/<file>` is on disk, read by listing the take's folder. */
function mediaOnDisk(episodeDir: string, mediaPath: string | null): boolean {
  const match = mediaPath ? /^captures\/(\d{12})\/([^/]+)$/.exec(mediaPath) : null
  if (!match) return false
  try {
    return fs.readdirSync(path.join(episodeDir, "captures", match[1]!)).includes(match[2]!)
  } catch {
    return false
  }
}

function takeOf(record: TakeRecord, episodeDir: string): ShootTake {
  const { take, prompt, generator, media } = record
  const media_path = take.media_path ?? media?.relativePath ?? null
  return {
    tlid: take.tlid,
    address: take.address,
    segment_id: take.segment_id ?? prompt?.segment_id ?? null,
    shot: take.shot,
    prompt_version: take.prompt_version,
    take_no: take.take_no,
    origin: typeof generator?.origin === "string" ? generator.origin : "unknown",
    provider: typeof generator?.provider === "string" ? generator.provider : "unknown",
    model: typeof generator?.model === "string" ? generator.model : "unknown",
    media_kind: take.media_kind,
    mime_type: take.mime_type,
    bytes: take.byte_length,
    media_path,
    media_present: mediaOnDisk(episodeDir, media_path),
    received_at: take.received_at,
    job_id: take.generated_by,
  }
}

export interface ShootViewInput {
  episode: ShootView["episode"]
  /** The vessel's directory, to see whether a take's media is on disk. */
  dir: string
  read: WorkspaceRead
  jobs: JobRecord[]
  takes: TakeRecord[]
  now?: Date
}

/** The workspace's segments in film order, each with its prompt versions, the jobs that sent them and the takes they returned. */
export function shootingView(input: ShootViewInput): ShootView {
  const workspace = input.read.file === "ok" ? input.read.workspace : null
  const jobs = input.jobs.map(jobOf).sort((a, b) => b.submitted_at.localeCompare(a.submitted_at))
  const takes = input.takes.map((t) => takeOf(t, input.dir)).sort((a, b) => a.tlid.localeCompare(b.tlid))
  const sentWith = new Map<string, Set<string>>()
  for (const record of input.jobs) {
    if (!record.prompt) continue
    const key = `${record.prompt.prompt_id}@${record.prompt.version}`
    sentWith.set(key, (sentWith.get(key) ?? new Set()).add(record.prompt.text_sha256))
  }
  const highestSent = (promptId: string) => Math.max(0, ...input.jobs.filter((r) => r.prompt?.prompt_id === promptId).map((r) => r.prompt.version))

  const segments: ShootSegment[] = (workspace?.segments ?? []).map((segment) => {
    const segmentJobs = jobs.filter((j) => j.segment_id === segment.segment_id)
    const segmentTakes = takes.filter((t) => t.segment_id === segment.segment_id)
    // Every shot a person might record for: the workspace's, those jobs already used, and A.
    const shots = new Map<string, WorkspacePrompt>(segment.prompts.map((p) => [p.shot, p]))
    for (const shot of [...segmentJobs.map((j) => j.shot), ...segmentTakes.map((t) => t.shot), "A"]) {
      if (shot && SHOT.test(shot) && !shots.has(shot)) shots.set(shot, { prompt_id: `${segment.segment_id}/${shot}`, shot, versions: [] })
    }
    const prompts: ShootPrompt[] = [...shots.values()]
      .sort((a, b) => a.shot.localeCompare(b.shot))
      .map((prompt) => {
        const versions: ShootVersion[] = prompt.versions.map((v) => {
          const composed = composePromptText(v)
          const hashes = sentWith.get(`${prompt.prompt_id}@${v.version}`)
          return { ...v, composed, sent: { jobs: segmentJobs.filter((j) => j.prompt_id === prompt.prompt_id && j.prompt_version === v.version).length, other_words: hashes ? [...hashes].some((h) => h !== sha256Hex(composed)) : false } }
        })
        const next_version = Math.max(0, highestSent(prompt.prompt_id), ...prompt.versions.map((v) => v.version)) + 1
        return { prompt_id: prompt.prompt_id, shot: prompt.shot, versions, next_version }
      })
    return { ...segment, prompts, takes: segmentTakes, jobs: segmentJobs }
  })

  const named = new Set(segments.map((s) => s.segment_id))
  return {
    episode: input.episode,
    workspace: {
      file: input.read.file,
      problems: input.read.file === "invalid" ? input.read.problems : [],
      workspace_id: workspace?.workspace_id ?? null,
      title: workspace?.title ?? null,
      state: workspace?.state ?? null,
      numbering_frozen_at: workspace?.numbering_frozen_at ?? null,
      derived_from: workspace?.derived_from ?? null,
    },
    segments,
    musical_desires: workspace?.musical_desires ?? [],
    unplaced: {
      takes: takes.filter((t) => !t.segment_id || !named.has(t.segment_id)),
      jobs: jobs.filter((j) => !j.segment_id || !named.has(j.segment_id)),
    },
    read_at: (input.now ?? new Date()).toISOString(),
  }
}

// ---------------------------------------------------------------------------
// What the configured provider can be asked for

/** The provider's kinds and models, whether its key and its webhook secret are set. No value is read out. */
export function generationOptions(env: NodeJS.ProcessEnv = process.env): GenerationOptions {
  const provider = new ElevenLabsMediaProvider({ env })
  const capabilities = provider.capabilities()
  const flows = (table: typeof ELEVENLABS_VIDEO_MODELS) =>
    Object.entries(table).map(([name, model]) => ({ name, takes_prompt: model.prompt, required: [...model.required], parameters: [...model.parameters] }))
  const note = (kind: string) => capabilities.kinds.find((k) => k.kind === kind)?.note
  return {
    provider: provider.name,
    configured: provider.configured(),
    webhook: Boolean(str(env[ELEVENLABS_WEBHOOK_SECRET_ENV])),
    kinds: [
      { kind: "video", models: flows(ELEVENLABS_VIDEO_MODELS), ...(note("video") ? { note: note("video") } : {}) },
      { kind: "image", models: flows(ELEVENLABS_IMAGE_MODELS), ...(note("image") ? { note: note("image") } : {}) },
      { kind: "music", models: ELEVENLABS_MUSIC_MODELS.map((name) => ({ name, takes_prompt: true, required: [], parameters: [...ELEVENLABS_MUSIC_PARAMETERS.body] })), ...(note("music") ? { note: note("music") } : {}) },
    ],
    unavailable: capabilities.unavailable.map((u) => ({ feature: u.feature, reason: u.reason })),
  }
}
