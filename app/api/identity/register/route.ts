import { NextResponse } from "next/server";
import { circleFromNode, membershipEdge, personFromNode, personNode, publicCredential } from "@medicine-wheel/community-identity";
import { credentials, invitations, withIdentityCookie, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/**
 * Register: a newcomer enters with an invitation code. STPB admits by ceremony
 * code (`api/auth/signup` + `admin/ceremony-codes`); here the code is the one a
 * circle member minted, so registering also seats the newcomer in that circle.
 * The person becomes a `human` node on the wheel (role participant), gets a
 * first token (shown once) and is signed in.
 */
export async function POST(request: Request) {
  let body: { name?: unknown; email?: unknown; code?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" && body.email.trim() ? body.email.trim() : undefined;
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  if (!code) return NextResponse.json({ error: "An invitation code is required to register" }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "email is not an address" }, { status: 400 });
  try {
    const invitation = await invitations().get(code);
    if (!invitation) return NextResponse.json({ error: "Unknown invitation code" }, { status: 404 });
    const circle = circleFromNode(await wheel().nodes.get(invitation.circle_id));
    if (!circle) return NextResponse.json({ error: "The circle behind this code no longer exists" }, { status: 404 });

    const node = personNode({ name, role: "participant", ...(email ? { email } : {}) });
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "human", metadata: node.metadata });
    const person = personFromNode(created) ?? personFromNode(node)!;

    const accepted = await invitations().accept(code, person.id);
    if (!accepted.ok) {
      return NextResponse.json({ error: `Invitation ${accepted.reason}`, person, note: "You exist on the wheel; ask for a fresh code to enter the circle." }, { status: 409 });
    }
    const edge = membershipEdge(person.id, circle.id, accepted.record.role);
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    const issued = await credentials().issue(person.id, "first token (registration)");
    const res = NextResponse.json(
      { person, circle: { id: circle.id, name: circle.name }, role_in_circle: accepted.record.role, token: issued.token, credential: publicCredential(issued.record), note: "Your token is shown once. Keep it; you can issue more on /me." },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
    return withIdentityCookie(res, request, issued.token);
  } catch (err) {
    return wheelFailure(err, "identity/register");
  }
}
