// The subscriber: it takes each event the gateway handed to its inbox, and lets the receptions that expect
// it act (jgwill/Miadi#1024).
//
// The inbox is `<events dir>/inbox/<subscriber>/`, one file per event, written whole by
// @miadi/hooks-gateway's inboxPublisher. An event every reception has finished with, or that no reception
// expects, is moved to `done/`. A file that is not an event is moved to `rejected/`. An event whose
// reception still has a step to try again stays where it is.

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { join } from "node:path";

import { act, type Actors } from "./act";
import { eventOf, matches } from "./match";
import type { ReceptionStore } from "./store";

export type DrainResult = { taken: number; acted: number; unmatched: number; waiting: number; rejected: number };

export function subscriberInbox(env: NodeJS.ProcessEnv = process.env): string {
  return join(env.MIADI_EVENTS_DIR || "/srv/miadi/events", "inbox", env.MIADI_RECEPTIONS_SUBSCRIBER || "receptions");
}

export async function drain(opts: { inbox: string; store: ReceptionStore; actors?: Actors; log?: (line: string) => void }): Promise<DrainResult> {
  const result: DrainResult = { taken: 0, acted: 0, unmatched: 0, waiting: 0, rejected: 0 };
  if (!existsSync(opts.inbox)) return result;
  const log = opts.log ?? (() => {});
  const now = opts.actors?.now ?? (() => new Date().toISOString());
  const move = (name: string, to: "done" | "rejected") => {
    mkdirSync(join(opts.inbox, to), { recursive: true, mode: 0o700 });
    renameSync(join(opts.inbox, name), join(opts.inbox, to, name));
  };
  const names = readdirSync(opts.inbox)
    .filter((name) => name.endsWith(".json") && !name.startsWith("."))
    .map((name) => ({ name, at: statSync(join(opts.inbox, name)).mtimeMs }))
    .sort((a, b) => a.at - b.at || a.name.localeCompare(b.name));
  for (const { name } of names) {
    let event = null;
    try {
      event = eventOf(JSON.parse(readFileSync(join(opts.inbox, name), "utf8")));
    } catch {
      /* not JSON: rejected below */
    }
    if (!event) {
      move(name, "rejected");
      result.rejected += 1;
      log(`rejected ${name}: not an event`);
      continue;
    }
    result.taken += 1;
    const key = event.idempotency_key.slice(0, 12);
    const expecting = opts.store.list().filter((r) => matches(r, event));
    if (expecting.length === 0) {
      opts.store.log({ at: now(), event_key: event.idempotency_key, event: event.canonical_event, step: "unmatched" });
      move(name, "done");
      result.unmatched += 1;
      log(`${event.canonical_event} ${key}: no reception expects it`);
      continue;
    }
    let finished = true;
    for (const reception of expecting) {
      const outcome = await act(reception, event, opts.store, opts.actors);
      finished &&= outcome.done;
      log(`${event.canonical_event} ${key}: reception ${reception.id} ${outcome.done ? "acted" : "has a step to try again"} (${outcome.settled.map((s) => `${s.step}${s.ok ? "" : " failed"}`).join(", ") || "nothing new"})`);
    }
    if (finished) {
      move(name, "done");
      result.acted += 1;
    } else result.waiting += 1;
  }
  return result;
}
