import { NextResponse } from "next/server";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { seatMetaPatch } from "@/lib/research-participant";
import { accountablePerson, forbiddenSeat, jsonBody, mayRead, noStore, notASeat, seatById, seatView } from "@/lib/seat-routes";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** One seat, its grants and when each was last used. Its accountable person or an admin. */
export async function GET(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const record = await seatById(id);
    if (!record) return notASeat(id);
    if (!(await mayRead(gate.identity, record.meta))) return forbiddenSeat();
    return NextResponse.json(await seatView(record), { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/seats read");
  }
}

/** Change who answers for the seat. Needs manage_people. */
export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const body = await jsonBody(request);
  if (body instanceof NextResponse) return body;
  try {
    const record = await seatById(id);
    if (!record) return notASeat(id);
    const accountable = await accountablePerson(body.accountable_person_id);
    if ("error" in accountable) return NextResponse.json({ error: accountable.error }, { status: 400, headers: noStore });
    const metadata = seatMetaPatch({ ...record.meta, accountable_person_id: accountable.id }, record.node.metadata);
    const node = await wheel().nodes.patch(id, { metadata });
    await audit(gate.identity, "person.updated", { type: "person", id }, { name: record.seat.name, seat: true, accountable_from: record.meta.accountable_person_id, accountable_to: accountable.id }, request);
    return NextResponse.json(await seatView({ ...record, node, meta: { ...record.meta, accountable_person_id: accountable.id } }), { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/seats update");
  }
}
