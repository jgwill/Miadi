// Whether an event is the one a reception expects (jgwill/Miadi#1024).

import type { Condition, Reception, Scalar } from "./record";

/** The part of a hooks-core envelope a reception reads. */
export type EventLike = {
  id?: string;
  canonical_event: string;
  idempotency_key: string;
  trace_id?: string;
  captured_at?: string;
  source?: unknown;
  payload: unknown;
};

/** A key that is also a safe file name, as the gateway ledger requires it. */
export const EVENT_KEY = /^[A-Za-z0-9_:-][A-Za-z0-9._:-]{0,199}$/;

/** An inbox file read as an event, or null when it is not one. */
export function eventOf(raw: unknown): EventLike | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.canonical_event !== "string" || typeof r.idempotency_key !== "string" || !EVENT_KEY.test(r.idempotency_key)) return null;
  if (typeof r.payload !== "object" || r.payload === null) return null;
  return r as unknown as EventLike;
}

function valueAt(payload: unknown, path: string): unknown {
  let at: unknown = payload;
  for (const key of path.split(".")) {
    if (typeof at !== "object" || at === null || Array.isArray(at) || !Object.prototype.hasOwnProperty.call(at, key)) return undefined;
    at = (at as Record<string, unknown>)[key];
  }
  return at;
}

export function holds(condition: Condition, payload: unknown): boolean {
  if ("any" in condition) return condition.any.some((c) => holds(c, payload));
  const value = valueAt(payload, condition.path);
  if ("equals" in condition) return value === condition.equals;
  if ("in" in condition) return condition.in.includes(value as Scalar);
  return Array.isArray(value) && value.some((v) => condition.includes_any.includes(v as Scalar));
}

/** True when the reception waits and every one of its conditions holds for this event. */
export function matches(reception: Reception, event: EventLike): boolean {
  if (reception.state !== "waiting" || event.canonical_event !== reception.expects.event) return false;
  return reception.expects.where.every((c) => holds(c, event.payload));
}
