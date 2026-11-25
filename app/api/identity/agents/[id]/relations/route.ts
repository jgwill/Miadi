import { NextResponse } from "next/server";
import { agentReach, agentRelationsFrom, kinshipRefusal, statementBy } from "@/lib/agent-kinship";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "no-store" };

/**
 * Say a relation of an agent that already exists, again or for the first
 * time: whom it comes from, who answers for it, whom it serves and what it
 * sees through them. Open to a person who gave rise to the agent or answers
 * for it; relating any other agent stays with `manage_people`. The words are
 * the caller's: `said_by` is the signed-in person, whoever the relation names.
 *
 * Saying a relation again replaces its earlier words and what it gives, whole
 * (the wheel keeps the date it was first written).
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  if (gate.identity.system) return NextResponse.json({ error: "Sign in as a person to say a relation" }, { status: 403, headers: noStore });
  const me = gate.identity.person;
  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: noStore });
  }
  try {
    const reach = await agentReach(gate.identity, id);
    if (!reach) return NextResponse.json({ error: `No agent ${id}` }, { status: 404, headers: noStore });
    if (!reach.relate) {
      return NextResponse.json({ error: "You say a relation of an agent you gave rise to or answer for. Relating any other agent stays with an admin." }, { status: 403, headers: noStore });
    }
    const stated = statementBy(me.id, body);
    if (!stated.ok) return NextResponse.json({ error: stated.error, issues: stated.issues }, { status: stated.status, headers: noStore });
    const written = await wheel().kinship.relate(id, stated.input);
    await audit(gate.identity, "person.updated", { type: "person", id }, { name: reach.reading.person.name, relations_said: written.edges.map((edge) => ({ relation: edge.relationship_type, from: edge.from_id, to: edge.to_id })) }, request);
    const reading = await wheel().kinship.of(id);
    return NextResponse.json({ relations: reading ? agentRelationsFrom(reading) : null }, { headers: noStore });
  } catch (err) {
    const refusal = kinshipRefusal(err);
    if (refusal) return NextResponse.json(refusal, { status: 400, headers: noStore });
    return wheelFailure(err, "identity/agents relate");
  }
}
