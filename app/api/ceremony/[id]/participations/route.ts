import { NextResponse } from "next/server";
import { PARTICIPATION_ORIGIN_NAMES, PARTICIPATION_ROLE_NAMES, isParticipationOriginName, isParticipationRoleName } from "@medicine-wheel/ontology-core";
import { personFromNode, type AuditAction, type AuditEntityType } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { canReadCeremony } from "@/lib/ceremony-access";
import { CHANGING_SESSION_FIELDS, heldBy, isCeremonyClosed, isParticipationState, mayJoin, PARTICIPATION_STATES, SESSION_FIELDS, whatChanges } from "@/lib/session-participations";
import { forReader, seatsOf } from "@/lib/session-seats";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** The participation's own optional fields, kept when they are non-empty strings. */
const OPTIONAL_FIELDS = ["session_type", "moved_from", "routing_decision_id", "joined_at", "left_at", "resumption"] as const;

const NO_STORE = { "cache-control": "no-store" };
const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined);

/**
 * The sessions that take part in this ceremony: the participations the wheel
 * stores for it (wheel 0.28.0, jgwill/medicine-wheel#198; jgwill/Miadi#1124).
 * Read by whoever may read the ceremony, as its diary is. `can.join` says
 * whether a session of the caller may take part in it, and `can.why` why not,
 * so a launcher refuses before it starts anything. `seats` says, by
 * participation id, whose voice each carries and the address of its session.
 */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: "Ceremony not found" }, { status: 404 });
    if (!(await canReadCeremony(gate.identity, ceremony, { agentView: true }))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const [page, can] = await Promise.all([wheel().participations.list({ ceremony_id: id, limit: "all" }), mayJoin(gate.identity, ceremony)]);
    const seats = await seatsOf(gate.identity, page.items);
    return NextResponse.json({ participations: page.items.map((one) => forReader(gate.identity, one)), count: page.count, can, seats }, { headers: NO_STORE });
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
 *
 * A session named at its start (`origin: 'named'`) is written once: asked again,
 * after a reboot or a resume, the door answers 200 with the participation that
 * session already holds here in the same voice, and `existing: true`. A closed
 * ceremony takes no new session. What a session did before the closing is still
 * recorded, by whoever routed it.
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
    if (!(await canReadCeremony(gate.identity, ceremony))) return NextResponse.json({ error: "Your account may not read this ceremony, so no session of yours takes part in it" }, { status: 403 });
    if (speaksAs !== me.id) {
      const named = personFromNode(await wheel().nodes.get(speaksAs));
      if (named?.status !== "active") return NextResponse.json({ error: `speaks_as names no active person or agent: ${speaksAs}` }, { status: 400 });
    }
    if (origin === "named") {
      const held = heldBy((await wheel().participations.list({ ceremony_id: id, limit: "all" })).items, sessionId, speaksAs);
      if (held) return NextResponse.json({ participation: held, existing: true }, { headers: NO_STORE });
      if (await isCeremonyClosed(id)) return NextResponse.json({ error: "This ceremony is closed, and takes no new session" }, { status: 409 });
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
    return NextResponse.json({ participation }, { status: 201, headers: NO_STORE });
  } catch (err) {
    return wheelFailure(err, "ceremony participation write");
  }
}

/**
 * Say where a session is now in its participation: `state` (one of the seven
 * Episode 583 draws), `left_at`, `resumption` (what it needs to come back), or
 * the fields of its session that changed. `null` removes `left_at` and
 * `resumption`. `reason` says why, and the wheel keeps it with the change.
 *
 * It is changed by the voice it speaks as, or by an admin: the wheel's rule for
 * a correction, checked here because the wheel's own door trusts the `by` it is
 * given. Someone who lost their seat still ends the session they started.
 */
export async function PATCH(request: Request, context: RouteContext) {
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
  const target = text(body.participation);
  if (!target) return NextResponse.json({ error: "participation is required: the id the ceremony gave it, <ceremony>/p<n>" }, { status: 400 });
  const reason = text(body.reason);
  if (!reason) return NextResponse.json({ error: "reason is required: why the participation changes" }, { status: 400 });
  const asked: Record<string, unknown> = {};
  if (body.state !== undefined) {
    const state = text(body.state);
    if (!state || !isParticipationState(state)) return NextResponse.json({ error: `state must be one of ${PARTICIPATION_STATES.join(", ")}` }, { status: 400 });
    asked.state = state;
  }
  for (const field of ["left_at", "resumption"] as const) {
    if (body[field] === undefined) continue;
    const value = body[field] === null ? null : text(body[field]);
    if (value === undefined) return NextResponse.json({ error: `${field} is a text, or null to remove it` }, { status: 400 });
    asked[field] = value;
  }
  if (body.session && typeof body.session === "object" && !Array.isArray(body.session)) {
    const given = body.session as Record<string, unknown>;
    const session = Object.fromEntries(CHANGING_SESSION_FIELDS.flatMap((field) => (text(given[field]) ? [[field, text(given[field])]] : [])));
    if (Object.keys(session).length) asked.session = session;
  }
  if (!Object.keys(asked).length) return NextResponse.json({ error: "Nothing to change: name state, left_at, resumption or session" }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const current = (await wheel().participations.list({ ceremony_id: id, limit: "all" })).items.find((one) => one.id === target);
    if (!current || (current.speaks_as !== me.id && me.role !== "admin")) {
      if (!(await canReadCeremony(gate.identity, ceremony))) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      if (!current) return NextResponse.json({ error: `No participation ${target} in this ceremony` }, { status: 404 });
      return NextResponse.json({ error: "A participation is changed by the voice it speaks as, or by an admin" }, { status: 403 });
    }
    const replacement = whatChanges(current, asked);
    if (!Object.keys(replacement).length) return NextResponse.json({ participation: current, changed: false }, { headers: NO_STORE });
    const { correction, current: after } = await wheel().corrections.create({ kind: "participation", target_id: target, action: "replace", replacement, by: me.id, reason });
    await audit(gate.identity, "participation.changed" as AuditAction, { type: "participation" as AuditEntityType, id: target }, { ceremony_id: id, session_id: current.session.session_id, correction: correction.id, from: current.state, state: asked.state ?? current.state }, request);
    return NextResponse.json({ participation: after, changed: true }, { headers: NO_STORE });
  } catch (err) {
    return wheelFailure(err, "ceremony participation change");
  }
}
