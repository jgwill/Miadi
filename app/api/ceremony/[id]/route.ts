import { NextResponse } from "next/server";
import { closingOf, episodeOf } from "@medicine-wheel/client";
import { circleFromNode, hasPermission, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { canReadCeremony } from "@/lib/ceremony-access";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * One ceremony, whole: the record, its episode, its circle and members, its
 * turns (beats naming it, with speaker and witnesses resolved to names), its
 * diary entries, and its closing if any. What the circle sees when it enters.
 */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    if (!(await canReadCeremony(gate.identity, ceremony))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const [beats, diary, closings, edges] = await Promise.all([
      wheel().beats.list({ ceremony: id, limit: "all" }),
      wheel().diary.list({ ceremony_id: id, limit: "all" }),
      wheel().ceremonies.list({ closes: id, limit: "all" }),
      ceremony.circle_id ? wheel().edges.list({ limit: "all" }) : Promise.resolve(null),
    ]);
    const circleNode = ceremony.circle_id ? await wheel().nodes.get(ceremony.circle_id) : null;
    // What the ceremony gathers around (`subject_id`, @medicine-wheel 0.15.5): a review's node carries its public page. #682
    const subjectNode = ceremony.subject_id ? await wheel().nodes.get(ceremony.subject_id).catch(() => null) : null;
    const subjectUrl = typeof subjectNode?.metadata?.public_url === "string" ? subjectNode.metadata.public_url : undefined;
    const subject = ceremony.subject_id
      ? { id: ceremony.subject_id, name: subjectNode?.name ?? ceremony.subject_id, kind: typeof subjectNode?.metadata?.kind === "string" ? subjectNode.metadata.kind : undefined, ...(subjectUrl ? { url: subjectUrl } : {}) }
      : null;
    const circle = circleFromNode(circleNode);
    const memberships = circle && edges ? membersOf(circle.id, edges.items) : [];
    const ids = new Set<string>([...memberships.map((m) => m.person_id), ...ceremony.participants, ...beats.items.flatMap((b) => [b.speaker ?? "", ...(b.witnesses ?? [])])].filter(Boolean));
    const names: Record<string, string> = {};
    await Promise.all(
      [...ids].map(async (pid) => {
        if (!pid.startsWith("node:") && !pid.startsWith("system:")) return;
        const person = personFromNode(await wheel().nodes.get(pid).catch(() => null));
        if (person) names[pid] = person.name;
      }),
    );
    const who = gate.identity;
    const me = who?.person ?? null;
    const isMember = me ? memberships.some((m) => m.person_id === me.id) || ceremony.participants.includes(me.id) : false;
    const isFacilitator = me ? memberships.some((m) => m.person_id === me.id && m.role === "facilitator") || circle?.facilitator_id === me.id || me.role === "admin" : false;
    const turns = [...beats.items].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));
    return NextResponse.json(
      {
        ceremony,
        episode: episodeOf(ceremony),
        subject,
        circle: circle ? { ...circle, members: memberships.map((m) => ({ ...m, name: names[m.person_id] ?? m.person_id })) } : null,
        turns: turns.map((t) => ({ ...t, speaker_name: t.speaker ? (names[t.speaker] ?? t.speaker) : undefined, witness_names: (t.witnesses ?? []).map((w) => names[w] ?? w) })),
        diary: diary.items,
        closing: closings.items[0] ?? null,
        closed: closings.items.length > 0,
        names,
        me: me ? { id: me.id, name: me.name, role: me.role, member: isMember, facilitator: isFacilitator } : null,
        // What the page may offer: a seat in the circle AND the role's permission,
        // the same two facts the write routes enforce. A button the route would
        // refuse is a broken promise, not an affordance.
        can: {
          speak: (isMember || isFacilitator) && !!me && hasPermission(me.role, "create_beats"),
          witness: (isMember || isFacilitator) && !!me && hasPermission(me.role, "witness"),
          diary: (isMember || isFacilitator) && !!me && hasPermission(me.role, "create_beats"),
          close: isFacilitator && !!me && hasPermission(me.role, "facilitate_ceremony") && closings.items.length === 0,
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "ceremony read");
  }
}
