import { NextResponse } from "next/server";
import { circleFromNode, invitationCircles, invitationState } from "@medicine-wheel/community-identity";
import { audit, invitations, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/** Every invitation, for the admin, with its state and the circle's name. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  try {
    const circles = (await wheel().nodes.list({ type: "circle", limit: "all" })).items.map(circleFromNode).filter((c): c is NonNullable<typeof c> => c !== null);
    // A code that opens several circles is listed once, under all their names (jgwill/Miadi#736).
    const all = [...new Map((await Promise.all(circles.map((c) => invitations().listForCircle(c.id)))).flat().map((i) => [i.code, i])).values()];
    const byId = new Map(circles.map((c) => [c.id, c.name]));
    return NextResponse.json(
      { invitations: all.map((i) => ({ ...i, state: invitationState(i), circle_name: invitationCircles(i).map((c) => byId.get(c) ?? c).join(", ") })), count: all.length },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/invitations");
  }
}

/** Revoke an invitation by code. Admin only. */
export async function DELETE(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const code = new URL(request.url).searchParams.get("code");
  if (!code) return NextResponse.json({ error: "?code= is required" }, { status: 400 });
  const ok = await invitations().revoke(code);
  if (!ok) return NextResponse.json({ error: "Unknown code" }, { status: 404 });
  await audit(gate.identity, "invitation.revoked", { type: "invitation", id: code.toUpperCase() }, undefined, request);
  return NextResponse.json({ revoked: code.toUpperCase() });
}
