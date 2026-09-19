import { NextResponse } from "next/server";
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import { audit, invitations, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** Mint an invitation code for this circle. Needs `invite_members` and membership (or the facilitator seat, or admin). */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "invite_members" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  let body: { role?: unknown; intended_for?: unknown; max_uses?: unknown; expires_at?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    /* no body is fine */
  }
  try {
    const circle = circleFromNode(await wheel().nodes.get(id));
    if (!circle) return NextResponse.json({ error: `No circle ${id}` }, { status: 404 });
    const members = membersOf(id, (await wheel().edges.list({ limit: "all" })).items);
    const belongs = members.some((m) => m.person_id === me.id) || circle.facilitator_id === me.id || me.role === "admin";
    if (!belongs) return NextResponse.json({ error: "Only a member of the circle may invite into it" }, { status: 403 });
    const invitation = await invitations().create({
      circle_id: id,
      invited_by: me.id,
      role: body.role === "facilitator" ? "facilitator" : "member",
      ...(typeof body.intended_for === "string" && body.intended_for.trim() ? { intended_for: body.intended_for.trim() } : {}),
      ...(typeof body.max_uses === "number" && body.max_uses > 0 ? { max_uses: Math.floor(body.max_uses) } : {}),
      ...(typeof body.expires_at === "string" && !Number.isNaN(Date.parse(body.expires_at)) ? { expires_at: body.expires_at } : {}),
    });
    await audit(gate.identity, "invitation.created", { type: "invitation", id: invitation.code }, { circle_id: id, role: invitation.role, intended_for: invitation.intended_for ?? null }, request);
    return NextResponse.json({ invitation }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle invite");
  }
}
