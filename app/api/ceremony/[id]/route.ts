import { NextResponse } from "next/server";
import { closingOf, episodeOf } from "@medicine-wheel/client";
import { circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { handoffsFor } from "@/lib/agent-handoff";
import { may, requireIdentity, wheelFailure } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { circleFor, readsAgentReaders } from "@/lib/agent-kinship";
import { circleNamedNow } from "@/lib/person-circle-rename";
import { foldReactions, splitResponses } from "@/lib/turn-response";
import { roomEpisodeSummary } from "@/lib/room-episode";
import { wheel } from "@/lib/wheel";
import { matchCeremonyId, MIN_ID_PREFIX, UUID_LENGTH } from "@/app/chronicle/lib/wheelRefView";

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
    let ceremony = await wheel().ceremonies.get(id);
    // A reference may name a ceremony by the start of its UUID (SPEC §9.2):
    // the one ceremony it names answers, under its whole id. The read rule
    // below applies to it exactly as to a whole id.
    if (!ceremony && /^[0-9a-f][0-9a-f-]*$/i.test(id) && id.length >= MIN_ID_PREFIX && id.length < UUID_LENGTH) {
      const all = (await wheel().ceremonies.list({ limit: "all" })).items;
      const match = matchCeremonyId(id, all.map((c) => c.id));
      ceremony = match.id ? (all.find((c) => c.id === match.id) ?? null) : null;
    }
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const cid = ceremony.id;
    // An agent that sees the circle through a person it serves reads the ceremony; it speaks only from its own seat (`can` below).
    const canRead = ceremonyReader(gate.identity, { agentView: true });
    if (!(await canRead(ceremony))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    // Whether this reader is here by the rule every other door applies, or only through the agent's view.
    // A door that does not take the view (asking the memory) would refuse the second, so `can` does not offer it.
    const readsWithoutTheView = await ceremonyReader(gate.identity)(ceremony);
    const [beats, diary, closings, edges, circleRecords] = await Promise.all([
      wheel().beats.list({ ceremony: cid, limit: "all" }),
      wheel().diary.list({ ceremony_id: cid, limit: "all" }),
      wheel().ceremonies.list({ closes: cid, limit: "all" }),
      ceremony.circle_id ? wheel().edges.list({ to: ceremony.circle_id, limit: "all" }) : Promise.resolve(null),
      ceremony.circle_id ? wheel().ceremonies.list({ circle_id: ceremony.circle_id, limit: "all" }) : Promise.resolve(null),
    ]);
    // The circle's other ceremonies, oldest first, so the room can lead to the one before and the one after (jgwill/Miadi#1061).
    const closedIds = new Set((circleRecords?.items ?? []).map((c) => c.closes).filter((x): x is string => typeof x === "string"));
    const openings = (circleRecords?.items ?? []).filter((c) => !c.closes);
    const readable = await Promise.all(openings.map(async (c) => ((await canRead(c)) ? c : null)));
    const siblings = readable
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
      .map((c) => ({ id: c.id, timestamp: c.timestamp, type: c.type, direction: c.direction, intention: c.intentions?.[0] ?? "", closed: closedIds.has(c.id) }));
    // Why the room exists: the episode it serves, as its folder names it (title, goal, status). Absent when the folder cannot be read here.
    const bound = episodeOf(ceremony);
    const episodeSummary = roomEpisodeSummary(bound?.episode_path);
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
    // Human or agent as the directory says it, which is not always what the id's prefix says (jgwill/Miadi#1061).
    const beings: Record<string, "human" | "agent"> = {};
    await Promise.all(
      [...ids].map(async (pid) => {
        if (!pid.startsWith("node:") && !pid.startsWith("system:")) return;
        const person = personFromNode(await wheel().nodes.get(pid).catch(() => null));
        if (person) {
          names[pid] = person.name;
          beings[pid] = (person as { being?: unknown }).being === "agent" ? "agent" : "human";
        }
      }),
    );
    const who = gate.identity;
    const me = who?.person ?? null;
    const isMember = me ? memberships.some((m) => m.person_id === me.id) || ceremony.participants.includes(me.id) : false;
    const isFacilitator = me ? memberships.some((m) => m.person_id === me.id && m.role === "facilitator") || circle?.facilitator_id === me.id || me.role === "admin" : false;
    // A person's answer to a turn (makes sense, or not) is a beat too. It is shown under the turn it answers (lib/turn-response.ts).
    const { turns, responses, reactions } = splitResponses(beats.items);
    const seats = new Set([...memberships.filter((m) => m.role === "facilitator").map((m) => m.person_id), ...(circle?.facilitator_id ? [circle.facilitator_id] : [])]);
    // Through may(), as the write routes check it: the role, the community's
    // role grants, and this person's own grants. jgwill/Miadi#698
    const [speaks, witnesses, facilitates, asks] = me
      ? await Promise.all(["create_beats", "witness", "facilitate_ceremony", "ask_memory"].map((p) => may(who!, p)))
      : [false, false, false, false];
    return NextResponse.json(
      {
        ceremony,
        episode: bound ? { ...bound, ...(episodeSummary ? { summary: episodeSummary } : {}) } : null,
        siblings,
        subject,
        circle: circle ? { ...circleFor(circleNamedNow(circle, circle.person_id && names[circle.person_id] ? { id: circle.person_id, name: names[circle.person_id]! } : null), !!who && readsAgentReaders(who, circle, memberships)), members: memberships.map((m) => ({ ...m, name: names[m.person_id] ?? m.person_id })) } : null,
        // `facilitator_witnessed`: a facilitator of the circle witnessed this turn. For a Page post turn that is the approval of that exact version (jgwill/Miadi#642).
        turns: turns.map((t) => ({ ...t, speaker_name: t.speaker ? (names[t.speaker] ?? t.speaker) : undefined, witness_names: (t.witnesses ?? []).map((w) => names[w] ?? w), facilitator_witnessed: (t.witnesses ?? []).some((w) => seats.has(w)), responses: (responses[t.id] ?? []).map((r) => ({ ...r, speaker_name: r.speaker ? (names[r.speaker] ?? r.speaker) : undefined })), reactions: foldReactions(reactions[t.id] ?? []).map((r) => ({ reaction: r.reaction, people: r.people.map((pid) => ({ id: pid, name: names[pid] ?? pid })) })) })),
        diary: diary.items,
        // What a facilitator's revision or approval handed to the post's agent, sent or not (lib/agent-handoff.ts).
        handoffs: (await handoffsFor(cid)).map(({ id, at, kind, turn_id, agent_name, status, detail, run_id }) => ({ id, at, kind, turn_id, agent_name, status, detail, run_id })),
        closing: closings.items[0] ?? null,
        closed: closings.items.length > 0,
        names,
        beings,
        me: me ? { id: me.id, name: me.name, role: me.role, member: isMember, facilitator: isFacilitator } : null,
        // What the page may offer: a seat in the circle AND the role's permission,
        // the same two facts the write routes enforce. A button the route would
        // refuse is a broken promise, not an affordance.
        can: {
          speak: (isMember || isFacilitator) && speaks,
          witness: (isMember || isFacilitator) && witnesses,
          // Answering a turn is speaking (turns/[beatId]/respond/route.ts).
          respond: (isMember || isFacilitator) && speaks,
          diary: (isMember || isFacilitator) && speaks,
          close: isFacilitator && facilitates && closings.items.length === 0,
          // The memory route checks the read rule again, without the agent's view: a reader here only through it is not offered the question.
          ask: asks && readsWithoutTheView,
        },
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "ceremony read");
  }
}
