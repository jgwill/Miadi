import {
  EXPRESSIVE_TAKE_EVENT_SCHEMA,
  EXPRESSIVE_TAKE_SCHEMA,
  type CreateExpressiveTakeInput,
  type ExpressiveFailure,
  type ExpressiveReference,
  type ExpressiveTakeEvent,
  type ExpressiveTakeManifest,
  type ExpressiveTakeStatus,
  type ExpressiveTakeTransition,
  type ExpressiveTimebase,
  type TimelineGuide,
} from "./types.js"
import {
  ExpressiveTakeValidationError,
  parseExpressiveTake,
  parseExpressiveTakeEvent,
} from "./validate.js"

const NEXT: Record<ExpressiveTakeStatus, readonly ExpressiveTakeStatus[]> = {
  started: ["completed", "held", "failed"],
  completed: ["held", "linked", "failed"],
  held: ["started", "completed", "failed"],
  linked: [],
  failed: [],
}

export class ExpressiveTakeTransitionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "ExpressiveTakeTransitionError"
  }
}

export function createExpressiveTake(
  input: CreateExpressiveTakeInput,
): ExpressiveTakeManifest {
  return parseExpressiveTake({
    schema: EXPRESSIVE_TAKE_SCHEMA,
    id: input.id,
    revision: 1,
    status: "started",
    episodeRef: input.episodeRef,
    deviceProfileRef: input.deviceProfileRef,
    consentRef: input.consentRef,
    custodyRef: input.custodyRef,
    timebase: input.timebase,
    ...(input.markers === undefined ? {} : { markers: input.markers }),
    channels: input.channels,
    updatedAt: input.at,
  })
}

export function transitionExpressiveTake(
  current: ExpressiveTakeManifest,
  transition: ExpressiveTakeTransition,
): ExpressiveTakeManifest {
  const manifest = parseExpressiveTake(current)
  if (transition.status === manifest.status) {
    if (
      transition.at === manifest.updatedAt &&
      transition.channels === undefined &&
      transition.timebase === undefined &&
      transition.compositionRef === undefined &&
      transition.timelineGuides === undefined &&
      transition.failure === undefined
    ) {
      return manifest
    }
    throw new ExpressiveTakeTransitionError(
      `Take ${manifest.id} is already ${manifest.status}; an idempotent repeat may not change it.`,
    )
  }
  if (!NEXT[manifest.status].includes(transition.status)) {
    throw new ExpressiveTakeTransitionError(
      `Take ${manifest.id} cannot move from ${manifest.status} to ${transition.status}.`,
    )
  }
  if (Date.parse(transition.at) < Date.parse(manifest.updatedAt)) {
    throw new ExpressiveTakeTransitionError(
      `Take ${manifest.id} cannot move backward in time.`,
    )
  }

  const next: Record<string, unknown> = {
    ...manifest,
    revision: manifest.revision + 1,
    status: transition.status,
    channels: transition.channels ?? manifest.channels,
    timebase: transition.timebase ?? manifest.timebase,
    updatedAt: transition.at,
  }
  delete next.compositionRef
  delete next.timelineGuides
  delete next.failure
  if (transition.compositionRef !== undefined) {
    next.compositionRef = transition.compositionRef
  } else if (manifest.compositionRef !== undefined) {
    next.compositionRef = manifest.compositionRef
  }
  if (transition.timelineGuides !== undefined) {
    next.timelineGuides = transition.timelineGuides
  }
  if (transition.failure !== undefined) next.failure = transition.failure
  return parseExpressiveTake(next)
}

export function completeExpressiveTake(
  manifest: ExpressiveTakeManifest,
  input: {
    at: string
    timebase: ExpressiveTimebase
    channels?: ExpressiveTakeManifest["channels"]
  },
): ExpressiveTakeManifest {
  return transitionExpressiveTake(manifest, {
    status: "completed",
    at: input.at,
    timebase: input.timebase,
    ...(input.channels === undefined ? {} : { channels: input.channels }),
  })
}

export function holdExpressiveTake(
  manifest: ExpressiveTakeManifest,
  at: string,
): ExpressiveTakeManifest {
  return transitionExpressiveTake(manifest, { status: "held", at })
}

export function failExpressiveTake(
  manifest: ExpressiveTakeManifest,
  at: string,
  failure: ExpressiveFailure,
): ExpressiveTakeManifest {
  return transitionExpressiveTake(manifest, { status: "failed", at, failure })
}

export function linkExpressiveTake(
  manifest: ExpressiveTakeManifest,
  input: {
    at: string
    compositionRef: ExpressiveReference
    timelineGuides: TimelineGuide[]
  },
): ExpressiveTakeManifest {
  return transitionExpressiveTake(manifest, {
    status: "linked",
    at: input.at,
    compositionRef: input.compositionRef,
    timelineGuides: input.timelineGuides,
  })
}

export function toExpressiveTakeEvent(
  value: ExpressiveTakeManifest,
): ExpressiveTakeEvent {
  const manifest = parseExpressiveTake(value)
  return {
    schema: EXPRESSIVE_TAKE_EVENT_SCHEMA,
    eventId: `${manifest.id}:r${manifest.revision}:${manifest.status}`,
    type: `miadi.expressive-take.${manifest.status}`,
    takeId: manifest.id,
    revision: manifest.revision,
    at: manifest.updatedAt,
    manifest,
  }
}

export function replayExpressiveTake(
  values: readonly ExpressiveTakeEvent[],
): ExpressiveTakeManifest {
  if (values.length === 0) {
    throw new ExpressiveTakeValidationError("events: expected at least one event")
  }
  const byId = new Map<string, ExpressiveTakeEvent>()
  for (const value of values) {
    const event = parseExpressiveTakeEvent(value)
    const previous = byId.get(event.eventId)
    if (previous !== undefined) {
      if (JSON.stringify(previous) !== JSON.stringify(event)) {
        throw new ExpressiveTakeValidationError(
          `events: conflicting duplicate ${event.eventId}`,
        )
      }
      continue
    }
    byId.set(event.eventId, event)
  }
  const events = [...byId.values()].sort((a, b) => a.revision - b.revision)
  const takeId = events[0]?.takeId
  if (events.some((event) => event.takeId !== takeId)) {
    throw new ExpressiveTakeValidationError("events: more than one take id")
  }
  if (events[0]?.revision !== 1 || events[0]?.manifest.status !== "started") {
    throw new ExpressiveTakeValidationError(
      "events: replay begins with revision 1 in the started state",
    )
  }
  for (let index = 1; index < events.length; index += 1) {
    const previous = events[index - 1]!
    const event = events[index]!
    if (event.revision !== previous.revision + 1) {
      throw new ExpressiveTakeValidationError(
        `events: expected revision ${previous.revision + 1}`,
      )
    }
    if (!NEXT[previous.manifest.status].includes(event.manifest.status)) {
      throw new ExpressiveTakeValidationError(
        `events: invalid transition ${previous.manifest.status} to ${event.manifest.status}`,
      )
    }
  }
  return events.at(-1)!.manifest
}
