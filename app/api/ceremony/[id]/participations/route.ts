import { NextResponse } from "next/server";
import { PARTICIPATION_ORIGIN_NAMES, PARTICIPATION_ROLE_NAMES, isParticipationOriginName, isParticipationRoleName } from "@medicine-wheel/ontology-core";
import { personFromNode, type AuditAction, type AuditEntityType } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { canReadCeremony } from "@/lib/ceremony-access";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** The fields of the session a participation names (ontology-core's AgentSessionRef). */
const SESSION_FIELDS = ["agent", "host", "cwd", "tmux", "resume_command", "inventory_record", "trace", "rehydrate_with"] as const;
/** The participation's own optional fields, kept when they are non-empty strings. */
const OPTIONAL_FIELDS = ["session_type", "moved_from", "routing_decision_id", "joined_at", "left_at", "resumption"] as const;

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);

/**
 * The sessions that take part in this ceremony: the participations the wheel
 * stores for it (wheel 0.28.0, jgwill/medicine-wheel#198; jgwill/Miadi#1124).
 * Read by whoever may read the ceremony, as its diary is.
 */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: "Ceremony not found" }, { status: 404 });
    if (!(await canReadCeremony(gate.identity, ceremony, { agentView: true }))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const page = await wheel().participations.list({ ceremony_id: id, limit: "all" });
    return NextResponse.json({ participations: page.items, count: page.count }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony participations list");
  }
}

/**
 * Record a session's participation in this ceremony, with the diary's write
 * rule: `create_beats` and a seat that reads the ceremony. The wheel numbers
 * it (`<ceremony>/p<n>`) and keeps it append-only: a move is a new
 * participation with `origin: 'moved'` and `moved_from`.
 *
 * `speaks_as` is the caller unless named. Naming another node is an admin's
 * act, because it says whose voice a session carries. That node is an active
 * person or agent: the wheel keeps any id it is given (jgwill/Miadi#1197).
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "create_beats" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  let body: Record<string, unknown> = {};
  try {
    const parsed = await request.json();
    body = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const given = body.session && typeof body.session === "object" && !Array.isArray(body.session) ? (body.session as Record<string, unknown>) : {};
  const sessionId = text(given.session_id) ?? text(body.session_id);
  if (!sessionId) return NextResponse.json({ error: "session.session_id (or session_id) is required" }, { status: 400 });
  const session: Record<string, string> = { session_id: sessionId };
  for (const field of SESSION_FIELDS) {
    const value = text(given[field]);
    if (value) session[field] = value;
  }
  const role = text(body.role);
  if (!role || !isParticipationRoleName(role)) return NextResponse.json({ error: `role must be one of ${PARTICIPATION_ROLE_NAMES.join(", ")}` }, { status: 400 });
  const origin = text(body.origin);
  if (!origin || !isParticipationOriginName(origin)) return NextResponse.json({ error: `origin must be one of ${PARTICIPATION_ORIGIN_NAMES.join(", ")}` }, { status: 400 });
  const state = text(body.state);
  if (!state) return NextResponse.json({ error: "state is required: a state of the SessionParticipation machine, e.g. Working" }, { status: 400 });
  const optional: Record<string, string> = {};
  for (const field of OPTIONAL_FIELDS) {
    const value = text(body[field]);
    if (value) optional[field] = value;
  }
  if (origin === "moved" && !optional.moved_from) return NextResponse.json({ error: "A moved participation names the participation it was moved from (moved_from)" }, { status: 400 });
  if (optional.moved_from && origin !== "moved") return NextResponse.json({ error: "moved_from is set only when origin is 'moved'" }, { status: 400 });
  const speaksAs = text(body.speaks_as) ?? me.id;
  if (speaksAs !== me.id && !gate.identity.system && me.role !== "admin") {
    return NextResponse.json({ error: "A session speaks as you unless an admin names another node" }, { status: 403 });
  }
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    if (!(await canReadCeremony(gate.identity, ceremony))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    if (speaksAs !== me.id) {
      const named = personFromNode(await wheel().nodes.get(speaksAs));
      if (named?.status !== "active") return NextResponse.json({ error: `speaks_as names no active person or agent: ${speaksAs}` }, { status: 400 });
    }
    const participation = await wheel().participations.create({
      ceremony_id: id,
      session: session as { session_id: string },
      speaks_as: speaksAs,
      role,
      origin,
      state,
      ...optional,
    });
    // AUDIT_ACTIONS names no participation yet (proposed on jgwill/medicine-wheel#198). The store keeps any string,
    // and this line is where a participation written with another node's speaks_as keeps who wrote it.
    await audit(gate.identity, "participation.written" as AuditAction, { type: "participation" as AuditEntityType, id: participation.id }, { ceremony_id: id, session_id: sessionId, role, origin, speaks_as: speaksAs }, request);
    return NextResponse.json({ participation }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony participation write");
  }
}
