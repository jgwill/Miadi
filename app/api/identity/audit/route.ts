import { NextResponse } from "next/server";
import { AUDIT_ACTIONS, type AuditAction, type AuditEntityType } from "@medicine-wheel/community-identity";
import { auditLog, requireIdentity } from "@/lib/identity";

export const runtime = "nodejs";

/** The audit log, newest first, filtered: ?actor=&action=&entity_type=&entity_id=&since=&until=&limit=&offset=. Admin only. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const p = new URL(request.url).searchParams;
  const actions = p.getAll("action").filter((a): a is AuditAction => (AUDIT_ACTIONS as readonly string[]).includes(a));
  const entityType = p.get("entity_type") as AuditEntityType | null;
  const page = await auditLog().query({
    ...(p.get("actor") ? { actor_id: p.get("actor")! } : {}),
    ...(actions.length ? { action: actions } : {}),
    ...(entityType ? { entity_type: entityType } : {}),
    ...(p.get("entity_id") ? { entity_id: p.get("entity_id")! } : {}),
    ...(p.get("since") ? { since: p.get("since")! } : {}),
    ...(p.get("until") ? { until: p.get("until")! } : {}),
    limit: Math.min(Math.max(parseInt(p.get("limit") ?? "50", 10) || 50, 1), 500),
    offset: Math.max(parseInt(p.get("offset") ?? "0", 10) || 0, 0),
  });
  return NextResponse.json({ ...page, actions: AUDIT_ACTIONS }, { headers: { "cache-control": "no-store" } });
}
