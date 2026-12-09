import { NextResponse } from "next/server";
import { agentReadersPatch, circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { activePersonIds, answerFrom, readsAgentReaders } from "@/lib/agent-kinship";
import { audit, requireIdentity, wheelFailure, type Identity } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };
const noStore = { "cache-control": "no-store" };

/**
 * Which agents read a circle, and the circle's answer to them (Episode 580,
 * Guillaume 2026-11-24: "it makes sense. So let's go with your position.").
 *
 * A person can let an agent that serves them see the circles they sit in. The
 * other members admitted that person, not the agent, so the circle answers
 * for itself: allowed, refused, or nothing set yet. The wheel keeps the answer
 * on the circle's node and reads back each agent within reach of the circle
 * with the member it reads through. Who may set the answer is checked here.
 *
 * Refusing protects what was said in the circle, so whoever manages the circle
 * may refuse: the facilitator it names, a member seated as facilitator, an
 * admin. Allowing, and returning the circle to no answer, lets agents read:
 * that is for the facilitator the circle names, or an admin.
 */
async function seatIn(identity: Identity, id: string) {
  const node = await wheel().nodes.get(id);
  const circle = circleFromNode(node);
  if (!node || !circle) return null;
  const members = membersOf(id, (await wheel().edges.list({ to: id, limit: "all" })).items);
  const me = identity.person;
  const admin = me.role === "admin";
  const named = circle.facilitator_id === me.id;
  const seatedFacilitator = members.some((m) => m.person_id === me.id && m.role === "facilitator");
  const person = !identity.system;
  return {
    circle,
    read: readsAgentReaders(identity, circle, members),
    can: { refuse: person && (admin || named || seatedFacilitator), allow: person && (admin || named) },
  };
}

/** The circle's answer and the agents within reach of it, for its members. */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const seat = await seatIn(gate.identity, id);
    if (!seat) return NextResponse.json({ error: `No circle ${id}` }, { status: 404, headers: noStore });
    if (!seat.read) return NextResponse.json({ error: `Which agents read ${seat.circle.name} is shown to its members` }, { status: 403, headers: noStore });
    const reading = await wheel().kinship.readersOf(id);
    if (!reading) return NextResponse.json({ error: `No circle ${id}` }, { status: 404, headers: noStore });
    const name = (pid: string) => reading.seats[pid]?.name ?? pid;
    // An agent reads through a member only while that member is active (lib/ceremony-access.ts decides the same).
    const active = await activePersonIds(reading.readers.map((r) => r.through_person_id));
    const facilitator = personFromNode(await wheel().nodes.get(seat.circle.facilitator_id).catch(() => null));
    return NextResponse.json(
      {
        // `facilitator_active`: while nobody has answered, the circle lets its facilitator's agents read, and they read only while the facilitator is active.
        circle: { id: seat.circle.id, name: seat.circle.name, facilitator_id: seat.circle.facilitator_id, facilitator_name: facilitator?.name ?? seat.circle.facilitator_id, facilitator_active: facilitator !== null && facilitator.status !== "deactivated" },
        // Null: nobody has answered yet, and `when_unset` says what the circle answers until then.
        answer: reading.agent_readers ? { ...reading.agent_readers, set_by_name: name(reading.agent_readers.set_by) } : null,
        when_unset: reading.when_unset,
        readers: reading.readers
          .map((r) => ({ agent_id: r.agent_id, agent_name: name(r.agent_id), through_person_id: r.through_person_id, through_person_name: name(r.through_person_id), through_person_active: active.has(r.through_person_id), scope: r.scope, sees: r.sees && active.has(r.through_person_id), sits_in_circle: r.sits_in_circle }))
          .sort((a, b) => a.agent_name.localeCompare(b.agent_name)),
        can: seat.can,
      },
      { headers: noStore },
    );
  } catch (err) {
    return wheelFailure(err, "circle agent readers");
  }
}

/** Set the circle's answer: `{ "answer": "allowed" | "refused" | null }`. Null returns the circle to no answer. */
export async function PUT(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: { answer?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400, headers: noStore });
  }
  const answer = answerFrom(body.answer);
  if (answer === undefined) return NextResponse.json({ error: 'answer must be "allowed", "refused" or null' }, { status: 400, headers: noStore });
  try {
    const seat = await seatIn(gate.identity, id);
    if (!seat) return NextResponse.json({ error: `No circle ${id}` }, { status: 404, headers: noStore });
    if (gate.identity.system) return NextResponse.json({ error: "Sign in as a person: the circle records who answered" }, { status: 403, headers: noStore });
    if (answer === "refused" ? !seat.can.refuse : !seat.can.allow) {
      return NextResponse.json(
        { error: answer === "refused" ? "A facilitator of the circle or an admin refuses the agents of its members" : "The facilitator the circle names, or an admin, lets the agents of its members read it" },
        { status: 403, headers: noStore },
      );
    }
    // The wheel merges a metadata patch and removes a key only on an explicit null, so one key is sent.
    const metadata = { agent_readers: answer === null ? null : agentReadersPatch(answer, gate.identity.person.id).agent_readers };
    const patched = circleFromNode(await wheel().nodes.patch(id, { metadata }));
    await audit(gate.identity, "circle.updated", { type: "circle", id }, { name: seat.circle.name, changed: ["agent_readers"], agent_readers: answer }, request);
    return NextResponse.json({ answer: patched?.agent_readers ?? null }, { headers: noStore });
  } catch (err) {
    return wheelFailure(err, "circle agent readers set");
  }
}
