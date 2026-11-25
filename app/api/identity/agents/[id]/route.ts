import { NextResponse } from "next/server";
import { isRole, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { agentReach, agentRelationsNow } from "@/lib/agent-kinship";
import { requireIdentity, wheelFailure } from "@/lib/identity";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "no-store" };

/**
 * One agent as the wheel reads it back: whom it comes from, who answers for
 * it, whom it serves and the circles it sees through them, each with the
 * words that were said. Read by a person who gave rise to it, answers for it
 * or is served by it, and by whoever manages people.
 */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const reach = await agentReach(gate.identity, id);
    if (!reach) return NextResponse.json({ error: `No agent ${id}` }, { status: 404, headers: noStore });
    if (!reach.read) return NextResponse.json({ error: "An agent's relations are read by the persons it comes from, answers to or serves" }, { status: 403, headers: noStore });
    const { person } = reach.reading;
    const role = String(person.role ?? "");
    return NextResponse.json(
      {
        agent: { id: person.id, name: person.name, being: person.being, role, ...(isRole(role) ? { role_label: ROLE_LABELS[role] } : {}), status: person.status === "deactivated" ? "deactivated" : "active" },
        relations: await agentRelationsNow(reach.reading),
        standing: reach.standing,
        can: { relate: reach.relate, tokens: reach.tokens },
      },
      { headers: noStore },
    );
  } catch (err) {
    return wheelFailure(err, "identity/agents read");
  }
}
