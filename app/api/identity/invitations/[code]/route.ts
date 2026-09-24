import { NextResponse } from "next/server";
import { circleFromNode, personFromNode, publicInvitation } from "@medicine-wheel/community-identity";
import { invitations, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ code: string }> };

/**
 * What the holder of a code may see before registering: the circle, who
 * invites, until when, whether it is still open. No sign-in; the code is the
 * key. The address it was sent to and who already used it stay out.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { code } = await context.params;
  try {
    const invitation = await invitations().get(code);
    if (!invitation) return NextResponse.json({ error: "Unknown invitation code" }, { status: 404 });
    const [circleNode, inviterNode] = await Promise.all([wheel().nodes.get(invitation.circle_id), wheel().nodes.get(invitation.invited_by).catch(() => null)]);
    const circle = circleFromNode(circleNode);
    if (!circle) return NextResponse.json({ error: "The circle behind this code no longer exists" }, { status: 404 });
    const inviter = inviterNode ? personFromNode(inviterNode) : null;
    return NextResponse.json(
      { invitation: publicInvitation(invitation, { circle_name: circle.name, ...(inviter ? { invited_by_name: inviter.name } : {}) }), circle_active: circle.active },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/invitations/[code]");
  }
}
