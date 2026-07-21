// POST /events — the first-slice HTTP ingress from SPEC.md.
//
// Validates the hooks-core envelope schema version, refuses duplicates without
// re-running side effects, records the ledger entry, publishes accepted events
// to the configured stream publishers, and answers with an honest receipt:
// "accepted" exactly once per idempotency key, "duplicate" with the original
// event id and the counted attempt thereafter.

import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

import { SCHEMA_VERSION, type HookEventEnvelope } from "@miadi/hooks-core";

import type { GatewayLedger } from "./ledger";
import { MemoryLedger } from "./ledger";

/** One stream destination (Redis/NATS later; the log worker today). */
export type StreamPublisher = (envelope: HookEventEnvelope) => void | Promise<void>;

export type GatewayReceipt = {
  status: "accepted" | "duplicate";
  id: string;
  idempotency_key: string;
  attempts: number;
};

export type GatewayOptions = {
  ledger?: GatewayLedger;
  publishers?: StreamPublisher[];
  now?: () => string;
};

export type Gateway = {
  server: Server;
  ledger: GatewayLedger;
};

const EVENTS_PATH = "/events";

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    request.on("data", (chunk: Buffer) => chunks.push(chunk));
    request.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    request.on("error", reject);
  });
}

function respond(response: ServerResponse, statusCode: number, body: unknown): void {
  const text = JSON.stringify(body);
  response.writeHead(statusCode, {
    "content-type": "application/json",
    "content-length": Buffer.byteLength(text)
  });
  response.end(text);
}

function envelopeProblems(value: unknown): string[] {
  const problems: string[] = [];
  if (typeof value !== "object" || value === null) {
    return ["body must be a HookEventEnvelope object"];
  }
  const envelope = value as Partial<HookEventEnvelope>;
  if (envelope.schema_version !== SCHEMA_VERSION) {
    problems.push(
      `unsupported schema_version "${String(envelope.schema_version)}" (expected "${SCHEMA_VERSION}")`
    );
  }
  if (typeof envelope.id !== "string" || envelope.id.length === 0) {
    problems.push("id is required");
  }
  if (typeof envelope.idempotency_key !== "string" || envelope.idempotency_key.length === 0) {
    problems.push("idempotency_key is required");
  }
  if (typeof envelope.canonical_event !== "string" || envelope.canonical_event.length === 0) {
    problems.push("canonical_event is required");
  }
  return problems;
}

export function createGateway(options: GatewayOptions = {}): Gateway {
  const ledger = options.ledger ?? new MemoryLedger();
  const publishers = options.publishers ?? [];
  const now = options.now ?? (() => new Date().toISOString());

  const server = createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== EVENTS_PATH) {
      respond(response, 404, { error: `only POST ${EVENTS_PATH} is served by this slice` });
      return;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(await readBody(request));
    } catch {
      respond(response, 400, { error: "body is not valid JSON" });
      return;
    }

    const problems = envelopeProblems(parsed);
    if (problems.length > 0) {
      respond(response, 422, { error: "invalid envelope", problems });
      return;
    }

    const envelope = parsed as HookEventEnvelope;
    const outcome = await ledger.record(envelope, now());
    const receipt: GatewayReceipt = {
      status: outcome.status,
      id: outcome.entry.envelope.id,
      idempotency_key: outcome.entry.envelope.idempotency_key,
      attempts: outcome.entry.attempts
    };

    if (outcome.status === "duplicate") {
      // Same key → same event: no side effects re-run, original id returned.
      respond(response, 200, receipt);
      return;
    }

    for (const publish of publishers) {
      await publish(envelope);
    }
    respond(response, 202, receipt);
  });

  return { server, ledger };
}
