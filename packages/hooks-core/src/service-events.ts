// Service events: facts a service announces about its own records, carried in the same envelope as agent
// and terminal events (jgwill/Miadi#995).
//
// The first service is the Miadi review service. A review exists whichever way it was made (its site, its
// API, an iOS Shortcut, the Miadi connector), and that fact is what the factory reacts to: acquiring the
// review's transcript is one reaction, others subscribe to the same fact later. So the service announces
// `review.created`, not a request for one consumer's work.
//
// The review service's webhook body is its native event. The ingress that receives it (Miadi's
// /api/factory/review-events) normalizes it here into a HookEventEnvelope, as an agent adapter normalizes
// `UserPromptSubmit` into `prompt.submit`. The envelope is recorded first, then dispatched, so a broker can
// later replace the dispatch without changing the producer. A subscriber announces its own outcome as
// another fact in the same envelope (`review.transcript.stored`, `…held`, `…failed`).
//
// Two identities are kept apart. The envelope `id` names one delivery and is new each time. The
// `idempotency_key` names the fact, from the service, the event and its subject, so a redelivery of the
// same fact is recognised and nothing runs twice. Every event about one review shares `trace_id`
// `miadi-review:<id>`.

import { createHash, randomUUID } from "node:crypto";

import { SCHEMA_VERSION, type HookEventEnvelope } from "./envelope";

export const REVIEW_SERVICE = "review-service";
/** The service that announces what became of a review's transcript. */
export const TRANSCRIPT_SERVICE = "miadi-connector";

export const REVIEW_CREATED_EVENT = "review.created" as const;
export const REVIEW_TRANSCRIPT_EVENTS = ["review.transcript.stored", "review.transcript.held", "review.transcript.failed"] as const;
export type ReviewTranscriptEvent = (typeof REVIEW_TRANSCRIPT_EVENTS)[number];
export const REVIEW_EVENTS = [REVIEW_CREATED_EVENT, ...REVIEW_TRANSCRIPT_EVENTS] as const;
export type ReviewEvent = (typeof REVIEW_EVENTS)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
/** A person's or an agent's name: letters, digits, spaces, `.`, `_`, `'`, `-`. */
const PLAIN_NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{0,39}$/u;

/** The trace every event about one review shares. */
export function reviewTraceId(reviewId: string): string {
  return `miadi-review:${reviewId.toLowerCase()}`;
}

/** The key of a fact: the same service, event and subject give the same key, whenever it is delivered. */
export function deriveServiceIdempotencyKey(parts: { service: string; event: string; subject: string }): string {
  return createHash("sha256").update([parts.service, parts.event, parts.subject].join("\n")).digest("hex");
}

export type ReviewCreatedPayload = {
  review: { id: string; version: number; video_id: string; title?: string };
  created_by: { kind: "person" | "agent"; name: string };
  created_at: string;
  /** The producer's own id for this send, kept to read its logs; not the fact's identity. */
  delivery?: string;
};

function youtubeId(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  if (VIDEO_ID.test(value)) return value;
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\.|^m\./, "");
    const id = host === "youtu.be" ? url.pathname.slice(1) : host === "youtube.com" ? (url.searchParams.get("v") ?? "") : "";
    return VIDEO_ID.test(id) ? id : undefined;
  } catch {
    return undefined;
  }
}

function isoDate(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 40) return null;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/**
 * The review service's native `review.created` body, normalized into the canonical envelope, or the reason
 * it is refused. Nothing the body carries as free text is trusted beyond a bounded title. The transport
 * (signature, freshness of `sent_at`) is the ingress's to check, not this adapter's.
 */
export function normalizeReviewServiceEvent(
  native: unknown,
  ctx: { received_at: string; captured_by?: string; delivery?: string },
): { envelope: HookEventEnvelope } | { error: string } {
  const r = native as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || Array.isArray(r)) return { error: "body must be a JSON object" };
  // An envelope the producer built with buildReviewCreatedEvent: its payload is read again as the native
  // body, and its key and trace are derived here, never taken as sent. Its id and capture time stay.
  if ("schema_version" in r) {
    if (r.schema_version !== SCHEMA_VERSION) return { error: `schema_version must be ${SCHEMA_VERSION}` };
    const source = r.source as Record<string, unknown> | undefined;
    if (r.canonical_event !== REVIEW_CREATED_EVENT || source?.kind !== "service" || source.service !== REVIEW_SERVICE) {
      return { error: `an envelope must carry ${REVIEW_CREATED_EVENT} from ${REVIEW_SERVICE}` };
    }
    const p = (r.payload ?? {}) as Record<string, unknown>;
    const again = normalizeReviewServiceEvent(
      { event: REVIEW_CREATED_EVENT, review: p.review, created_by: p.created_by, created_at: p.created_at },
      { received_at: ctx.received_at, captured_by: ctx.captured_by, delivery: ctx.delivery },
    );
    if ("error" in again) return again;
    const id = typeof r.id === "string" && UUID.test(r.id) ? r.id : again.envelope.id;
    const captured = isoDate(r.captured_at) ?? again.envelope.captured_at;
    const by = typeof r.captured_by === "string" && PLAIN_NAME.test(r.captured_by) ? r.captured_by : again.envelope.captured_by;
    return { envelope: { ...again.envelope, id, captured_at: captured, captured_by: by } };
  }
  if (r.event !== REVIEW_CREATED_EVENT) return { error: `event must be ${REVIEW_CREATED_EVENT}` };
  const review = (r.review ?? {}) as Record<string, unknown>;
  if (typeof review.id !== "string" || !UUID.test(review.id)) return { error: "review.id must be a review UUID" };
  const version = review.version ?? 1;
  if (typeof version !== "number" || !Number.isSafeInteger(version) || version < 1) return { error: "review.version must be a positive integer" };
  const video = youtubeId(review.video_id) ?? youtubeId(review.video_url);
  if (!video) return { error: "review.video_id must be a YouTube video id, or review.video_url a YouTube address" };
  const by = (r.created_by ?? {}) as Record<string, unknown>;
  const kind = by.kind === "person" || by.kind === "agent" ? by.kind : null;
  if (!kind) return { error: "created_by.kind must be person or agent" };
  const name = typeof by.name === "string" && PLAIN_NAME.test(by.name.trim()) ? by.name.trim() : null;
  if (!name) return { error: "created_by.name must be a plain name: letters, digits, spaces, . _ ' -, at most 40" };
  const created = isoDate(r.created_at);
  if (!created) return { error: "created_at must be the date the review was created" };
  const title = typeof review.title === "string" ? review.title.replace(/\s+/g, " ").trim().slice(0, 200) : "";
  const id = review.id.toLowerCase();
  const payload: ReviewCreatedPayload = {
    review: { id, version, video_id: video, ...(title ? { title } : {}) },
    created_by: { kind, name },
    created_at: created,
    ...(ctx.delivery ? { delivery: ctx.delivery } : {}),
  };
  return {
    envelope: {
      id: randomUUID(),
      schema_version: SCHEMA_VERSION,
      source: { kind: "service", service: REVIEW_SERVICE },
      native_event: REVIEW_CREATED_EVENT,
      canonical_event: REVIEW_CREATED_EVENT,
      trace_id: reviewTraceId(id),
      captured_at: ctx.received_at,
      captured_by: ctx.captured_by ?? "miadi-factory-ingress",
      payload,
      // The fact is the review's creation: one key per review, however often it is delivered.
      idempotency_key: deriveServiceIdempotencyKey({ service: REVIEW_SERVICE, event: REVIEW_CREATED_EVENT, subject: id }),
    },
  };
}

/**
 * The `review.created` envelope, built by the service that created the review (the review service installs
 * this package). It cannot build an invalid one: it throws with the reason instead. The receiving ingress
 * reads it again with normalizeReviewServiceEvent and derives the key itself.
 */
export function buildReviewCreatedEvent(input: {
  review: { id: string; version?: number; video_id?: string; video_url?: string; title?: string };
  created_by: { kind: "person" | "agent"; name: string };
  created_at: string;
  captured_at?: string;
  captured_by?: string;
}): HookEventEnvelope {
  const out = normalizeReviewServiceEvent(
    { event: REVIEW_CREATED_EVENT, review: input.review, created_by: input.created_by, created_at: input.created_at },
    { received_at: input.captured_at ?? new Date().toISOString(), captured_by: input.captured_by ?? REVIEW_SERVICE },
  );
  if ("error" in out) throw new Error(`review.created: ${out.error}`);
  return out.envelope;
}

/** A `review.created` envelope's payload, or null when the envelope is not one. */
export function reviewCreatedOf(envelope: HookEventEnvelope): ReviewCreatedPayload | null {
  const source = envelope.source;
  if (envelope.schema_version !== SCHEMA_VERSION || envelope.canonical_event !== REVIEW_CREATED_EVENT) return null;
  if (source.kind !== "service" || source.service !== REVIEW_SERVICE) return null;
  const p = envelope.payload as ReviewCreatedPayload | null;
  if (!p?.review || typeof p.review.id !== "string" || !UUID.test(p.review.id) || typeof p.review.video_id !== "string" || !VIDEO_ID.test(p.review.video_id)) return null;
  return p;
}

export type ReviewTranscriptPayload = {
  review: { id: string; video_id: string };
  /** The record that holds the work, such as the connector's `transcript_job:<uuid>`. */
  job: string;
  phase: string;
  attempts: number;
  method?: string;
  source?: string;
  language?: string;
  track?: string;
  words?: number;
  covers?: string;
  sha256?: string;
  readback_ok?: boolean;
  failure?: { code: string; owner: string; message: string; remedy: string };
  /** The idempotency key of the fact this outcome answers, when one caused it. */
  caused_by?: string;
};

/**
 * What became of a review's transcript, announced by the service that did the work. The key holds the job,
 * the outcome and what distinguishes one ending from the next (the digest stored, or the failure and the
 * attempt), so the same ending announced twice is one fact.
 */
export function buildReviewTranscriptEvent(input: {
  event: ReviewTranscriptEvent;
  payload: ReviewTranscriptPayload;
  captured_at: string;
  service?: string;
  captured_by?: string;
}): HookEventEnvelope {
  const service = input.service ?? TRANSCRIPT_SERVICE;
  const p = input.payload;
  const distinct = input.event === "review.transcript.stored" ? (p.sha256 ?? "") : `${p.failure?.code ?? p.phase}:${p.attempts}`;
  return {
    id: randomUUID(),
    schema_version: SCHEMA_VERSION,
    source: { kind: "service", service },
    native_event: input.event,
    canonical_event: input.event,
    trace_id: reviewTraceId(p.review.id),
    captured_at: input.captured_at,
    captured_by: input.captured_by ?? service,
    payload: p,
    idempotency_key: deriveServiceIdempotencyKey({ service, event: input.event, subject: `${p.review.id.toLowerCase()}:${p.job}:${distinct}` }),
  };
}
