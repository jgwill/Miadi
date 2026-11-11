// Subscriber inboxes: each subscriber owns one folder and takes the events it subscribed to from it
// (jgwill/Miadi#995). An envelope is one file named by its idempotency key, created whole in one atomic step
// (written to a temporary file, then linked to its name), so a subscriber never reads half a file. A
// subscriber moves what it took to `done/` or `rejected/` inside its own folder.
//
// `.handed/<key>` remembers that the fact was handed to this subscriber, after the file is in place. A later
// delivery of the same fact is not handed again, even after the subscriber took the file away. A broker
// replaces this publisher later behind the same StreamPublisher seam, and no producer changes.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { HookEventEnvelope } from "@miadi/hooks-core";

import { createExclusive, LEDGER_KEY } from "./jsonl-ledger";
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
    const key = envelope.idempotency_key;
    if (!LEDGER_KEY.test(key)) throw new Error("idempotency_key holds characters an inbox file name cannot");
    for (const s of subscriptions) {
      if (!s.events.includes(String(envelope.canonical_event))) continue;
      const dir = join(root, s.name);
      const handed = join(dir, ".handed");
      mkdirSync(handed, { recursive: true, mode: 0o750 });
      if (existsSync(join(handed, key))) continue;
      // Already in the inbox (a redelivery before the subscriber took it): it stays one file.
      createExclusive(dir, `${key}.json`, `${JSON.stringify(envelope, null, 2)}\n`);
      try {
        writeFileSync(join(handed, key), `${new Date().toISOString()}\n`, { flag: "wx", mode: 0o640 });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
  };
}
