// One CloudEvents 1.0 envelope, structured mode, posted to another platform's webhook.
//
// Every event a Miadi platform sends to another (a mentor seat's step, a delivered composition) is one of
// these. The receiver answers with a state: `accepted` the first time, `duplicate` for a resend, which the
// receiver recognises by the event's `source` and `id`. So a sender keeps what was not taken and resends it.

import { randomUUID } from "node:crypto";
import { hostname, userInfo } from "node:os";

export type CloudEvent<T = Record<string, unknown>> = {
  specversion: "1.0";
  id: string;
  type: string;
  source: string;
  subject?: string;
  time: string;
  datacontenttype: "application/json";
  data: T;
};

/** What the receiver said: delivered (`accepted` or `duplicate`), refused, or never reached. */
export type Delivery =
  | { sent: true; status: number; state?: string; body: unknown }
  | { sent: false; status?: number; reason: string; body?: unknown };

export type PostOptions = { token?: string; dryRun?: boolean; fetch?: typeof fetch };

export function buildCloudEvent<T>(input: { type: string; source: string; data: T; subject?: string; id?: string; time?: string }): CloudEvent<T> {
  return {
    specversion: "1.0",
    id: input.id ?? randomUUID(),
    type: input.type,
    source: input.source,
    ...(input.subject ? { subject: input.subject } : {}),
    time: input.time ?? new Date().toISOString(),
    datacontenttype: "application/json",
    data: input.data
  };
}

/** `<host>/<user>/<agent>`: who sends, as the receiver's ledger will name it. */
export function platformSource(agent: string, parts: { host?: string; user?: string } = {}): string {
  const clean = (v: string) => v.replace(/[^A-Za-z0-9._@+-]/g, "-");
  return `${clean(parts.host ?? hostname())}/${clean(parts.user ?? userInfo().username)}/${clean(agent)}`;
}

function authHeaders(opts: PostOptions): Record<string, string> {
  return {
    ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}),
    ...(opts.dryRun ? { "x-miadi-dry-run": "1" } : {})
  };
}

/** The receiver's answer read back. A 2xx is delivered; anything else carries its status and message. */
export async function readAnswer(res: Response): Promise<Delivery> {
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    body = undefined;
  }
  const b = (body ?? {}) as Record<string, unknown>;
  if (res.ok) return { sent: true, status: res.status, ...(typeof b.state === "string" ? { state: b.state } : {}), body };
  const reason = typeof b.message === "string" ? b.message : typeof b.error === "string" ? b.error : `HTTP ${res.status}`;
  return { sent: false, status: res.status, reason, body };
}

/** POST one event. A network failure is answered, never thrown; its message names no URL or token. */
export async function postCloudEvent(url: string, event: CloudEvent<unknown>, opts: PostOptions = {}): Promise<Delivery> {
  const f = opts.fetch ?? fetch;
  try {
    const res = await f(url, {
      method: "POST",
      headers: { "content-type": "application/cloudevents+json; charset=utf-8", ...authHeaders(opts) },
      body: JSON.stringify(event)
    });
    return await readAnswer(res);
  } catch (error) {
    const code = (error as { cause?: { code?: string }; code?: string }).cause?.code ?? (error as { code?: string }).code;
    return { sent: false, reason: code ? `network: ${code}` : "network error" };
  }
}

export { authHeaders };
