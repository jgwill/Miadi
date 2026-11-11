// Subscriber inboxes: each subscriber owns one folder and takes the events it subscribed to from it
// (jgwill/Miadi#995). An envelope is one file named by its idempotency key, written once; a subscriber moves
// what it took to `done/` or `rejected/` inside its own folder. A broker replaces this publisher later
// behind the same StreamPublisher seam, and no producer changes.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { HookEventEnvelope } from "@miadi/hooks-core";

import type { StreamPublisher } from "./receive";

export type Subscription = {
  /** The folder name under the inbox root: lowercase letters, digits and dashes. */
  name: string;
  /** The canonical events it takes. */
  events: readonly string[];
};

const NAME = /^[a-z0-9][a-z0-9-]{0,63}$/;

export function inboxPublisher(root: string, subscriptions: readonly Subscription[]): StreamPublisher {
  for (const s of subscriptions) if (!NAME.test(s.name)) throw new Error(`subscription name "${s.name}" must be lowercase letters, digits and dashes`);
  return (envelope: HookEventEnvelope) => {
    for (const s of subscriptions) {
      if (!s.events.includes(String(envelope.canonical_event))) continue;
      const dir = join(root, s.name);
      mkdirSync(dir, { recursive: true, mode: 0o750 });
      try {
        writeFileSync(join(dir, `${envelope.idempotency_key}.json`), `${JSON.stringify(envelope, null, 2)}\n`, { flag: "wx", mode: 0o640 });
      } catch (error) {
        // Already handed to this subscriber (a redelivery after a crash): it is not handed twice.
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
  };
}
