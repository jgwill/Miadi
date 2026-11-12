import { NextResponse } from "next/server";
import { personFromNode, personNode } from "@medicine-wheel/community-identity";
import { audit, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { PARTICIPATION_PROFILES, profileOf, seatMetaOf, seatMetaPatch } from "@/lib/research-participant";
import { accountablePerson, jsonBody, noStore, seatView } from "@/lib/seat-routes";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/**
 * Research Participant seats (jgwill/Miadi#976): every seat for whoever holds
 * manage_people, and the seats a person answers for otherwise.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const admin = await may(gate.identity, "manage_people");
    const agents = await wheel().nodes.list({ type: "agent", limit: "all" });
    const seats = [];
    for (const node of agents.items) {
      const meta = seatMetaOf(node.metadata);
      const seat = personFromNode(node);
      if (!meta || !seat) continue;
      if (!admin && meta.accountable_person_id !== gate.identity.person.id) continue;
      seats.push(await seatView({ node, seat, meta }));
    }
    return NextResponse.json({ seats, profiles: PARTICIPATION_PROFILES.map((p) => ({ id: p.id, version: p.version, label: p.label })) }, { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/seats");
  }
}

/**
 * Bring in a seat held by software, named for what it offers, with the person
 * who answers for it. It holds no token: each connection gets its own grant.
 * Needs manage_people.
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const body = await jsonBody(request);
  if (body instanceof NextResponse) return body;
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  if (!name) return NextResponse.json({ error: "name is required, for example Research Participant" }, { status: 400, headers: noStore });
  const profile = profileOf(typeof body.profile === "string" ? body.profile : "external_research_contributor");
  if (!profile) return NextResponse.json({ error: "Unknown participation profile" }, { status: 400, headers: noStore });
  try {
    const accountable = await accountablePerson(body.accountable_person_id);
    if ("error" in accountable) return NextResponse.json({ error: accountable.error }, { status: 400, headers: noStore });
    const node = personNode({ name, role: "integration_ai", agent: true, api_access: false });
    const metadata = seatMetaPatch({ participation_profile: { id: profile.id, version: profile.version }, accountable_person_id: accountable.id }, node.metadata);
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: node.type, metadata });
    const seat = personFromNode(created) ?? personFromNode({ ...node, metadata })!;
    await audit(gate.identity, "person.created", { type: "person", id: seat.id }, { name: seat.name, role: seat.role, seat: true, profile: `${profile.id}@${profile.version}`, accountable_person_id: accountable.id }, request);
    return NextResponse.json(
      { ...(await seatView({ node: created ?? { ...node, metadata }, seat, meta: seatMetaOf(metadata)! })), note: "No credential yet: issue one per connection with POST /api/identity/seats/<id>/grants." },
      { status: 201, headers: noStore },
    );
  } catch (err) {
    return wheelFailure(err, "identity/seats create");
  }
}
