/**
 * POST /api/workflow/langfuse/webhook
 *
 * Receive Langfuse Web Callouts triggered manually from a trace, observation,
 * or session view. Langfuse waits at most five seconds, does not retry these
 * calls, and sends identifiers rather than the full object, so this boundary
 * only validates and preserves the event for later interpretation.
 *
 * Configure the callout with:
 *   URL:           ${MIADI_URL_BASE}/api/workflow/langfuse/webhook
 *   Authorization: Bearer <MIADI_API_TOKEN_WRITER>
 *
 * Contract: https://langfuse.com/docs/observability/features/web-callouts
 * Ref: jgwill/Miadi#637
 */

import { Redis } from "@upstash/redis";
import { randomUUID } from "node:crypto";
import { validateApiToken } from "@/lib/api-access";
import { trace } from "@/lib/tracer";

export const runtime = "nodejs";

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
});

const EVENT_QUEUE = "langfuse:events:queue";
const DEFAULT_EVENT_TTL_SECONDS = 604_800;
const DEFAULT_QUEUE_LENGTH = 1_000;

interface LangfuseCalloutItem {
  projectId: string;
  traceId: string | null;
  observationId: string | null;
  sessionId: string | null;
}

interface LangfuseCalloutPayload {
  version: 1;
  items: LangfuseCalloutItem[];
}

interface StoredLangfuseCallout extends LangfuseCalloutPayload {
  eventId: string;
  eventType: "langfuse.web-callout";
  source: "langfuse";
  receivedAt: string;
}

function positiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function isNullableId(value: unknown): value is string | null {
  return value === null || (typeof value === "string" && value.length > 0);
}

function isCalloutItem(value: unknown): value is LangfuseCalloutItem {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;

  const item = value as Record<string, unknown>;
  return (
    typeof item.projectId === "string" &&
    item.projectId.length > 0 &&
    isNullableId(item.traceId) &&
    isNullableId(item.observationId) &&
    isNullableId(item.sessionId)
  );
}

function isCalloutPayload(value: unknown): value is LangfuseCalloutPayload {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    return false;

  const payload = value as Record<string, unknown>;
  return (
    payload.version === 1 &&
    Array.isArray(payload.items) &&
    payload.items.length > 0 &&
    payload.items.every(isCalloutItem)
  );
}

export async function POST(request: Request) {
  if (!(await validateApiToken(request, true))) {
    return Response.json(
      {
        error: "Unauthorized",
        message: "A Miadi writer bearer token is required",
      },
      { status: 401, headers: { "WWW-Authenticate": "Bearer" } },
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return Response.json(
      {
        error: "Unsupported Media Type",
        message: "Content-Type must be application/json",
      },
      { status: 415 },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(
      { error: "Bad Request", message: "Body must be valid JSON" },
      { status: 400 },
    );
  }

  if (!isCalloutPayload(payload)) {
    return Response.json(
      {
        error: "Bad Request",
        message:
          "Expected a Langfuse Web Callout v1 payload with at least one valid item",
      },
      { status: 400 },
    );
  }

  const eventId = randomUUID();
  const eventKey = `langfuse:event:${eventId}`;
  const receivedAt = new Date().toISOString();
  const storedEvent: StoredLangfuseCallout = {
    eventId,
    eventType: "langfuse.web-callout",
    source: "langfuse",
    receivedAt,
    version: payload.version,
    items: payload.items,
  };
  const eventTtl = positiveInteger(
    process.env.LANGFUSE_EVENT_TTL,
    DEFAULT_EVENT_TTL_SECONDS,
  );
  const queueLength = positiveInteger(
    process.env.LANGFUSE_EVENT_QUEUE_LENGTH,
    DEFAULT_QUEUE_LENGTH,
  );

  try {
    const pipeline = redis.pipeline();
    pipeline.set(eventKey, storedEvent, { ex: eventTtl });
    pipeline.lpush(EVENT_QUEUE, eventKey);
    pipeline.ltrim(EVENT_QUEUE, 0, queueLength - 1);
    pipeline.expire(EVENT_QUEUE, eventTtl);
    await pipeline.exec();
  } catch (error) {
    trace("langfuse.callout.store.failed", {
      eventId,
      error: error instanceof Error ? error.message : String(error),
    });
    return Response.json(
      { error: "Failed to preserve Langfuse callout" },
      { status: 503 },
    );
  }

  trace("langfuse.callout.accepted", {
    eventId,
    itemCount: payload.items.length,
  });

  return Response.json(
    {
      received: true,
      eventId,
      eventType: storedEvent.eventType,
      itemCount: payload.items.length,
      receivedAt,
    },
    { status: 202 },
  );
}
