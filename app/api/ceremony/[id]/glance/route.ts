import { NextResponse } from "next/server";
import { circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { readableFromPhonePage } from "@/lib/phone-page-origin";
import { splitResponses } from "@/lib/turn-response";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type RouteContext = { params: Promise<{ id: string }> };
type Seat = { name: string; being: "human" | "agent"; facilitates: boolean };

const NO_STORE = { "cache-control": "no-store" };

/**
 * GET /api/ceremony/<id>/glance — which ceremony this is, for a person who speaks in it from somewhere else:
 * its intentions in full, its circle, who is seated, and how many turns were spoken, by whom the last one and when
 * (jgwill/Miadi#1197, Episode 587, take 261223173153).
 *
 * Read by whoever reads the ceremony, signed in: the rule of `GET /api/ceremony/<id>`. It is also the one door the
 * companion's phone page may read from its own address, with the sign-in the person has here. So it says no word of
 * a turn, of the diary or of the closing, and no id of a person: those stay on the ceremony's own page.
 */
export async function GET(request: Request, context: RouteContext) {
  return readableFromPhonePage(request, await glance(request, (await context.params).id));
}

async function glance(request: Request, id: string): Promise<NextResponse> {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404, headers: NO_STORE });
    if (!(await ceremonyReader(gate.identity, { agentView: true })(ceremony))) {
      return NextResponse.json({ error: "This ceremony's circle is not open to you", reader: gate.identity.person.name }, { status: 403, headers: NO_STORE });
    }
    const [beats, closings, node, edges] = await Promise.all([
      wheel().beats.list({ ceremony: ceremony.id, limit: "all" }),
      wheel().ceremonies.list({ closes: ceremony.id, limit: 1 }),
      ceremony.circle_id ? wheel().nodes.get(ceremony.circle_id) : null,
      ceremony.circle_id ? wheel().edges.list({ to: ceremony.circle_id, limit: "all" }) : null,
    ]);
    const circle = circleFromNode(node);
    const members = circle && edges ? membersOf(circle.id, edges.items) : [];
    const facilitators = new Set([...members.filter((m) => m.role === "facilitator").map((m) => m.person_id), ...(circle?.facilitator_id ? [circle.facilitator_id] : [])]);
    const turns = splitResponses(beats.items).turns;
    const last = turns.at(-1); // splitResponses puts them in the order they were spoken

    const people = new Map<string, Pick<Seat, "name" | "being">>();
    const seatedIds = [...new Set([...members.map((m) => m.person_id), ...ceremony.participants])];
    await Promise.all(
      [...new Set([...seatedIds, ...(last?.speaker ? [last.speaker] : [])])].map(async (pid) => {
        const person = personFromNode(await wheel().nodes.get(pid).catch(() => null));
        if (person) people.set(pid, { name: person.name, being: (person as { being?: unknown }).being === "agent" ? "agent" : "human" });
      }),
    );
    // Who facilitates first, then the people, then the agents, each by name.
    const seated = seatedIds
      .flatMap((pid): Seat[] => (people.has(pid) ? [{ ...people.get(pid)!, facilitates: facilitators.has(pid) }] : []))
      .sort((a, b) => Number(b.facilitates) - Number(a.facilitates) || Number(a.being === "agent") - Number(b.being === "agent") || a.name.localeCompare(b.name));

    return NextResponse.json(
      {
        ceremony: { id: ceremony.id, type: ceremony.type, direction: ceremony.direction, opened: ceremony.timestamp, closed: closings.items.length > 0, intentions: ceremony.intentions },
        circle: circle ? { id: circle.id, name: circle.name } : null,
        seated,
        // Seats whose person the wheel no longer names: counted, so the list never reads as whole when it is not.
        unnamed: seatedIds.length - seated.length,
        turns: { count: turns.length, last: last ? { by: (last.speaker && people.get(last.speaker)?.name) || null, at: last.timestamp } : null },
      },
      { headers: NO_STORE },
    );
  } catch (err) {
    return wheelFailure(err, "ceremony glance");
  }
}
