import { NextResponse } from "next/server";
import { circleFromNode, membershipEdge, personFromNode, personNode, publicCredential } from "@medicine-wheel/community-identity";
import { audit, communityConfig, credentials, invitations, personByEmail, withIdentityCookie, wheelFailure } from "@/lib/identity";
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
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "email is not an address" }, { status: 400 });
  try {
    // The community decides who may register: with a code (default), anyone, or nobody.
    const config = await communityConfig().get();
    if (config.registration === "closed") return NextResponse.json({ error: "Registration is closed" }, { status: 403 });
    if (config.registration === "invite_only" && !code) return NextResponse.json({ error: "An invitation code is required to register" }, { status: 400 });

    let invitation = code ? await invitations().get(code) : null;
    if (code && !invitation) return NextResponse.json({ error: "Unknown invitation code" }, { status: 404 });
    const circle = invitation ? circleFromNode(await wheel().nodes.get(invitation.circle_id)) : null;
    if (invitation && !circle) return NextResponse.json({ error: "The circle behind this code no longer exists" }, { status: 404 });
    if (invitation && circle && !circle.active) return NextResponse.json({ error: "That circle is inactive" }, { status: 409 });

    // An invitation sent to an address gives the newcomer that address unless they typed another.
    const address = email ?? invitation?.intended_email;
    // One address, one person: someone already on the wheel signs in and accepts instead (jgwill/Miadi#705).
    if (address && (await personByEmail(address))) {
      return NextResponse.json(
        { error: `${address} already has a place on the wheel. Sign in with your token to take your seat.`, existing_person: true },
        { status: 409, headers: { "cache-control": "no-store" } },
      );
    }
    const node = personNode({ name, role: config.default_role, api_access: config.default_api_access, ...(address ? { email: address } : {}) });
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "human", metadata: node.metadata });
    const person = personFromNode(created) ?? personFromNode(node)!;

    let seated: { circle: { id: string; name: string }; role: string } | null = null;
    if (invitation && circle) {
      const accepted = await invitations().accept(code, person.id);
      if (!accepted.ok) {
        return NextResponse.json({ error: `Invitation ${accepted.reason}`, person, note: "You exist on the wheel; ask for a fresh code to enter the circle." }, { status: 409 });
      }
      const edge = membershipEdge(person.id, circle.id, accepted.record.role);
      await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
      seated = { circle: { id: circle.id, name: circle.name }, role: accepted.record.role };
      invitation = accepted.record;
    }
    const issued = await credentials().issue(person.id, "first token (registration)");
    await audit(person, "person.registered", { type: "person", id: person.id }, { name: person.name, role: person.role, ...(seated ? { circle_id: seated.circle.id, via_code: code } : { via_code: null }) }, request);
    if (seated) await audit(person, "invitation.accepted", { type: "invitation", id: code }, { circle_id: seated.circle.id, role: seated.role }, request);
    await audit(person, "session.signed_in", { type: "person", id: person.id }, { via: "registration" }, request);
    const res = NextResponse.json(
      {
        person,
        ...(seated ? { circle: seated.circle, role_in_circle: seated.role } : {}),
        token: issued.token,
        credential: publicCredential(issued.record),
        note: seated ? "Your token is shown once. Keep it; you can issue more on /me." : "Your token is shown once. You are on the wheel; a circle's code seats you in one.",
      },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
    return withIdentityCookie(res, request, issued.token);
  } catch (err) {
    return wheelFailure(err, "identity/register");
  }
}
