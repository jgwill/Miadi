export const EXPRESSIVE_TAKE_SCHEMA = "miadi.expressive-take.v1" as const
export const EXPRESSIVE_TAKE_EVENT_SCHEMA =
  "miadi.expressive-take.event.v1" as const

export const EXPRESSIVE_TAKE_STATUSES = [
  "started",
  "completed",
  "held",
  "linked",
  "failed",
] as const

export type ExpressiveTakeStatus = (typeof EXPRESSIVE_TAKE_STATUSES)[number]

export const EXPRESSIVE_REFERENCE_KINDS = [
  "artifact",
  "clock",
  "composition",
  "consent",
  "custody",
  "device-profile",
  "device-receipt",
  "episode",
  "movement-score",
  "take",
  "timeline",
] as const

export type ExpressiveReferenceKind =
  (typeof EXPRESSIVE_REFERENCE_KINDS)[number]

export interface ExpressiveReference {
  kind: ExpressiveReferenceKind
  /** Portable or opaque identity. Never a filesystem path or embedded payload. */
  ref: string
  /** Digest of the referred bytes or descriptor, when the producer measured one. */
  sha256?: string
}

export interface ExpressiveRate {
  requestedHz?: number
  observedHz?: number
}

export type ExpressiveChannelState =
  | "complete"
  | "partial"
  | "missing"
  | "failed"

export interface ExpressiveChannel {
  id: string
  kind: string
  state: ExpressiveChannelState
  /** Existing take, movement-score, artifact, or local device receipt identities. */
  refs: ExpressiveReference[]
  rate?: ExpressiveRate
  /** Machine-readable reasons such as `sensor-disconnected`; never participant words. */
  issueCodes?: string[]
}

export interface ExpressiveTimebase {
  kind: "wall" | "monotonic" | "timecode" | "hybrid"
  clockRef: ExpressiveReference
  startedAt: string
  endedAt?: string
  requestedRateHz?: number
  observedRateHz?: number
  /** Observed end-to-end clock displacement; it may be negative. */
  driftMs?: number
}

export interface ExpressiveMarkers {
  scene?: string
  cue?: string
  slate?: string
}

export interface TimelineGuide {
  id: string
  timelineRef: ExpressiveReference
  startSeconds: number
  durationSeconds?: number
  track?: string
}

export interface ExpressiveFailure {
  code: string
  detailRef?: ExpressiveReference
}

export interface ExpressiveTakeManifest {
  schema: typeof EXPRESSIVE_TAKE_SCHEMA
  id: string
  revision: number
  status: ExpressiveTakeStatus
  episodeRef: ExpressiveReference
  deviceProfileRef: ExpressiveReference
  consentRef: ExpressiveReference
  custodyRef: ExpressiveReference
  timebase: ExpressiveTimebase
  markers?: ExpressiveMarkers
  channels: ExpressiveChannel[]
  compositionRef?: ExpressiveReference
  timelineGuides?: TimelineGuide[]
  failure?: ExpressiveFailure
  updatedAt: string
}

export interface CreateExpressiveTakeInput {
  id: string
  episodeRef: ExpressiveReference
  deviceProfileRef: ExpressiveReference
  consentRef: ExpressiveReference
  custodyRef: ExpressiveReference
  timebase: ExpressiveTimebase
  markers?: ExpressiveMarkers
  channels: ExpressiveChannel[]
  at: string
}

export interface ExpressiveTakeTransition {
  status: ExpressiveTakeStatus
  at: string
  channels?: ExpressiveChannel[]
  timebase?: ExpressiveTimebase
  compositionRef?: ExpressiveReference
  timelineGuides?: TimelineGuide[]
  failure?: ExpressiveFailure
}

export interface ExpressiveTakeEvent {
  schema: typeof EXPRESSIVE_TAKE_EVENT_SCHEMA
  eventId: string
  type: `miadi.expressive-take.${ExpressiveTakeStatus}`
  takeId: string
  revision: number
  at: string
  manifest: ExpressiveTakeManifest
}
