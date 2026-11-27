// One delivery from platform.claude.com: verify, record, hand to subscribers (jgwill/Miadi#1108).
//
//   1. verify: the Anthropic SDK's `beta.webhooks.unwrap` checks the Standard Webhooks headers
//      (`webhook-id`, `webhook-timestamp`, `webhook-signature`) against the `whsec_` signing key and refuses a
//      delivery older than five minutes. The raw body is verified, never a re-serialized one.
//   2. record: the event becomes an `anthropic.claude-platform.<data.type>` envelope in the factory event ledger
//      (`<eventsDir>/ledger/ledger.jsonl`) before anything reacts to it. Its idempotency key is derived from
//      the event id, which every retry of the same event carries unchanged, so a retry is recorded once.
//   3. hand: each subscription that names the canonical event gets the envelope in
//      `<eventsDir>/inbox/<name>/`. No subscription exists yet: nothing processes these events.
//
// The answer is the HTTP status to send back. Any 2xx acknowledges; a 5xx makes the platform retry
// (three attempts), and a recorded event whose hand-off failed is handed on the retry.

import { randomUUID } from "node:crypto";
import path from "node:path";

import Anthropic from "@anthropic-ai/sdk";
import type { BetaWebhookEvent } from "@anthropic-ai/sdk/resources/beta/webhooks";
import { SCHEMA_VERSION, deriveServiceIdempotencyKey, type HookEventEnvelope } from "@miadi/hooks-core";
import { JsonlLedger, inboxPublisher, receiveEnvelope, type Subscription } from "@miadi/hooks-gateway";

import { claudePlatformEventInfo } from "./events";

/** Who signs the deliveries, and which of its webhook surfaces sends them: the door is `/api/webhooks/anthropic/claude-platform`. */
export const CLAUDE_PLATFORM_PROVIDER = "anthropic";
export const CLAUDE_PLATFORM_SOURCE = "claude-platform";
/**
 * The ledger name of the source and the prefix of every canonical event: the door's path below
 * `/api/webhooks`, joined by dots (rispecs/webhook-endpoints).
 */
export const CLAUDE_PLATFORM_EVENT_PREFIX = `${CLAUDE_PLATFORM_PROVIDER}.${CLAUDE_PLATFORM_SOURCE}`;
/** Who wrote the envelope. */
export const CAPTURED_BY = "miadi-claude-platform-webhooks";
/** Where the SDK reads the `whsec_` signing key by default. */
export const SIGNING_KEY_ENV = "ANTHROPIC_WEBHOOK_SIGNING_KEY";
/** Deliveries are type plus ids. Anything larger is not one. */
export const MAX_WEBHOOK_BYTES = 64 * 1024;

const NATIVE_TYPE = /^[a-z0-9_]{1,40}(\.[a-z0-9_]{1,60}){1,3}$/;

/** Verifies a raw body against its headers and returns the parsed event, or throws. */
export type Unwrap = (rawBody: string, headers: Record<string, string>) => BetaWebhookEvent;

/** The signing key from `env`, or undefined when the host has none. */
export function signingKey(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const key = env[SIGNING_KEY_ENV]?.trim();
  return key ? key : undefined;
}

/** Verification by the Anthropic SDK. The client is used for `unwrap` only and makes no API request. */
export function sdkUnwrap(key: string): Unwrap {
  const client = new Anthropic({ apiKey: null, authToken: null, webhookKey: key });
  return (rawBody, headers) => client.beta.webhooks.unwrap(rawBody, { headers, key });
}

/** The ledger envelope of a verified event. The delivery is kept whole in `payload`. */
export function toHookEnvelope(event: BetaWebhookEvent, now: Date = new Date()): HookEventEnvelope {
  const info = claudePlatformEventInfo(event.data.type);
  const resource = info?.resource ?? event.data.type.split(".")[0];
  return {
    id: randomUUID(),
    schema_version: SCHEMA_VERSION,
    source: { kind: "service", service: CLAUDE_PLATFORM_EVENT_PREFIX },
    native_event: event.data.type,
    canonical_event: `${CLAUDE_PLATFORM_EVENT_PREFIX}.${event.data.type}`,
    // Every event about one resource shares a trace: a session's idles, threads and end read as one line.
    trace_id: `${CLAUDE_PLATFORM_EVENT_PREFIX}:${resource}:${event.data.id}`,
    captured_at: now.toISOString(),
    captured_by: CAPTURED_BY,
    payload: {
      event_id: event.id,
      created_at: event.created_at,
      data: event.data,
      resource,
      final: info?.final ?? false,
      listed: Boolean(info),
    },
    idempotency_key: deriveServiceIdempotencyKey({ service: CLAUDE_PLATFORM_EVENT_PREFIX, event: event.data.type, subject: event.id }),
  };
}

function eventProblem(value: unknown): string | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "the body is not a JSON object";
  const v = value as Partial<BetaWebhookEvent>;
  if (v.type !== "event") return 'the body is not an event (type must be "event")';
  if (typeof v.id !== "string" || !v.id) return "the event has no id";
  const data = v.data as Partial<BetaWebhookEvent["data"]> | undefined;
  if (!data || typeof data !== "object") return "the event has no data";
  if (typeof data.type !== "string" || !NATIVE_TYPE.test(data.type)) return "the event's data.type is missing or not a dotted name";
  if (typeof data.id !== "string" || !data.id) return "the event's data.id is missing";
  return undefined;
}

export type ReceiveDeps = {
  unwrap: Unwrap;
  /** The factory event folder (`MIADI_EVENTS_DIR`). Never defaulted, so a test never writes the host's ledger. */
  eventsDir: string;
  /** Who takes which `anthropic.claude-platform.<type>`. Empty today. */
  subscriptions?: readonly Subscription[];
  now?: () => Date;
};

export type ReceiveAnswer = { status: number; body: Record<string, unknown> };

export async function receiveClaudePlatformWebhook(
  request: { rawBody: string; headers: Record<string, string> },
  { unwrap, eventsDir, subscriptions = [], now = () => new Date() }: ReceiveDeps,
): Promise<ReceiveAnswer> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(request.headers)) headers[name.toLowerCase()] = value;

  let event: BetaWebhookEvent;
  try {
    event = unwrap(request.rawBody, headers);
  } catch (error) {
    return { status: 401, body: { error: "unverified", message: `the delivery is unsigned, wrongly signed or stale: ${(error as Error).message}` } };
  }
  const problem = eventProblem(event);
  if (problem) return { status: 400, body: { error: "not_an_event", message: problem } };

  const at = now();
  const envelope = toHookEnvelope(event, at);
  try {
    const received = await receiveEnvelope(envelope, {
      ledger: new JsonlLedger(path.join(eventsDir, "ledger")),
      publishers: subscriptions.length ? [inboxPublisher(path.join(eventsDir, "inbox"), subscriptions)] : [],
      now: () => at.toISOString(),
    });
    if ("problems" in received) return { status: 500, body: { error: "not_recorded", message: received.problems.join("; ") } };
    const payload = envelope.payload as { resource: string; final: boolean; listed: boolean };
    return {
      status: 200,
      body: {
        state: received.receipt.status,
        event: event.data.type,
        canonical_event: envelope.canonical_event,
        event_id: event.id,
        resource: payload.resource,
        resource_id: event.data.id,
        final: payload.final,
        listed: payload.listed,
        idempotency_key: received.receipt.idempotency_key,
        attempts: received.receipt.attempts,
      },
    };
  } catch (error) {
    return { status: 500, body: { error: "not_recorded", message: `the event was not recorded or not handed on; a retry finishes it: ${(error as Error).message}` } };
  }
}
