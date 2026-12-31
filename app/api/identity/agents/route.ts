import { NextResponse } from "next/server";
import { isRole, personFromNode, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { agentsOfPerson, agentRelationsNow, DEFINED_AGENT_ROLE, kinshipRefusal, statementBy, statementRefusal } from "@/lib/agent-kinship";
import { beyondWhatTheyHold, heldToday, steersASession } from "@/lib/agent-reach-held";
import { DEFINE_AGENTS_PERMISSION } from "@/lib/community/permissions";
import { audit, credentials, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { agentKind } from "@/lib/session-reach";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
const noStore = { "cache-control": "no-store" };

/**
 * My agents: the agents I gave rise to, answer for, or am served by, each with
 * the words that were said, read from the wheel. `can` says what I may do
 * with each one, by the relation the wheel holds. `can.steer`: I steer a session,
 * so I can give an agent full reach.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  if (gate.identity.system) return NextResponse.json({ agents: [], can: { define: false, steer: false }, note: "A shared token has no agents. Sign in as a person." }, { headers: noStore });
  try {
    const [reading, manages, define, steer] = await Promise.all([wheel().kinship.of(gate.identity.person.id), may(gate.identity, "manage_people"), may(gate.identity, DEFINE_AGENTS_PERMISSION), steersASession(gate.identity.person)]);
    const agents = await Promise.all(
      (reading ? agentsOfPerson(reading) : []).map(async (agent) => {
        const tokens = manages || agent.answers_for !== undefined;
        const [node, live] = await Promise.all([
          wheel().nodes.get(agent.id).catch(() => null),
          tokens ? credentials().list(agent.id).then((list) => list.filter((t) => !t.revoked_at).length) : Promise.resolve(undefined),
        ]);
        const seat = personFromNode(node);
        const kind = seat ? agentKind(seat) : null;
        const own = node?.metadata?.grants;
        // The same rule as POST …/tokens: without manage_people, only for a Participant that holds no permission of its own.
        const plain = seat?.role === DEFINED_AGENT_ROLE && !(Array.isArray(own) && own.length > 0);
        return {
          ...agent,
          ...(agent.served_by ? { served_by: { ...agent.served_by, sessions: heldToday(agent.served_by.sessions, steer) } } : {}),
          ...(kind ? { kind } : {}),
          // A deactivated agent keeps its relations; its tokens open nothing.
          status: seat?.status === "deactivated" ? "deactivated" : "active",
          can: { relate: manages || agent.gave_rise_to !== undefined || agent.answers_for !== undefined, tokens, generate: tokens && seat?.status !== "deactivated" && (manages || plain) },
          // Why its token is an admin's to generate, for a person who answers for it: its role, or a permission of its own.
          ...(tokens && !manages && !plain && seat ? { token_by_admin: seat.role !== DEFINED_AGENT_ROLE ? { reason: "role", role_label: isRole(seat.role) ? ROLE_LABELS[seat.role] : seat.role } : { reason: "grant" } } : {}),
          ...(live !== undefined ? { live_tokens: live } : {}),
        };
      }),
    );
    return NextResponse.json({ agents, can: { define, steer } }, { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "identity/agents");
  }
}

/**
 * I define an agent I made: its name, and in my own words that it comes from
 * me, that I answer for it and that it serves me. The wheel writes its seat
 * and its relations together, or nothing. Needs `define_agents`. The agent
 * holds the role Participant; its token is generated afterwards, by whoever
 * answers for it (`/api/identity/agents/<id>/tokens`).
 *
 * The relations name the one defining it. Whoever holds `manage_people` may
 * also name another person as its origin or as the person it serves, in their
 * own words. Nobody names another person as answering for it here: that is
 * said afterwards, by whoever manages people (lib/agent-kinship.ts).
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: DEFINE_AGENTS_PERMISSION });
  if (gate.response) return gate.response;
  if (gate.identity.system) return NextResponse.json({ error: "Sign in as a person to define an agent" }, { status: 403, headers: noStore });
  const me = gate.identity.person;
  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("not an object");
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Body must be a JSON object" }, { status: 400, headers: noStore });
  }
  const { agent, ...relations } = body;
  const given = agent && typeof agent === "object" && !Array.isArray(agent) ? (agent as Record<string, unknown>) : {};
  const name = typeof given.name === "string" ? given.name.trim().slice(0, 120) : "";
  if (!name) return NextResponse.json({ error: "agent.name is required: what the agent is called" }, { status: 400, headers: noStore });
  const extra = Object.keys(given).filter((key) => key !== "name");
  if (extra.length) {
    return NextResponse.json({ error: `An agent you define is given a name and nothing else here. It holds the role ${ROLE_LABELS[DEFINED_AGENT_ROLE]}; an admin changes that afterwards.`, issues: extra.map((key) => `agent.${key}: not given here`) }, { status: 400, headers: noStore });
  }
  const stated = statementBy(me.id, relations);
  if (!stated.ok) return NextResponse.json({ error: stated.error, issues: stated.issues }, { status: stated.status, headers: noStore });
  const origins = stated.input.comes_from ?? [];
  if (!origins.some((origin) => origin.person_id === me.id)) {
    return NextResponse.json({ error: "Defining an agent says it comes from you", issues: ["comes_from: say in your own words that the agent comes from you"] }, { status: 400, headers: noStore });
  }
  const refused = statementRefusal(stated.input, { personId: me.id, manages: await may(gate.identity, "manage_people"), defining: true });
  if (refused) return NextResponse.json({ error: refused.error, issues: refused.issues }, { status: refused.status, headers: noStore });
  try {
    const beyond = await beyondWhatTheyHold(me, stated.input);
    if (beyond) return NextResponse.json({ error: beyond.error, issues: beyond.issues }, { status: beyond.status, headers: noStore });
    const written = await wheel().kinship.defineAgent({ agent: { name, role: DEFINED_AGENT_ROLE }, ...stated.input, comes_from: origins });
    const person = personFromNode(written.node);
    await audit(gate.identity, "person.created", { type: "person", id: written.node.id }, { name, role: DEFINED_AGENT_ROLE, agent: true, defined: true, relations: written.edges.map((edge) => edge.relationship_type) }, request);
    const reading = await wheel().kinship.of(written.node.id);
    return NextResponse.json({ agent: person, ...(reading ? { relations: await agentRelationsNow(reading) } : {}) }, { status: 201, headers: noStore });
  } catch (err) {
    const refusal = kinshipRefusal(err);
    if (refusal) return NextResponse.json(refusal, { status: 400, headers: noStore });
    return wheelFailure(err, "identity/agents define");
  }
}
