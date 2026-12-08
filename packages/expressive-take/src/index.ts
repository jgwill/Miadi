/**
 * A thin receipt adapter for embodied performance captures.
 *
 * The adapter carries existing identities and measured facts. It records no
 * media, transcribes no participant, revises no composition, and chooses no
 * film placement. Those acts remain with the capture, composition and editing
 * surfaces and with the people who hold their decisions.
 *
 * @packageDocumentation
 */

export {
  EXPRESSIVE_REFERENCE_KINDS,
  EXPRESSIVE_TAKE_EVENT_SCHEMA,
  EXPRESSIVE_TAKE_SCHEMA,
  EXPRESSIVE_TAKE_STATUSES,
  type CreateExpressiveTakeInput,
  type ExpressiveChannel,
  type ExpressiveChannelState,
  type ExpressiveFailure,
  type ExpressiveMarkers,
  type ExpressiveRate,
  type ExpressiveReference,
  type ExpressiveReferenceKind,
  type ExpressiveTakeEvent,
  type ExpressiveTakeManifest,
  type ExpressiveTakeStatus,
  type ExpressiveTakeTransition,
  type ExpressiveTimebase,
  type TimelineGuide,
} from "./types.js"

export {
  ExpressiveTakeValidationError,
  parseExpressiveTake,
  parseExpressiveTakeEvent,
  parseReference,
} from "./validate.js"

export {
  ExpressiveTakeTransitionError,
  completeExpressiveTake,
  createExpressiveTake,
  failExpressiveTake,
  holdExpressiveTake,
  linkExpressiveTake,
  replayExpressiveTake,
  toExpressiveTakeEvent,
  transitionExpressiveTake,
} from "./lifecycle.js"
