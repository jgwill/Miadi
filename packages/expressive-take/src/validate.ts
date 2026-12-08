import {
  EXPRESSIVE_REFERENCE_KINDS,
  EXPRESSIVE_TAKE_EVENT_SCHEMA,
  EXPRESSIVE_TAKE_SCHEMA,
  EXPRESSIVE_TAKE_STATUSES,
  type ExpressiveChannel,
  type ExpressiveFailure,
  type ExpressiveMarkers,
  type ExpressiveRate,
  type ExpressiveReference,
  type ExpressiveReferenceKind,
  type ExpressiveTakeEvent,
  type ExpressiveTakeManifest,
  type ExpressiveTimebase,
  type TimelineGuide,
} from "./types.js"

const IDENTIFIER = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/
const SHA256 = /^[a-f0-9]{64}$/
const REFERENCE_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/
const FORBIDDEN_EMBEDDED_KEYS = new Set([
  "base64",
  "buffer",
  "content",
  "mediabytes",
  "participantwords",
  "payload",
  "rawmedia",
  "transcript",
  "utterance",
])

export class ExpressiveTakeValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ExpressiveTakeValidationError"
  }
}

function fail(path: string, message: string): never {
  throw new ExpressiveTakeValidationError(`${path}: ${message}`)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype
  )
}

function record(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) fail(path, "expected a plain object")
  return value
}

function exactKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  path: string,
): void {
  const known = new Set(allowed)
  for (const key of Object.keys(value)) {
    if (!known.has(key)) fail(`${path}.${key}`, "unknown field")
  }
}

function string(value: unknown, path: string): string {
  if (typeof value !== "string" || value.length === 0) {
    fail(path, "expected a non-empty string")
  }
  return value
}

function identifier(value: unknown, path: string): string {
  const found = string(value, path)
  if (!IDENTIFIER.test(found)) {
    fail(path, "expected a portable identifier")
  }
  return found
}

function timestamp(value: unknown, path: string): string {
  const found = string(value, path)
  if (!Number.isFinite(Date.parse(found))) fail(path, "expected an ISO timestamp")
  return found
}

function finiteNumber(value: unknown, path: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    fail(path, "expected a finite number")
  }
  return value
}

function nonNegative(value: unknown, path: string): number {
  const found = finiteNumber(value, path)
  if (found < 0) fail(path, "expected a non-negative number")
  return found
}

function positive(value: unknown, path: string): number {
  const found = finiteNumber(value, path)
  if (found <= 0) fail(path, "expected a positive number")
  return found
}

function optional<T>(
  value: unknown,
  parse: (value: unknown, path: string) => T,
  path: string,
): T | undefined {
  return value === undefined ? undefined : parse(value, path)
}

function assertNoEmbeddedPayload(value: unknown, path = "manifest"): void {
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) {
    fail(path, "embedded byte payloads are not allowed")
  }
  if (typeof value === "string") {
    if (/^(?:data|blob|file):/i.test(value)) {
      fail(path, "embedded or local-file URLs are not allowed")
    }
    return
  }
  if (Array.isArray(value)) {
    value.forEach((entry, index) =>
      assertNoEmbeddedPayload(entry, `${path}[${index}]`),
    )
    return
  }
  if (value !== null && typeof value === "object") {
    for (const [key, entry] of Object.entries(value)) {
      const normalized = key.replace(/[-_]/g, "").toLowerCase()
      if (FORBIDDEN_EMBEDDED_KEYS.has(normalized)) {
        fail(`${path}.${key}`, "embedded media or participant words are not allowed")
      }
      assertNoEmbeddedPayload(entry, `${path}.${key}`)
    }
  }
}

function assertSafeRef(value: string, path: string): void {
  if (value.length > 512 || /[\u0000-\u001f\u007f]/.test(value)) {
    fail(path, "reference is not portable")
  }
  if (
    value.startsWith("/") ||
    value.startsWith("\\") ||
    /^[A-Za-z]:[\\/]/.test(value)
  ) {
    fail(path, "absolute filesystem paths are not allowed")
  }
  if (value.split(/[\\/]/).includes("..")) {
    fail(path, "path traversal is not allowed")
  }
  if (/^(?:data|blob|file):/i.test(value)) {
    fail(path, "embedded or local-file URLs are not allowed")
  }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:\/\/[^/@]+@/.test(value)) {
    fail(path, "references may not contain user credentials")
  }
  if (/(?:^|[?&#])(?:token|api[_-]?key|secret|password|authorization)=/i.test(value)) {
    fail(path, "references may not contain secrets")
  }
  if (!REFERENCE_SCHEME.test(value) && !IDENTIFIER.test(value)) {
    fail(path, "expected an opaque id or portable scheme reference")
  }
}

export function parseReference(
  value: unknown,
  path: string,
  expectedKind?: ExpressiveReferenceKind,
): ExpressiveReference {
  const found = record(value, path)
  exactKeys(found, ["kind", "ref", "sha256"], path)
  const kind = string(found.kind, `${path}.kind`)
  if (!EXPRESSIVE_REFERENCE_KINDS.includes(kind as ExpressiveReferenceKind)) {
    fail(`${path}.kind`, "unknown reference kind")
  }
  if (expectedKind !== undefined && kind !== expectedKind) {
    fail(`${path}.kind`, `expected ${expectedKind}`)
  }
  const ref = string(found.ref, `${path}.ref`)
  assertSafeRef(ref, `${path}.ref`)
  const sha256 = optional(found.sha256, string, `${path}.sha256`)
  if (sha256 !== undefined && !SHA256.test(sha256)) {
    fail(`${path}.sha256`, "expected a lowercase sha256 digest")
  }
  return {
    kind: kind as ExpressiveReferenceKind,
    ref,
    ...(sha256 === undefined ? {} : { sha256 }),
  }
}

function parseRate(value: unknown, path: string): ExpressiveRate {
  const found = record(value, path)
  exactKeys(found, ["requestedHz", "observedHz"], path)
  const requestedHz = optional(
    found.requestedHz,
    positive,
    `${path}.requestedHz`,
  )
  const observedHz = optional(found.observedHz, nonNegative, `${path}.observedHz`)
  return {
    ...(requestedHz === undefined ? {} : { requestedHz }),
    ...(observedHz === undefined ? {} : { observedHz }),
  }
}

function parseChannel(value: unknown, path: string): ExpressiveChannel {
  const found = record(value, path)
  exactKeys(found, ["id", "kind", "state", "refs", "rate", "issueCodes"], path)
  const id = identifier(found.id, `${path}.id`)
  const kind = identifier(found.kind, `${path}.kind`)
  const state = string(found.state, `${path}.state`)
  if (!["complete", "partial", "missing", "failed"].includes(state)) {
    fail(`${path}.state`, "unknown channel state")
  }
  if (!Array.isArray(found.refs) || found.refs.length === 0) {
    fail(`${path}.refs`, "expected at least one reference")
  }
  const refs = found.refs.map((entry, index) =>
    parseReference(entry, `${path}.refs[${index}]`),
  )
  const allowedKinds = new Set([
    "artifact",
    "device-receipt",
    "movement-score",
    "take",
  ])
  for (const ref of refs) {
    if (!allowedKinds.has(ref.kind)) {
      fail(`${path}.refs`, `channel reference kind ${ref.kind} is not allowed`)
    }
  }
  const refKeys = refs.map((ref) => `${ref.kind}:${ref.ref}`)
  if (new Set(refKeys).size !== refKeys.length) {
    fail(`${path}.refs`, "duplicate reference")
  }
  const rate = optional(found.rate, parseRate, `${path}.rate`)
  let issueCodes: string[] | undefined
  if (found.issueCodes !== undefined) {
    if (!Array.isArray(found.issueCodes)) {
      fail(`${path}.issueCodes`, "expected an array")
    }
    issueCodes = found.issueCodes.map((entry, index) =>
      identifier(entry, `${path}.issueCodes[${index}]`),
    )
  }
  return {
    id,
    kind,
    state: state as ExpressiveChannel["state"],
    refs,
    ...(rate === undefined ? {} : { rate }),
    ...(issueCodes === undefined ? {} : { issueCodes }),
  }
}

function parseTimebase(value: unknown, path: string): ExpressiveTimebase {
  const found = record(value, path)
  exactKeys(
    found,
    [
      "kind",
      "clockRef",
      "startedAt",
      "endedAt",
      "requestedRateHz",
      "observedRateHz",
      "driftMs",
    ],
    path,
  )
  const kind = string(found.kind, `${path}.kind`)
  if (!["wall", "monotonic", "timecode", "hybrid"].includes(kind)) {
    fail(`${path}.kind`, "unknown timebase kind")
  }
  const clockRef = parseReference(found.clockRef, `${path}.clockRef`, "clock")
  const startedAt = timestamp(found.startedAt, `${path}.startedAt`)
  const endedAt = optional(found.endedAt, timestamp, `${path}.endedAt`)
  if (endedAt !== undefined && Date.parse(endedAt) < Date.parse(startedAt)) {
    fail(`${path}.endedAt`, "cannot precede startedAt")
  }
  const requestedRateHz = optional(
    found.requestedRateHz,
    positive,
    `${path}.requestedRateHz`,
  )
  const observedRateHz = optional(
    found.observedRateHz,
    nonNegative,
    `${path}.observedRateHz`,
  )
  const driftMs = optional(found.driftMs, finiteNumber, `${path}.driftMs`)
  return {
    kind: kind as ExpressiveTimebase["kind"],
    clockRef,
    startedAt,
    ...(endedAt === undefined ? {} : { endedAt }),
    ...(requestedRateHz === undefined ? {} : { requestedRateHz }),
    ...(observedRateHz === undefined ? {} : { observedRateHz }),
    ...(driftMs === undefined ? {} : { driftMs }),
  }
}

function parseMarkers(value: unknown, path: string): ExpressiveMarkers {
  const found = record(value, path)
  exactKeys(found, ["scene", "cue", "slate"], path)
  const scene = optional(found.scene, identifier, `${path}.scene`)
  const cue = optional(found.cue, identifier, `${path}.cue`)
  const slate = optional(found.slate, identifier, `${path}.slate`)
  return {
    ...(scene === undefined ? {} : { scene }),
    ...(cue === undefined ? {} : { cue }),
    ...(slate === undefined ? {} : { slate }),
  }
}

function parseTimelineGuide(value: unknown, path: string): TimelineGuide {
  const found = record(value, path)
  exactKeys(
    found,
    ["id", "timelineRef", "startSeconds", "durationSeconds", "track"],
    path,
  )
  const id = identifier(found.id, `${path}.id`)
  const timelineRef = parseReference(
    found.timelineRef,
    `${path}.timelineRef`,
    "timeline",
  )
  const startSeconds = nonNegative(found.startSeconds, `${path}.startSeconds`)
  const durationSeconds = optional(
    found.durationSeconds,
    positive,
    `${path}.durationSeconds`,
  )
  const track = optional(found.track, identifier, `${path}.track`)
  return {
    id,
    timelineRef,
    startSeconds,
    ...(durationSeconds === undefined ? {} : { durationSeconds }),
    ...(track === undefined ? {} : { track }),
  }
}

function parseFailure(value: unknown, path: string): ExpressiveFailure {
  const found = record(value, path)
  exactKeys(found, ["code", "detailRef"], path)
  const code = identifier(found.code, `${path}.code`)
  const detailRef = optional(
    found.detailRef,
    (entry, entryPath) => parseReference(entry, entryPath, "device-receipt"),
    `${path}.detailRef`,
  )
  return {
    code,
    ...(detailRef === undefined ? {} : { detailRef }),
  }
}

export function parseExpressiveTake(value: unknown): ExpressiveTakeManifest {
  assertNoEmbeddedPayload(value)
  const found = record(value, "manifest")
  exactKeys(
    found,
    [
      "schema",
      "id",
      "revision",
      "status",
      "episodeRef",
      "deviceProfileRef",
      "consentRef",
      "custodyRef",
      "timebase",
      "markers",
      "channels",
      "compositionRef",
      "timelineGuides",
      "failure",
      "updatedAt",
    ],
    "manifest",
  )
  if (found.schema !== EXPRESSIVE_TAKE_SCHEMA) {
    fail("manifest.schema", `expected ${EXPRESSIVE_TAKE_SCHEMA}`)
  }
  const id = identifier(found.id, "manifest.id")
  const revision = finiteNumber(found.revision, "manifest.revision")
  if (!Number.isInteger(revision) || revision < 1) {
    fail("manifest.revision", "expected a positive integer")
  }
  const status = string(found.status, "manifest.status")
  if (!EXPRESSIVE_TAKE_STATUSES.includes(status as ExpressiveTakeManifest["status"])) {
    fail("manifest.status", "unknown lifecycle status")
  }
  const episodeRef = parseReference(found.episodeRef, "manifest.episodeRef", "episode")
  const deviceProfileRef = parseReference(
    found.deviceProfileRef,
    "manifest.deviceProfileRef",
    "device-profile",
  )
  const consentRef = parseReference(found.consentRef, "manifest.consentRef", "consent")
  const custodyRef = parseReference(found.custodyRef, "manifest.custodyRef", "custody")
  const timebase = parseTimebase(found.timebase, "manifest.timebase")
  const markers = optional(found.markers, parseMarkers, "manifest.markers")
  if (!Array.isArray(found.channels) || found.channels.length === 0) {
    fail("manifest.channels", "expected at least one channel")
  }
  const channels = found.channels.map((entry, index) =>
    parseChannel(entry, `manifest.channels[${index}]`),
  )
  if (new Set(channels.map((channel) => channel.id)).size !== channels.length) {
    fail("manifest.channels", "channel ids must be unique")
  }
  const compositionRef = optional(
    found.compositionRef,
    (entry, entryPath) => parseReference(entry, entryPath, "composition"),
    "manifest.compositionRef",
  )
  let timelineGuides: TimelineGuide[] | undefined
  if (found.timelineGuides !== undefined) {
    if (!Array.isArray(found.timelineGuides) || found.timelineGuides.length === 0) {
      fail("manifest.timelineGuides", "expected a non-empty array")
    }
    timelineGuides = found.timelineGuides.map((entry, index) =>
      parseTimelineGuide(entry, `manifest.timelineGuides[${index}]`),
    )
    if (
      new Set(timelineGuides.map((guide) => guide.id)).size !==
      timelineGuides.length
    ) {
      fail("manifest.timelineGuides", "guide ids must be unique")
    }
  }
  const failure = optional(found.failure, parseFailure, "manifest.failure")
  const updatedAt = timestamp(found.updatedAt, "manifest.updatedAt")
  if (Date.parse(updatedAt) < Date.parse(timebase.startedAt)) {
    fail("manifest.updatedAt", "cannot precede timebase.startedAt")
  }
  if (
    timebase.endedAt !== undefined &&
    Date.parse(updatedAt) < Date.parse(timebase.endedAt)
  ) {
    fail("manifest.updatedAt", "cannot precede timebase.endedAt")
  }

  if (status === "started" && timebase.endedAt !== undefined) {
    fail("manifest.timebase.endedAt", "started takes have not ended")
  }

  if (status === "completed" || status === "linked") {
    if (timebase.endedAt === undefined) {
      fail("manifest.timebase.endedAt", `${status} takes need an end time`)
    }
    if (!channels.some((channel) => ["complete", "partial"].includes(channel.state))) {
      fail("manifest.channels", `${status} takes need a usable channel`)
    }
  }
  if (status === "linked") {
    if (compositionRef === undefined) {
      fail("manifest.compositionRef", "linked takes need a composition reference")
    }
    if (timelineGuides === undefined) {
      fail("manifest.timelineGuides", "linked takes need a timeline guide")
    }
  } else {
    if (compositionRef !== undefined) {
      fail("manifest.compositionRef", "composition references belong to the linked state")
    }
    if (timelineGuides !== undefined) {
      fail("manifest.timelineGuides", "timeline guides belong to the linked state")
    }
  }
  if (status === "failed") {
    if (failure === undefined) fail("manifest.failure", "failed takes need a failure code")
  } else if (failure !== undefined) {
    fail("manifest.failure", "failure details belong to the failed state")
  }

  return {
    schema: EXPRESSIVE_TAKE_SCHEMA,
    id,
    revision,
    status: status as ExpressiveTakeManifest["status"],
    episodeRef,
    deviceProfileRef,
    consentRef,
    custodyRef,
    timebase,
    ...(markers === undefined ? {} : { markers }),
    channels,
    ...(compositionRef === undefined ? {} : { compositionRef }),
    ...(timelineGuides === undefined ? {} : { timelineGuides }),
    ...(failure === undefined ? {} : { failure }),
    updatedAt,
  }
}

export function parseExpressiveTakeEvent(value: unknown): ExpressiveTakeEvent {
  assertNoEmbeddedPayload(value, "event")
  const found = record(value, "event")
  exactKeys(
    found,
    ["schema", "eventId", "type", "takeId", "revision", "at", "manifest"],
    "event",
  )
  if (found.schema !== EXPRESSIVE_TAKE_EVENT_SCHEMA) {
    fail("event.schema", `expected ${EXPRESSIVE_TAKE_EVENT_SCHEMA}`)
  }
  const manifest = parseExpressiveTake(found.manifest)
  const eventId = string(found.eventId, "event.eventId")
  const type = string(found.type, "event.type")
  const takeId = identifier(found.takeId, "event.takeId")
  const revision = finiteNumber(found.revision, "event.revision")
  const at = timestamp(found.at, "event.at")
  const expectedId = `${manifest.id}:r${manifest.revision}:${manifest.status}`
  if (eventId !== expectedId) fail("event.eventId", `expected ${expectedId}`)
  if (type !== `miadi.expressive-take.${manifest.status}`) {
    fail("event.type", "does not match manifest status")
  }
  if (takeId !== manifest.id) fail("event.takeId", "does not match manifest id")
  if (revision !== manifest.revision) {
    fail("event.revision", "does not match manifest revision")
  }
  if (at !== manifest.updatedAt) fail("event.at", "does not match manifest updatedAt")
  return {
    schema: EXPRESSIVE_TAKE_EVENT_SCHEMA,
    eventId,
    type: type as ExpressiveTakeEvent["type"],
    takeId,
    revision,
    at,
    manifest,
  }
}
