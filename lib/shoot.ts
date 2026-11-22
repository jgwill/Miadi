/**
 * The shooting page's shared shapes and its one gate (jgwill/Miadi#1033, jgwill/Miadi#1036).
 *
 * Client safe: no node import. The server builds a ShootView from an episode's workspace.json,
 * its jobs and its takes (lib/production-workspace.ts); the page renders it and sends requests to
 * the media generation door (`/api/media-generation/jobs`).
 *
 * A generation is paid. `sendGeneration` sends nothing unless the person confirmed that it is
 * paid for exactly the request they reviewed: a request changed after the confirmation is a new
 * request, and the confirmation does not carry over to it.
 */

export const JOBS_URL = "/api/media-generation/jobs"
export const TERMINAL_STATES = ["succeeded", "failed", "cancelled", "expired"] as const
export type MediaKind = "video" | "image" | "music"

export function isTerminalState(state: string): boolean {
  return (TERMINAL_STATES as readonly string[]).includes(state)
}

// ---------------------------------------------------------------------------
// The view

/** One clip prompt version as workspace.json writes it. */
export interface WorkspaceVersion {
  version: number
  revision_of: number | null
  does?: string
  why?: string
  says?: string
  /** The exact text to send, when it is not does, why and says in that order. */
  text?: string
  written_by: string
  written_at: string
  reason?: string
  superseded?: boolean
  source_commit?: string
}

export interface ShootVersion extends WorkspaceVersion {
  /** The text the door sends for this version. */
  composed: string
  /** Jobs that already sent this version, and whether one sent it with other words (the door then refuses it). */
  sent: { jobs: number; other_words: boolean }
}

export interface ShootPrompt {
  prompt_id: string
  shot: string
  versions: ShootVersion[]
  /** The first version number no workspace version and no job uses. */
  next_version: number
}

export interface ShootTake {
  tlid: string
  address: string
  segment_id: string | null
  shot: string
  prompt_version: number
  take_no: number
  /** How the job came to be: `api` (generated here) or `manual` (made by hand, uploaded). */
  origin: string
  provider: string
  model: string
  media_kind: string
  mime_type: string
  bytes: number
  media_path: string | null
  /** Whether the media file is on this host's disk. */
  media_present: boolean
  received_at: string
  job_id: string
}

export interface ShootJob {
  job_id: string
  reference: string
  state: string
  terminal: boolean
  origin: string
  provider: string
  model: string
  media_kind: string
  segment_id: string | null
  shot: string | null
  prompt_id: string
  prompt_version: number
  submitted_by: string
  submitted_at: string
  ended_at: string | null
  completion_via: string | null
  take: string | null
  failure: { reason: string; message?: string } | null
}

export interface ShootSegment {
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
  prompts: ShootPrompt[]
  takes: ShootTake[]
  jobs: ShootJob[]
}

export interface MusicalDesire {
  desire_id: string
  label: string
  after_segment_id: string | null
  source?: string
  composition?: string
  cue?: string
  status: string
  status_note?: string
  open_question?: string
}

export interface ShootView {
  episode: { path: string; number: number; title: string; address: string }
  workspace: {
    /** `absent`: the episode has no workspace.json. `invalid`: it has one that does not read. */
    file: "ok" | "absent" | "invalid"
    problems: string[]
    workspace_id: string | null
    title: string | null
    state: string | null
    numbering_frozen_at: string | null
    derived_from: { path?: string; commit?: string; take?: string } | null
  }
  segments: ShootSegment[]
  musical_desires: MusicalDesire[]
  /** Takes and jobs whose segment the workspace does not name. */
  unplaced: { takes: ShootTake[]; jobs: ShootJob[] }
  read_at: string
}

export interface ModelOption {
  name: string
  /** False for a model that animates an image with audio and is sent no prompt text. */
  takes_prompt: boolean
  required: string[]
  parameters: string[]
}

export interface GenerationOptions {
  provider: string
  /** The provider's key is set on this host. */
  configured: boolean
  /** The webhook secret is set, so a job completes by webhook. */
  webhook: boolean
  kinds: { kind: MediaKind; models: ModelOption[]; note?: string }[]
  unavailable: { feature: string; reason: string }[]
}

// ---------------------------------------------------------------------------
// The prompt a request carries

const trimmed = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)

function promptBody(version: WorkspaceVersion): Record<string, unknown> {
  return {
    version: version.version,
    revision_of: version.revision_of,
    ...(trimmed(version.does) ? { does: version.does } : {}),
    ...(trimmed(version.why) ? { why: version.why } : {}),
    ...(trimmed(version.says) ? { says: version.says } : {}),
    ...(typeof version.text === "string" && version.text.length > 0 ? { text: version.text } : {}),
    written_by: version.written_by,
    written_at: version.written_at,
    ...(trimmed(version.reason) ? { reason: version.reason } : {}),
  }
}

/** A JSON object typed into a field, or why it is not one. Empty is `{}`. */
export function parseParameters(raw: string): { ok: true; value: Record<string, unknown> } | { ok: false; error: string } {
  if (!raw.trim()) return { ok: true, value: {} }
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { ok: false, error: "Parameters are not JSON." }
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) return { ok: false, error: "Parameters are a JSON object, such as {\"duration_secs\": 8}." }
  return { ok: true, value: value as Record<string, unknown> }
}

// ---------------------------------------------------------------------------
// A paid generation: prepare, confirm, send

export interface GenerationDraft {
  episode: number
  segment_id: string
  shot: string
  /** The version to send, with the text the server composed for it. */
  version: ShootVersion | null
  kind: MediaKind
  model: string
  parameters: string
}

export interface PreparedGeneration {
  /** The JSON body that will be sent, whole. */
  body: Record<string, unknown>
  /** The body as text: what the person reviewed. A confirmation names it. */
  digest: string
  /** The words the door sends for the version. */
  text: string
}

export interface Confirmation {
  /** The person ticked "this is paid". */
  paid: boolean
  /** The digest of the request they reviewed when they ticked it. */
  reviewed: string | null
}

export function prepareGeneration(draft: GenerationDraft): { ok: true; prepared: PreparedGeneration } | { ok: false; error: string } {
  if (!draft.version) return { ok: false, error: "This segment has no written clip prompt version to send." }
  const text = draft.version.composed
  if (!text) return { ok: false, error: `Version ${draft.version.version} has no words to send.` }
  if (draft.version.sent.other_words) {
    return { ok: false, error: `Version ${draft.version.version} was already sent with other words, so the door refuses it. Write the change as version ${draft.version.version + 1} in workspace.json.` }
  }
  if (!trimmed(draft.model)) return { ok: false, error: "Choose a model." }
  const parameters = parseParameters(draft.parameters)
  if (!parameters.ok) return parameters
  const body = {
    episode: draft.episode,
    segment: draft.segment_id,
    shot: draft.shot,
    kind: draft.kind,
    model: draft.model.trim(),
    parameters: parameters.value,
    prompt: promptBody(draft.version),
  }
  return { ok: true, prepared: { body, digest: JSON.stringify(body), text } }
}

/** Why this confirmation does not allow sending this request, or null when it does. */
export function confirmationProblem(prepared: PreparedGeneration | null, confirmation: Confirmation): string | null {
  if (!prepared) return "Review the request first."
  if (confirmation.paid !== true) return "Confirm that this generation is paid before it is sent."
  if (confirmation.reviewed !== prepared.digest) return "The request changed after it was confirmed. Review it and confirm again."
  return null
}

export type SendOutcome = { sent: false; error: string } | { sent: true; status: number; body: Record<string, unknown> }

/** POST the prepared request to the door, only when the confirmation allows it. */
export async function sendGeneration(prepared: PreparedGeneration | null, confirmation: Confirmation, fetchImpl: (url: string, init: RequestInit) => Promise<Response>): Promise<SendOutcome> {
  const problem = confirmationProblem(prepared, confirmation)
  if (problem) return { sent: false, error: problem }
  const response = await fetchImpl(JOBS_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: prepared!.digest,
  })
  const body = (await response.json().catch(() => ({}))) as Record<string, unknown>
  return { sent: true, status: response.status, body }
}

// ---------------------------------------------------------------------------
// A clip made by hand

export interface ManualDraft {
  episode: number
  segment_id: string
  shot: string
  kind: MediaKind
  /** The workspace version the clip was made from, or null when its words were not copied. */
  version: WorkspaceVersion | null
  /** The version number recorded for a clip whose words were not copied. */
  unknown_version: number
  platform: string
  model: string
  ended_at: string
  note: string
}

/** The `request` field of the multipart upload. Fields nobody filled in are left out, and the door records them as unknown. */
export function manualRequest(draft: ManualDraft): Record<string, unknown> {
  const prompt = draft.version ? promptBody(draft.version) : { version: draft.unknown_version, revision_of: null }
  return {
    episode: draft.episode,
    segment: draft.segment_id,
    shot: draft.shot,
    kind: draft.kind,
    origin: "manual",
    prompt,
    ...(trimmed(draft.platform) ? { platform: draft.platform.trim() } : {}),
    ...(trimmed(draft.model) ? { model: draft.model.trim() } : {}),
    ...(trimmed(draft.ended_at) ? { ended_at: draft.ended_at.trim() } : {}),
    ...(trimmed(draft.note) ? { note: draft.note.trim() } : {}),
  }
}

/** Where a job's state is read. `askProvider` adds `poll=1`, which needs a writer token in a header. */
export function jobUrl(jobId: string, askProvider: boolean): string {
  return `${JOBS_URL}/${encodeURIComponent(jobId)}${askProvider ? "?poll=1" : ""}`
}

/** A take's media, served by byte range from the episode's files. */
export function takeMediaUrl(episodePath: string, mediaPath: string): string {
  return `/api/chronicle/episodes/${encodeURIComponent(episodePath)}/files/${mediaPath.split("/").map(encodeURIComponent).join("/")}`
}
