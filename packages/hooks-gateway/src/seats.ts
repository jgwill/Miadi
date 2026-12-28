// The seats of companions as subscribers (jgwill/Miadi#1461, rispecs/events/04-a-seat-hears-its-ceremony.spec.md).
//
// A seat says what it hears in a file of its own, `subscriptions/<seat>.json`, and takes its facts from
// `inbox/<seat>/`. So a seat is added, changed and ended without any change to the code. The seat makes both; this
// side reads the first and only adds files to the second. A door hands every fact to `seatPublisher`, which knows no source.
//
// A seat hears a fact when one of its lines names the event, one of the things the fact is about, and the account
// that acted. A line with no account hears nothing. A restricted fact is handed on only by a door that brings its own
// check of who may read it (`mayRead`, S5). Without one it reaches no seat.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { heardFactOf, type HookEventEnvelope } from "@miadi/hooks-core";

import { inboxPublisher } from "./inbox";
import type { StreamPublisher } from "./receive";

export const SEAT_SUBSCRIPTIONS_SCHEMA = "miadi.seat-subscriptions.v1";
/** A seat that has not listened for this long hears nothing more until it listens again. */
export const SEAT_LEASE_DAYS = 30;

export type SeatLine = {
  id: string;
  ceremony: string;
  events: string[];
  about: string[];
  accounts: string[];
  since: string;
  ended_at?: string | null;
};

export type Seat = { seat: string; renewed_at: string; hears: SeatLine[] };

const SEAT = /^[a-z0-9][a-z0-9-]{0,63}$/;
const MAX_FILE_BYTES = 256 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;

const words = (value: unknown): value is string[] => Array.isArray(value) && value.every((one) => typeof one === "string");
const time = (value: unknown): number => (typeof value === "string" ? Date.parse(value) : Number.NaN);

function writtenAt(path: string): number {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return Number.NEGATIVE_INFINITY; // gone since the list was made: the seat took its file away
  }
}

function lineOf(value: unknown): SeatLine | null {
  const line = value as Partial<SeatLine> | null;
  if (!line || typeof line !== "object" || typeof line.id !== "string" || typeof line.ceremony !== "string") return null;
  if (!words(line.events) || !words(line.about) || !words(line.accounts) || Number.isNaN(time(line.since))) return null;
  return line as SeatLine;
}

/**
 * Every seat's file that reads. One that does not is named in `problems`, and stops no other seat. `unread` names those
 * that could not be opened or are cut: what they ask for is not known now. A file that reads and says something wrong is
 * not among them, nor one that nobody wrote for as long as a seat's lease. Throws when the folder is there and cannot be read: no seat is not the same as seats unknown.
 */
export function readSeats(root: string, now: number = Date.now()): { seats: Seat[]; problems: string[]; unread: string[] } {
  const dir = join(root, "subscriptions");
  const seats: Seat[] = [];
  const problems: string[] = [];
  const unread: string[] = [];
  let files: string[];
  try {
    files = readdirSync(dir).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { seats, problems, unread };
    throw error;
  }
  for (const file of files) {
    if (file.startsWith(".") || !file.endsWith(".json")) continue;
    const name = file.slice(0, -".json".length);
    let read = false;
    try {
      if (statSync(join(dir, file)).size > MAX_FILE_BYTES) throw new Error("the file is too large");
      const record = JSON.parse(readFileSync(join(dir, file), "utf8")) as Partial<Seat> & { schema?: string };
      read = true;
      if (record?.schema !== SEAT_SUBSCRIPTIONS_SCHEMA) throw new Error(`schema must be ${SEAT_SUBSCRIPTIONS_SCHEMA}`);
      if (!SEAT.test(name) || record.seat !== name) throw new Error("the file must carry the name of its seat");
      if (Number.isNaN(time(record.renewed_at)) || !Array.isArray(record.hears)) throw new Error("renewed_at and hears are required");
      const hears = record.hears.map(lineOf);
      if (hears.includes(null)) problems.push(`${file}: a line that does not read was left out`);
      seats.push({ seat: name, renewed_at: record.renewed_at as string, hears: hears.filter((line): line is SeatLine => line !== null) });
    } catch (error) {
      problems.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
      if (!read && SEAT.test(name) && now - writtenAt(join(dir, file)) <= SEAT_LEASE_DAYS * DAY_MS) unread.push(name);
    }
  }
  return { seats, problems, unread };
}

/**
 * The lines of this seat that name this fact. Accounts and subjects are compared without regard to case. A restricted
 * fact is heard by none, unless the caller checks who may read it and says so with `restricted`.
 */
export function linesThatHear(seat: Seat, envelope: HookEventEnvelope, now: number = Date.now(), { restricted = false } = {}): SeatLine[] {
  const fact = heardFactOf(envelope);
  if (!fact || (fact.audience !== "public" && !restricted)) return [];
  if (now - time(seat.renewed_at) > SEAT_LEASE_DAYS * DAY_MS) return [];
  const about = new Set(fact.about.map((one) => one.toLowerCase()));
  const account = fact.by.account.toLowerCase();
  // A source may give the time to the second only: what happened in the second of the subscription is heard.
  const happened = time(fact.happened_at) + 999;
  return seat.hears.filter(
    (line) =>
      !line.ended_at &&
      line.events.includes(String(envelope.canonical_event)) &&
      line.accounts.some((one) => one.toLowerCase() === account) &&
      line.about.some((one) => about.has(one.toLowerCase())) &&
      happened >= time(line.since),
  );
}

/** Whether whoever opens this seat's folder may read what a restricted fact is about. `folder` is `inbox/<seat>`. */
export type SeatMayRead = (seat: Seat, envelope: HookEventEnvelope, folder: string) => boolean | Promise<boolean>;

/**
 * Hands a fact to each seat that hears it, once per seat however many of its lines name it. A seat that has no
 * folder has never subscribed, or removed it: nothing is made for it. One seat's failure keeps the fact from no
 * other; it is thrown at the end, so the fact stays not dispatched and its next delivery tries that seat again. A seat
 * whose subscriptions cannot be read now is such a failure: it may have asked for this fact.
 */
export function seatPublisher(
  root: string,
  options: { now?: () => number; onProblem?: (problem: string) => void; mayRead?: SeatMayRead } = {},
): StreamPublisher {
  return async (envelope) => {
    const { mayRead } = options;
    const restricted = heardFactOf(envelope)?.audience === "restricted";
    const { seats, problems, unread } = readSeats(root, options.now?.());
    for (const problem of problems) options.onProblem?.(problem);
    const inbox = join(root, "inbox");
    const failed: string[] = unread.map((seat) => `${seat}: its subscriptions cannot be read`);
    for (const seat of seats) {
      if (!linesThatHear(seat, envelope, options.now?.(), { restricted: Boolean(mayRead) }).length) continue;
      if (!existsSync(join(inbox, seat.seat))) {
        options.onProblem?.(`${seat.seat}: it has no folder in inbox/`);
        continue;
      }
      try {
        if (restricted && !(await mayRead?.(seat, envelope, join(inbox, seat.seat)))) {
          options.onProblem?.(`${seat.seat}: it asked for a fact that its folder may not hold`);
          continue;
        }
        await inboxPublisher(inbox, [{ name: seat.seat, events: [String(envelope.canonical_event)] }])(envelope);
      } catch (error) {
        failed.push(`${seat.seat}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
    if (failed.length) throw new Error(`not handed to ${failed.join("; ")}`);
  };
}
