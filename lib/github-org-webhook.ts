// GitHub organisation webhooks: one secret per org, one file per delivery.
// Intent and the event survey: miadi-chronicle ep074 org-webhooks/README.md (jgwill/Miadi#689).

import { mkdir, readFile, writeFile, appendFile } from "node:fs/promises";
import { join } from "node:path";

const ORG_LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const DELIVERY_ID = /^[A-Za-z0-9-]{1,64}$/;

export function isOrgLogin(org: string): boolean {
  return ORG_LOGIN.test(org);
}

/** SanctuaireAgentique -> GITHUB_ORG_WEBHOOK_SECRET_SANCTUAIREAGENTIQUE, medicine-wheel -> ..._MEDICINE_WHEEL */
export function orgSecretName(org: string): string {
  return `GITHUB_ORG_WEBHOOK_SECRET_${org.toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
}

export function orgEventsDir(org: string): string {
  const root = process.env.MIADI_ORG_EVENTS_DIR?.trim() || "/srv/miadi/org-events";
  return join(/*turbopackIgnore: true*/ root, org.toLowerCase());
}

export type OrgDeliveryHeaders = {
  event: string;
  delivery: string;
  hookId: string | null;
  targetType: string | null;
  targetId: string | null;
};

export function readOrgDeliveryHeaders(request: Request): OrgDeliveryHeaders {
  const h = request.headers;
  return {
    event: h.get("x-github-event") || "",
    delivery: h.get("x-github-delivery") || "",
    hookId: h.get("x-github-hook-id"),
    targetType: h.get("x-github-hook-installation-target-type"),
    targetId: h.get("x-github-hook-installation-target-id"),
  };
}

export function isDeliveryId(id: string): boolean {
  return DELIVERY_ID.test(id);
}

export type IndexLine = {
  delivery: string;
  event: string;
  action: string | null;
  repo: string | null;
  received_at: string;
};

/**
 * Keep a delivery exactly once. The envelope follows miadi.hooks.v1 field names with a
 * `github` source; the delivery GUID is the idempotency key, and GitHub keeps it on redelivery.
 */
export async function recordOrgDelivery(
  org: string,
  headers: OrgDeliveryHeaders,
  payload: any,
): Promise<{ duplicate: boolean; line: IndexLine }> {
  const dir = orgEventsDir(org);
  await mkdir(join(dir, "deliveries"), { recursive: true });
  const receivedAt = new Date().toISOString();
  const action = typeof payload?.action === "string" ? payload.action : null;
  const repo = typeof payload?.repository?.full_name === "string" ? payload.repository.full_name : null;
  const envelope = {
    id: headers.delivery,
    schema_version: "miadi.hooks.v1",
    source: {
      kind: "github",
      hook: headers.targetType,
      hook_id: headers.hookId,
      target_id: headers.targetId,
      org: payload?.organization?.login ?? org,
      repo,
    },
    native_event: headers.event,
    canonical_event: `github.${headers.event}.${action ?? "none"}`,
    captured_at: receivedAt,
    captured_by: `miadi:/api/workflow/webhook/org/${org}`,
    payload,
    idempotency_key: headers.delivery,
  };
  const line: IndexLine = { delivery: headers.delivery, event: headers.event, action, repo, received_at: receivedAt };
  try {
    await writeFile(join(dir, "deliveries", `${headers.delivery}.json`), JSON.stringify(envelope) + "\n", { flag: "wx" });
  } catch (error: any) {
    if (error?.code === "EEXIST") return { duplicate: true, line };
    throw error;
  }
  await appendFile(join(dir, "index.jsonl"), JSON.stringify(line) + "\n");
  return { duplicate: false, line };
}

export type EventSummary = { event: string; count: number; actions: string[]; first_at: string; last_at: string };

export async function summarizeOrgDeliveries(org: string): Promise<{ total: number; events: EventSummary[] }> {
  let text = "";
  try {
    text = await readFile(join(orgEventsDir(org), "index.jsonl"), "utf8");
  } catch (error: any) {
    if (error?.code !== "ENOENT") throw error;
  }
  const byEvent = new Map<string, EventSummary>();
  let total = 0;
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    let line: IndexLine;
    try {
      line = JSON.parse(raw);
    } catch {
      continue;
    }
    total++;
    const s = byEvent.get(line.event) ?? { event: line.event, count: 0, actions: [], first_at: line.received_at, last_at: line.received_at };
    s.count++;
    if (line.action && !s.actions.includes(line.action)) s.actions.push(line.action);
    s.last_at = line.received_at;
    byEvent.set(line.event, s);
  }
  return { total, events: [...byEvent.values()].sort((a, b) => b.count - a.count) };
}
