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

// ── mail.received: an email arrived in a mailbox the factory reads (jgwill/Miadi#1024) ───────────────────
//
// The fact is the arrival. It carries who wrote, the subject, the ids that name the message and its thread,
// and the names of the attachments. It never carries the body: the body stays in the mailbox, and a
// subscriber that was prepared to copy it reads it there, by `uid`.
//
// Whether the sender is who the From line says is what the mailbox provider checked on arrival. The watcher
// reads it (Gmail's Authentication-Results, `skills/miadi-factory-mail/scripts/sender_auth.py`) and hands it
// over as `authentication` (jgwill/Miadi#1015). A fact without it comes from a watcher that did not check, and
// reads as not authenticated. An authenticated sender is still not an instruction: nothing may start an agent
// on this fact alone.
//
// The watcher that reads the mailbox is the producer. What it hands over is its native event, normalized
// here like the review service's body: every field is bounded, and the key and the trace are derived.

export const MAIL_SERVICE = "factory-mail";
export const MAIL_RECEIVED_EVENT = "mail.received" as const;
export const MAIL_EVENTS = [MAIL_RECEIVED_EVENT] as const;
export type MailEvent = (typeof MAIL_EVENTS)[number];

const ADDRESS = /^[^\s@<>"',;:\\()[\]]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;
/** A Message-ID as a header holds it: one token in angle brackets. */
const MESSAGE_ID = /^<[^\s<>]{1,900}>$/;
const THREAD_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_REFERENCES = 60;
const MAX_ATTACHMENTS = 50;

/** The checks that tie a message to its From domain, strongest first. */
export const MAIL_AUTHENTICATED_BY = ["dmarc", "dkim", "spf"] as const;
export type MailAuthenticatedBy = (typeof MAIL_AUTHENTICATED_BY)[number];

/** What the mailbox provider verified about the sender when the message arrived. */
export type MailAuthentication = {
  /** True only when one of the checks in `by` passed for the From domain. */
  authenticated: boolean;
  /** The strongest check that passed: DMARC, a DKIM signature of the From domain, or SPF for the From domain. */
  by?: MailAuthenticatedBy;
  /** What the provider recorded, in one line. */
  detail?: string;
  /** Reply-To, when it names another address than From. An answer goes there, so a reply is refused. */
  reply_to?: string;
};

export type MailReceivedPayload = {
  /** The mailbox the message arrived in. */
  mailbox: string;
  /** The mailbox's own number for the message, which a reader fetches it by. */
  uid: number;
  message_id?: string;
  thread: {
    /** The mailbox's own id for the conversation, when it gives one. */
    id?: string;
    in_reply_to?: string;
    /** The messages this one answers, oldest first, as its References header lists them. */
    references: string[];
  };
  from: { address: string; name?: string };
  subject: string;
  /** The date the message says it was sent. */
  sent_at?: string;
  /** File names only. The files stay in the mailbox. */
  attachments: string[];
  /** The sender check, when the watcher made it. Absent reads as not authenticated. */
  authentication?: MailAuthentication;
};

/** One line of plain text: control characters removed, spaces collapsed, cut at `max`. */
function oneLine(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function messageId(value: unknown): string | undefined {
  return typeof value === "string" && MESSAGE_ID.test(value.trim()) ? value.trim() : undefined;
}

/** The trace every event about one conversation shares: the thread when the mailbox names it, else its first message. */
export function mailTraceId(parts: { thread_id?: string; root?: string }): string {
  if (parts.thread_id) return `mail-thread:${parts.thread_id}`;
  return `mail-message:${createHash("sha256").update(parts.root ?? "").digest("hex").slice(0, 32)}`;
}

/** The watcher's sender check, bounded. A pass that names no known check reads as not authenticated. */
function mailAuthentication(value: unknown, from: string): MailAuthentication | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const v = value as Record<string, unknown>;
  const by = MAIL_AUTHENTICATED_BY.find((check) => check === v.by);
  const authenticated = v.authenticated === true && by !== undefined;
  const detail = oneLine(v.detail, 300);
  const replyTo = typeof v.reply_to === "string" ? v.reply_to.trim().toLowerCase() : "";
  return {
    authenticated,
    ...(authenticated ? { by } : {}),
    ...(detail ? { detail } : {}),
    ...(ADDRESS.test(replyTo) && replyTo !== from ? { reply_to: replyTo } : {}),
  };
}

/**
 * A watcher's native `mail.received`, normalized into the canonical envelope, or the reason it is refused.
 * A body, if the watcher sent one, is dropped: the payload is built from the named fields only.
 */
export function normalizeMailEvent(
  native: unknown,
  ctx: { received_at: string; captured_by?: string },
): { envelope: HookEventEnvelope } | { error: string } {
  const r = native as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || Array.isArray(r)) return { error: "the event must be a JSON object" };
  if (r.event !== MAIL_RECEIVED_EVENT) return { error: `event must be ${MAIL_RECEIVED_EVENT}` };
  const mailbox = typeof r.mailbox === "string" ? r.mailbox.trim().toLowerCase() : "";
  if (!ADDRESS.test(mailbox)) return { error: "mailbox must be the address of the mailbox the message arrived in" };
  if (typeof r.uid !== "number" || !Number.isSafeInteger(r.uid) || r.uid < 1) return { error: "uid must be the mailbox's number for the message, a positive integer" };
  const from = (r.from ?? {}) as Record<string, unknown>;
  const address = typeof from.address === "string" ? from.address.trim().toLowerCase() : "";
  if (!ADDRESS.test(address)) return { error: "from.address must be the sender's address" };
  const name = oneLine(from.name, 120);
  const id = messageId(r.message_id);
  const inReplyTo = messageId(r.in_reply_to);
  const listed = (Array.isArray(r.references) ? r.references : []).flatMap((v) => messageId(v) ?? []);
  // A long thread keeps its first message and its most recent ones.
  const references = listed.length > MAX_REFERENCES ? [listed[0], ...listed.slice(-(MAX_REFERENCES - 1))] : listed;
  const threadId = typeof r.thread_id === "string" && THREAD_ID.test(r.thread_id) ? r.thread_id : undefined;
  const sent = isoDate(r.sent_at);
  const attachments = [
    ...new Set(
      (Array.isArray(r.attachments) ? r.attachments : [])
        .map((v) => oneLine(typeof v === "string" ? v.split(/[\\/]/).pop() : "", 200))
        .filter((v) => v && v !== "." && v !== ".."),
    ),
  ].slice(0, MAX_ATTACHMENTS);
  const authentication = mailAuthentication(r.authentication, address);
  const payload: MailReceivedPayload = {
    mailbox,
    uid: r.uid,
    ...(id ? { message_id: id } : {}),
    thread: { ...(threadId ? { id: threadId } : {}), ...(inReplyTo ? { in_reply_to: inReplyTo } : {}), references },
    from: { address, ...(name ? { name } : {}) },
    subject: oneLine(r.subject, 300),
    ...(sent ? { sent_at: sent } : {}),
    attachments,
    ...(authentication ? { authentication } : {}),
  };
  return {
    envelope: {
      id: randomUUID(),
      schema_version: SCHEMA_VERSION,
      source: { kind: "service", service: MAIL_SERVICE },
      native_event: MAIL_RECEIVED_EVENT,
      canonical_event: MAIL_RECEIVED_EVENT,
      trace_id: mailTraceId({ thread_id: threadId, root: references[0] ?? inReplyTo ?? id ?? `${mailbox}:${r.uid}` }),
      captured_at: ctx.received_at,
      captured_by: ctx.captured_by ?? MAIL_SERVICE,
      payload,
      // The fact is one message in one mailbox: the mailbox's number for it, with the id the message gives itself.
      idempotency_key: deriveServiceIdempotencyKey({ service: MAIL_SERVICE, event: MAIL_RECEIVED_EVENT, subject: `${mailbox}:${r.uid}:${id ?? ""}` }),
    },
  };
}

/** The `mail.received` envelope, built by the watcher. It throws with the reason instead of building an invalid one. */
export function buildMailReceivedEvent(input: {
  mailbox: string;
  uid: number;
  message_id?: string;
  in_reply_to?: string;
  references?: string[];
  thread_id?: string;
  from: { address: string; name?: string };
  subject?: string;
  sent_at?: string;
  attachments?: string[];
  authentication?: MailAuthentication;
  captured_at?: string;
  captured_by?: string;
}): HookEventEnvelope {
  const { captured_at, captured_by, ...native } = input;
  const out = normalizeMailEvent({ event: MAIL_RECEIVED_EVENT, ...native }, { received_at: captured_at ?? new Date().toISOString(), captured_by });
  if ("error" in out) throw new Error(`mail.received: ${out.error}`);
  return out.envelope;
}

/** A `mail.received` envelope's payload, or null when the envelope is not one. */
export function mailReceivedOf(envelope: HookEventEnvelope): MailReceivedPayload | null {
  const source = envelope.source;
  if (envelope.schema_version !== SCHEMA_VERSION || envelope.canonical_event !== MAIL_RECEIVED_EVENT) return null;
  if (source.kind !== "service" || source.service !== MAIL_SERVICE) return null;
  const p = envelope.payload as MailReceivedPayload | null;
  if (!p || typeof p.mailbox !== "string" || typeof p.uid !== "number" || !Number.isSafeInteger(p.uid) || p.uid < 1) return null;
  if (!p.from || typeof p.from.address !== "string" || !ADDRESS.test(p.from.address)) return null;
  if (!p.thread || !Array.isArray(p.thread.references) || !Array.isArray(p.attachments)) return null;
  return p;
}

// ---------------------------------------------------------------------------------------------------------
// Mentorship events: a mentor seat (claude/miadi-mentorship in jgwill/miadi-orchestration-kit) watches
// another user's session on the same host and emits one CloudEvents 1.0 envelope at each step. The seat
// POSTs it to the webhook its maintainer names; Miadi's /api/mentorship/events receives it here.
//
// The CloudEvent stays whole in the payload, bounded to the attributes the seat writes. CloudEvents makes
// `source` and `id` unique together, so they are the fact's subject: a seat that resends an event it could
// not deliver produces a duplicate, never a second fact. Every event about one mentee session shares
// `trace_id` `mentorship:session:<id>`; an event that names no session is traced to its seat.
//
// A mentee's words reach the payload only when the seat ran `mentee-watch --with-text`, which it does only
// after the mentee agreed that the webhook's owner receives them.

export const MENTORSHIP_SERVICE = "miadi-mentorship";
/** The vocabulary of claude/miadi-mentorship 0.2.0 (`mentor-event.mjs types`). */
export const MENTORSHIP_EVENTS = [
  "mentorship.opened",
  "mentee.said",
  "mentee.turn_ended",
  "mentor.supplied",
  "mentor.steer_sent",
  "mentee.feedback_written",
  "mentor.landed",
  "mentor.message_sent",
  "mentorship.step_reached",
  "mentorship.lesson_recorded"
] as const;
export type MentorshipEvent = (typeof MENTORSHIP_EVENTS)[number];
/** How far ahead of the receiving clock an event's `time` may be. A late event is accepted. */
export const MENTORSHIP_FUTURE_SKEW_SECONDS = 5 * 60;

/** The CloudEvent a mentorship fact carries as its payload. */
export type MentorshipCloudEvent = {
  specversion: "1.0";
  id: string;
  type: `miadi.${MentorshipEvent}`;
  source: string;
  subject?: string;
  time: string;
  datacontenttype: "application/json";
  data: Record<string, unknown>;
};

const CE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
// `<host>/<user>/<mentor session id>`, as mentor-event.mjs writes it.
const CE_SOURCE = /^[A-Za-z0-9._:/@+-]{1,256}$/;
const SESSION_SUBJECT = /^session:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function mentorshipTraceId(parts: { session?: string; source: string }): string {
  return parts.session ? `mentorship:session:${parts.session.toLowerCase()}` : `mentorship:${parts.source}`;
}

/**
 * A mentor seat's structured-mode CloudEvent, normalized into the canonical envelope, or the reason it is
 * refused. Attributes the seat does not write are dropped.
 */
export function normalizeMentorshipEvent(
  native: unknown,
  ctx: { received_at: string; captured_by?: string; now?: number },
): { envelope: HookEventEnvelope } | { error: string } {
  const r = native as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || Array.isArray(r)) return { error: "the event must be a JSON object" };
  if (r.specversion !== "1.0") return { error: "specversion must be 1.0 (a CloudEvents structured-mode body)" };
  if (typeof r.type !== "string" || !r.type.startsWith("miadi.")) return { error: "type must start with miadi." };
  const name = r.type.slice("miadi.".length);
  const event = MENTORSHIP_EVENTS.find((e) => e === name);
  if (!event) return { error: `type must be miadi. and one of: ${MENTORSHIP_EVENTS.join(", ")}` };
  if (typeof r.id !== "string" || !CE_ID.test(r.id)) return { error: "id must be 1 to 128 letters, digits or . _ : -" };
  if (typeof r.source !== "string" || !CE_SOURCE.test(r.source)) return { error: "source must name the mentor seat, <host>/<user>/<session id>" };
  if (r.subject !== undefined && (typeof r.subject !== "string" || r.subject.length > 256)) {
    return { error: "subject must be a string of at most 256 characters" };
  }
  const time = isoDate(r.time);
  if (!time) return { error: "time must be the moment the event happened" };
  const now = ctx.now ?? Date.parse(ctx.received_at);
  if (Date.parse(time) - now > MENTORSHIP_FUTURE_SKEW_SECONDS * 1000) return { error: "time is ahead of this clock by more than five minutes" };
  if (r.datacontenttype !== undefined && r.datacontenttype !== "application/json") return { error: "datacontenttype must be application/json" };
  if (r.data !== undefined && (r.data === null || typeof r.data !== "object" || Array.isArray(r.data))) return { error: "data must be a JSON object" };

  const subject = typeof r.subject === "string" ? r.subject : undefined;
  const session = subject ? SESSION_SUBJECT.exec(subject)?.[1]?.toLowerCase() : undefined;
  const payload: MentorshipCloudEvent = {
    specversion: "1.0",
    id: r.id,
    type: `miadi.${event}`,
    source: r.source,
    ...(subject ? { subject } : {}),
    time,
    datacontenttype: "application/json",
    data: (r.data ?? {}) as Record<string, unknown>
  };
  return {
    envelope: {
      id: randomUUID(),
      schema_version: SCHEMA_VERSION,
      source: { kind: "service", service: MENTORSHIP_SERVICE },
      native_event: payload.type,
      canonical_event: event,
      ...(session ? { session_id: session } : {}),
      trace_id: mentorshipTraceId({ session, source: r.source }),
      captured_at: ctx.received_at,
      captured_by: ctx.captured_by ?? "miadi-factory-ingress",
      payload,
      idempotency_key: deriveServiceIdempotencyKey({ service: MENTORSHIP_SERVICE, event, subject: `${r.source}\n${r.id}` })
    }
  };
}

/** The CloudEvent of a recorded mentorship fact, or null when the envelope is not one. */
export function mentorshipEventOf(envelope: HookEventEnvelope): MentorshipCloudEvent | null {
  if (envelope.source.kind !== "service" || envelope.source.service !== MENTORSHIP_SERVICE) return null;
  if (!MENTORSHIP_EVENTS.some((e) => e === envelope.canonical_event)) return null;
  const p = envelope.payload as MentorshipCloudEvent | null;
  if (!p || p.specversion !== "1.0" || typeof p.id !== "string" || typeof p.source !== "string") return null;
  return p;
}

// ---------------------------------------------------------------------------------------------------------
// Composition deliveries: a composer's platform hands a finished piece to an episode of another platform.
//
// The composer chooses the episode, the purpose in their own words, and the few files that deliver the
// piece (for op-021 on 2026-11-16: a README and the score video, for Episode 44's film). Their platform
// sends one CloudEvent `miadi.composition.delivered` whose data names each file by name, size and sha256,
// and the files beside it in the same multipart request. The receiving platform keeps the files only when
// every one matches what the event declares, then records this fact. The files are not in the envelope:
// `stored` says where the receiver put them.
//
// The fact's subject is the CloudEvent's `source` and `id`, so a delivery resent after a failure is the same
// fact. Every delivery for one episode shares `trace_id` `miadi-chronicle:<number>`.

export const COMPOSITION_DELIVERY_SERVICE = "composition-delivery";
export const COMPOSITION_DELIVERED_EVENT = "composition.delivered" as const;
/** At most this many files in one delivery: a delivery is the few files that carry the piece, not a folder. */
export const COMPOSITION_DELIVERY_MAX_FILES = 12;
/** The roles a delivered file can play; `other` is anything the composer chose that is none of these. */
export const COMPOSITION_FILE_ROLES = ["readme", "audio", "video", "score", "midi", "chords", "image", "other"] as const;
export type CompositionFileRole = (typeof COMPOSITION_FILE_ROLES)[number];

export type DeliveredFile = { name: string; bytes: number; sha256: string; media_type: string; role: CompositionFileRole };
export type CompositionDeliveryData = {
  /** The episode it is delivered to, by number. */
  episode: number;
  /** What the receiving episode wants it for, in the composer's words. */
  purpose: string;
  /** The composer's own words about the piece, kept verbatim and bounded. */
  words?: string;
  composition: { slug: string; title?: string; label?: string; composer?: string; person?: string };
  files: DeliveredFile[];
};
export type CompositionDeliveredPayload = {
  cloudevent: {
    specversion: "1.0";
    id: string;
    type: "miadi.composition.delivered";
    source: string;
    time: string;
    datacontenttype: "application/json";
    data: CompositionDeliveryData;
  };
  /** Where the receiving platform keeps the files, filled by the receiver. */
  stored?: string;
};

const FILE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const SHA256 = /^[0-9a-f]{64}$/;
const MEDIA_TYPE = /^[a-z]+\/[a-z0-9.+-]{1,80}$/;
const COMPOSITION_SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;
const EPISODE_REF = /^(?:miadi-chronicle:(?:\/\/)?)?(?:ep)?0*([1-9][0-9]{0,3})$/;

/** `44`, `"044"`, `"ep44"` or `"miadi-chronicle://44"` → 44. */
export function episodeNumberOf(value: unknown): number | null {
  if (typeof value === "number") return Number.isSafeInteger(value) && value > 0 && value < 10000 ? value : null;
  if (typeof value !== "string") return null;
  const m = EPISODE_REF.exec(value.trim());
  return m ? Number(m[1]) : null;
}

/** A delivery's data, checked and bounded, or the reason it is refused. */
export function compositionDeliveryDataOf(value: unknown): { data: CompositionDeliveryData } | { error: string } {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { error: "data must be a JSON object" };
  const d = value as Record<string, unknown>;
  const episode = episodeNumberOf(d.episode);
  if (!episode) return { error: "data.episode must name an episode: 44, ep44 or miadi-chronicle://44" };
  const purpose = typeof d.purpose === "string" ? d.purpose.trim() : "";
  if (!purpose || purpose.length > 2000) return { error: "data.purpose must say what the episode wants it for, at most 2000 characters" };
  if (d.words !== undefined && (typeof d.words !== "string" || d.words.length > 20000)) return { error: "data.words must be text of at most 20000 characters" };
  const c = (d.composition ?? {}) as Record<string, unknown>;
  if (typeof c.slug !== "string" || !COMPOSITION_SLUG.test(c.slug)) return { error: "data.composition.slug must be lowercase letters, digits and dashes" };
  const plain = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? oneLine(v, max) : undefined);
  const composition = {
    slug: c.slug,
    ...(plain(c.title, 200) ? { title: plain(c.title, 200) } : {}),
    ...(plain(c.label, 80) ? { label: plain(c.label, 80) } : {}),
    ...(plain(c.composer, 80) ? { composer: plain(c.composer, 80) } : {}),
    ...(plain(c.person, 80) ? { person: plain(c.person, 80) } : {})
  };
  if (!Array.isArray(d.files) || d.files.length === 0) return { error: "data.files must name at least one file" };
  if (d.files.length > COMPOSITION_DELIVERY_MAX_FILES) return { error: `data.files names at most ${COMPOSITION_DELIVERY_MAX_FILES} files` };
  const files: DeliveredFile[] = [];
  for (const raw of d.files) {
    const f = (raw ?? {}) as Record<string, unknown>;
    if (typeof f.name !== "string" || !FILE_NAME.test(f.name)) return { error: "each file needs a plain name: letters, digits, . _ -, no folder" };
    if (files.some((x) => x.name === f.name)) return { error: `the file ${f.name} is named twice` };
    if (typeof f.bytes !== "number" || !Number.isSafeInteger(f.bytes) || f.bytes < 0) return { error: `${f.name}: bytes must be its size` };
    if (typeof f.sha256 !== "string" || !SHA256.test(f.sha256)) return { error: `${f.name}: sha256 must be its lowercase hex digest` };
    const media = typeof f.media_type === "string" ? f.media_type.toLowerCase() : "application/octet-stream";
    if (!MEDIA_TYPE.test(media)) return { error: `${f.name}: media_type must be a media type` };
    const role = COMPOSITION_FILE_ROLES.find((r) => r === f.role) ?? "other";
    files.push({ name: f.name, bytes: f.bytes, sha256: f.sha256, media_type: media, role });
  }
  return {
    data: {
      episode,
      purpose,
      ...(typeof d.words === "string" && d.words.trim() ? { words: d.words } : {}),
      composition,
      files
    }
  };
}

/** A composer platform's `miadi.composition.delivered` CloudEvent, normalized, or the reason it is refused. */
export function normalizeCompositionDelivery(
  native: unknown,
  ctx: { received_at: string; captured_by?: string; now?: number; stored?: string }
): { envelope: HookEventEnvelope } | { error: string } {
  const r = native as Record<string, unknown> | null;
  if (!r || typeof r !== "object" || Array.isArray(r)) return { error: "the event must be a JSON object" };
  if (r.specversion !== "1.0") return { error: "specversion must be 1.0 (a CloudEvents structured-mode body)" };
  if (r.type !== "miadi.composition.delivered") return { error: "type must be miadi.composition.delivered" };
  if (typeof r.id !== "string" || !CE_ID.test(r.id)) return { error: "id must be 1 to 128 letters, digits or . _ : -" };
  if (typeof r.source !== "string" || !CE_SOURCE.test(r.source)) return { error: "source must name the composer's platform, <host>/<user>/<agent>" };
  const time = isoDate(r.time);
  if (!time) return { error: "time must be the moment the delivery was made" };
  const now = ctx.now ?? Date.parse(ctx.received_at);
  if (Date.parse(time) - now > MENTORSHIP_FUTURE_SKEW_SECONDS * 1000) return { error: "time is ahead of this clock by more than five minutes" };
  const checked = compositionDeliveryDataOf(r.data);
  if ("error" in checked) return checked;
  const payload: CompositionDeliveredPayload = {
    cloudevent: { specversion: "1.0", id: r.id, type: "miadi.composition.delivered", source: r.source, time, datacontenttype: "application/json", data: checked.data },
    ...(ctx.stored ? { stored: ctx.stored } : {})
  };
  return {
    envelope: {
      id: randomUUID(),
      schema_version: SCHEMA_VERSION,
      source: { kind: "service", service: COMPOSITION_DELIVERY_SERVICE },
      native_event: "miadi.composition.delivered",
      canonical_event: COMPOSITION_DELIVERED_EVENT,
      trace_id: `miadi-chronicle:${checked.data.episode}`,
      captured_at: ctx.received_at,
      captured_by: ctx.captured_by ?? "miadi-factory-ingress",
      payload,
      idempotency_key: deriveServiceIdempotencyKey({ service: COMPOSITION_DELIVERY_SERVICE, event: COMPOSITION_DELIVERED_EVENT, subject: `${r.source}\n${r.id}` })
    }
  };
}

/** The payload of a recorded delivery, or null when the envelope is not one. */
export function compositionDeliveredOf(envelope: HookEventEnvelope): CompositionDeliveredPayload | null {
  if (envelope.canonical_event !== COMPOSITION_DELIVERED_EVENT) return null;
  if (envelope.source.kind !== "service" || envelope.source.service !== COMPOSITION_DELIVERY_SERVICE) return null;
  const p = envelope.payload as CompositionDeliveredPayload | null;
  return p && p.cloudevent?.type === "miadi.composition.delivered" && Array.isArray(p.cloudevent.data?.files) ? p : null;
}
