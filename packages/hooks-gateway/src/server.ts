// POST /events — the first-slice HTTP ingress from SPEC.md.
//
// Validates the hooks-core envelope schema version, refuses duplicates without
// re-running side effects, records the ledger entry, publishes accepted events
// to the configured stream publishers, and answers with an honest receipt:
// "accepted" exactly once per idempotency key, "duplicate" with the original
// event id and the counted attempt thereafter.

import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

import type { GatewayLedger } from "./ledger";
import { MemoryLedger } from "./ledger";
import { receiveEnvelope, type GatewayReceipt, type StreamPublisher } from "./receive";

export type { GatewayReceipt, StreamPublisher } from "./receive";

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

    let received: Awaited<ReturnType<typeof receiveEnvelope>>;
    try {
      received = await receiveEnvelope(parsed, { ledger, publishers, now });
    } catch {
      // The ledger or a publisher failed. The sender delivers again, and the server goes on.
      respond(response, 500, { error: "the event was not taken whole, deliver it again" });
      return;
    }
    if ("problems" in received) {
      respond(response, 422, { error: "invalid envelope", problems: received.problems });
      return;
    }
    const receipt: GatewayReceipt = received.receipt;
    respond(response, receipt.status === "duplicate" ? 200 : 202, receipt);
  });

  return { server, ledger };
}
