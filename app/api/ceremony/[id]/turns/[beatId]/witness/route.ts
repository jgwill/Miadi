import { NextResponse } from "next/server";
import { episodeOf } from "@medicine-wheel/client";
import { circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { handOff, type HandoffRecord } from "@/lib/agent-handoff";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { parsePagePost } from "@/lib/page-post";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string; beatId: string }> };

/**
 * Witness a turn: my node id joins the beat's `witnesses` (a set). Needs `witness`
 * and a seat in the ceremony, as speaking does (turns/route.ts), and the ceremony
 * still open. A speaker cannot witness their own turn.
 *
 * A facilitator's witness on a Page post is its approval (jgwill/Miadi#642), and
 * it is handed to the agent who spoke the post to publish (lib/agent-handoff.ts).
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "witness" });
  if (gate.response) return gate.response;
  const { id, beatId } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to witness" }, { status: 403 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const circle = ceremony.circle_id ? circleFromNode(await wheel().nodes.get(ceremony.circle_id)) : null;
    const members = ceremony.circle_id ? membersOf(ceremony.circle_id, (await wheel().edges.list({ to: ceremony.circle_id, limit: "all" })).items) : [];
    const facilitates = members.some((m) => m.person_id === me.id && m.role === "facilitator") || circle?.facilitator_id === me.id;
    const seated = ceremony.participants.includes(me.id) || me.role === "admin" || members.some((m) => m.person_id === me.id) || facilitates;
    if (!seated) return NextResponse.json({ error: "Only those seated in the circle may witness" }, { status: 403 });
    const closed = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (closed.items.length) return NextResponse.json({ error: "The ceremony is closed" }, { status: 409 });
    const beat = await wheel().beats.get(beatId);
    if (!beat || !beat.ceremonies?.includes(id)) return NextResponse.json({ error: `No turn ${beatId} in ceremony ${id}` }, { status: 404 });
    if (beat.speaker === me.id) return NextResponse.json({ error: "You spoke this turn; another witnesses it" }, { status: 409 });
    const already = (beat.witnesses ?? []).includes(me.id);
    const witnessed = await wheel().beats.witness(beatId, { witnesses: [me.id] });
    await audit(gate.identity, "turn.witnessed", { type: "beat", id: beatId }, { ceremony_id: id, speaker: beat.speaker ?? null }, request);
    let handoff: HandoffRecord | null = null;
    const post = parsePagePost(beat.prose ?? beat.description);
    if (facilitates && !already && post?.kind === "proposal" && beat.speaker) {
      const agent = personFromNode(await wheel().nodes.get(beat.speaker).catch(() => null));
      const episode = episodeOf(ceremony);
      handoff = await handOff({
        kind: "publish",
        turnId: beatId,
        postTurn: beat,
        post,
        ceremonyId: id,
        circleName: circle?.name ?? null,
        episodePath: episode?.episode_path ?? null,
        episodeNumber: episode?.episode_number ?? null,
        facilitatorName: me.name,
        agentName: agent?.name ?? beat.speaker,
      });
    }
    return NextResponse.json({ turn: witnessed, handoff }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony witness");
  }
}
