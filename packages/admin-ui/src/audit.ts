export interface AuditRecord {
  id: string;
  at: string;
  actor_id: string;
  actor_name?: string;
  action: string;
  entity_type?: string;
  entity_id?: string;
  metadata?: Record<string, unknown>;
  origin?: string;
}

export interface AuditPage {
  records: AuditRecord[];
  total: number;
  actions: string[];
}

export interface AuditQuery {
  actor?: string;
  action?: string;
  entityType?: string;
  limit?: number;
  offset?: number;
}

export type AuditTransport = (
  path: string,
  options: { cache: "no-store"; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; data: AuditPage & { error?: string } }>;

/** Read using the host's authenticated transport. The Factory enforces manage_people. */
export function readAuditPage(request: AuditTransport, query: AuditQuery = {}, signal?: AbortSignal) {
  const params = new URLSearchParams();
  if (query.actor?.trim()) params.set("actor", query.actor.trim());
  if (query.action) params.set("action", query.action);
  if (query.entityType) params.set("entity_type", query.entityType);
  if (query.limit !== undefined) params.set("limit", String(query.limit));
  if (query.offset !== undefined) params.set("offset", String(query.offset));
  const search = params.toString();
  return request("/api/identity/audit" + (search ? "?" + search : ""), { cache: "no-store", signal });
}
