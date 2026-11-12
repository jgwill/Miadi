import { NextResponse } from "next/server";
import { audit, credentials, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { grantById, grantView, parseAudience, saveGrant } from "@/lib/research-participant";
import { forbiddenSeat, jsonBody, mayRead, noStore, notASeat, seatById } from "@/lib/seat-routes";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string; grant: string }> };

function noGrant(id: string) {
  return NextResponse.json({ error: `No grant ${id} on this seat` }, { status: 404, headers: noStore });
}

/** Change which inquiries a grant may read. Needs manage_people. */
export async function PATCH(request: Request, context: RouteContext) {
  const { id, grant: grantId } = await context.params;
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const body = await jsonBody(request);
  if (body instanceof NextResponse) return body;
  const audience = parseAudience(body.audience);
  if ("error" in audience) return NextResponse.json({ error: audience.error }, { status: 400, headers: noStore });
  try {
    const record = await seatById(id);
    if (!record) return notASeat(id);
    const grant = grantById(grantId);
    if (!grant || grant.seat_id !== record.seat.id) return noGrant(grantId);
    if (grant.revoked_at) return NextResponse.json({ error: "This grant is revoked" }, { status: 409, headers: noStore });
    const saved = saveGrant({ ...grant, audience: audience.audience });
    await audit(gate.identity, "person.updated", { type: "person", id: record.seat.id }, { name: record.seat.name, seat: true, grant: grant.id, audience: saved.audience.length }, request);
    return NextResponse.json({ grant: grantView(saved) }, { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/seats grant audience");
  }
}

/**
 * Revoke one grant and its credential. The person who answers for the seat
 * may, and so may an admin. The connector sees it within its 5-minute check.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const { id, grant: grantId } = await context.params;
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const record = await seatById(id);
    if (!record) return notASeat(id);
    if (!(await mayRead(gate.identity, record.meta))) return forbiddenSeat();
    const grant = grantById(grantId);
    if (!grant || grant.seat_id !== record.seat.id) return noGrant(grantId);
    if (grant.revoked_at) return NextResponse.json({ grant: grantView(grant) }, { headers: noStore });
    await credentials().revoke(grant.credential_id, record.seat.id);
    const saved = saveGrant({ ...grant, revoked_at: new Date().toISOString(), revoked_by: gate.identity.person.id });
    await audit(gate.identity, "token.revoked", { type: "token", id: grant.credential_id }, { for: record.seat.id, grant: grant.id, by_admin: await may(gate.identity, "manage_people") }, request);
    return NextResponse.json({ grant: grantView(saved) }, { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/seats grant revoke");
  }
}
