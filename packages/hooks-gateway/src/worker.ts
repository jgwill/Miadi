// The first-slice worker from SPEC.md: it logs received event IDs.
//
// Later workers (plan-insight dispatch, interpretation, export, partner
// delivery) plug into the same StreamPublisher seam.

import type { HookEventEnvelope } from "@miadi/hooks-core";

import type { StreamPublisher } from "./server";

export type LogWorker = {
  publisher: StreamPublisher;
  /** Event ids seen, in arrival order. */
  seen: string[];
};

export function createLogWorker(
  log: (line: string) => void = (line) => console.log(line)
): LogWorker {
  const seen: string[] = [];
  const publisher: StreamPublisher = (envelope: HookEventEnvelope) => {
    seen.push(envelope.id);
    log(
      `event ${envelope.id} ${String(envelope.canonical_event)} key=${envelope.idempotency_key}`
    );
  };
  return { publisher, seen };
}
