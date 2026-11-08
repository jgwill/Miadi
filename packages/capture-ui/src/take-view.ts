/**
 * What a take looks like to the UI — a superset of the wire `TakeSummary`
 * so a raw `client.list()` answer can be shown as-is, plus the registry-side
 * facts (id, origin, duration, belonging) a host merges in when it has them.
 *
 * The components never fetch any of this. The host assembles `TakeView[]`
 * from whatever it already read — a device listing, a registry answer, both —
 * and passes it down.
 */

import type { CaptureRegistration, TakeSummary } from "@miadi/capture-client"

import { isInbox, type TakeBelonging } from "./belonging.js"

/** One take as rendered. Everything beyond `filename`/`kind` is optional. */
export interface TakeView extends TakeBelonging {
  /**
   * The registry id, when this take has one. THE ID LAW
   * (`rispecs/capture/capture-vocabulary.spec.md` §6): the id assigned at first
   * registration is permanent — assignment later is an upsert carrying this
   * original id, never a new derived one. A host that wants assignment to
   * behave must pass the id it already knows.
   */
  id?: string
  filename: string
  kind: TakeSummary["kind"]
  /** How the artifact came to exist: captured | derived | authored. */
  origin?: string
  durationSeconds?: number
  startedAt?: string
  hasTranscription?: boolean
  sizeBytes?: number
  modifiedAt?: string
  /** Playback/storage URI, when known — used verbatim in assignment upserts. */
  uri?: string
  /** Device that captured the take, when known. */
  device?: string
}

/** One episode a host offers as an assignment target. Never fetched here. */
export interface EpisodeChoice {
  /** The chronicle `episode_path` an assignment will declare. */
  path: string
  /** Copy for the option; defaults to the path itself. */
  label?: string
}

/** True when the take declares neither belonging — it lives in the inbox. */
export function isInboxTake(take: TakeView): boolean {
  return isInbox(take)
}

/**
 * Build the register() upsert that assigns a take a belonging.
 *
 * Carries the ORIGINAL `take.id` whenever one exists (the id law, §6).
 * Wire-required fields the view does not carry are filled honestly:
 * `uri` falls back to the filename, `device`/`origin`/timing fall back to
 * neutral values — a registry that already holds the take keeps its own
 * richer truth on upsert. Hosts with fuller records should override via the
 * `toRegistration` prop on {@link AssignToEpisodePicker}.
 */
export function defaultRegistrationOf(
  take: TakeView,
  belonging: TakeBelonging,
): CaptureRegistration {
  const registration: CaptureRegistration = {
    filename: take.filename,
    kind: take.kind,
    origin:
      take.origin === "captured" ||
      take.origin === "derived" ||
      take.origin === "authored"
        ? take.origin
        : "captured",
    uri: take.uri ?? take.filename,
    device: take.device ?? "unknown",
    started_at: take.startedAt ?? take.modifiedAt ?? new Date(0).toISOString(),
    duration_seconds: take.durationSeconds ?? 0,
  }
  if (take.id) registration.id = take.id
  if (belonging.episode_path) registration.episode_path = belonging.episode_path
  if (belonging.composition) registration.composition = belonging.composition
  return registration
}
