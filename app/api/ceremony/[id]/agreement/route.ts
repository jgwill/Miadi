import { NextResponse } from "next/server";
import { circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { canReadCeremony } from "@/lib/ceremony-access";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { phonePageOrigin } from "@/lib/phone-page-origin";
import { agreementOf } from "@/lib/shared-creation";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };

const NO_STORE = { "cache-control": "no-store" };

/**
 * GET /api/ceremony/<id>/agreement — whether this ceremony is a shared creation, the text its people meet, and who
 * has accepted it (jgwill/Miadi#1440, `rispecs/shared-creation/SPEC.md`). Read by whoever may read the ceremony, and
 * by the companions' hooks.
 *
 * There is no POST. An acceptance is a person's touch, known by their network login, and the companion's page is
 * where that login arrives: `accept_at` is its address, null while it does not answer. No answer here carries a login.
 */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: "Ceremony not found" }, { status: 404, headers: NO_STORE });
    if (!(await canReadCeremony(gate.identity, ceremony, { agentView: true }))) return NextResponse.json({ error: "Forbidden" }, { status: 403, headers: NO_STORE });
    const [node, edges, page] = await Promise.all([
      ceremony.circle_id ? wheel().nodes.get(ceremony.circle_id) : null,
      ceremony.circle_id ? wheel().edges.list({ to: ceremony.circle_id, limit: "all" }) : null,
      phonePageOrigin(),
    ]);
    const circle = circleFromNode(node);
    const ids = new Set([...ceremony.participants, ...(circle && edges ? membersOf(circle.id, edges.items).map((member) => member.person_id) : []), ...(circle?.facilitator_id ? [circle.facilitator_id] : [])]);
    const seated = (await Promise.all([...ids].map(async (person) => personFromNode(await wheel().nodes.get(person))))).flatMap((person) =>
      person && person.being !== "agent" && person.status !== "deactivated" ? [{ id: person.id, name: person.name }] : [],
    );
    const answer = agreementOf(ceremony.id, seated);
    const me = gate.identity.system ? null : gate.identity.person;
    return NextResponse.json(
      { ...answer, you: me ? { person: me.id, name: me.name, seat: seated.some((one) => one.id === me.id) } : null, accept_at: page ? `${page}/api/agreement` : null },
      { headers: NO_STORE },
    );
  } catch (err) {
    return wheelFailure(err, "ceremony agreement");
  }
}
