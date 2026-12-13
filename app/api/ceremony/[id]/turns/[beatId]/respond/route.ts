import { NextResponse } from "next/server";
import { circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure, type Identity } from "@/lib/identity";
import { holdsReaction, isKind, isReactionKey, KINDS, REACTION_KEYS, REACTIONS, reactionMethod, reactionOf, reactionProse, RESPONSE_PRODUCER, responseOf, responseProse, STANCE_LABEL } from "@/lib/turn-response";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string; beatId: string }> };

/**
 * Answer a turn: it makes sense, or it does not, with an optional note, or a
 * reply with a note and no judgment (lib/turn-response.ts). The answer is a turn
 * spoken by the person, so it needs what speaking needs (turns/route.ts):
 * `create_beats`, a seat in the circle, and the ceremony still open. Nobody
 * judges their own turn. A reply is allowed on one's own turn, so Mia and Ava
 * answer under the turn a person answered. Nothing answers an answer.
 *
 *   POST { stance: "makes-sense" | "does-not-make-sense" | "reply", note?: string }
 *
 * Or give or take back a relational reaction (`REACTIONS`, one per direction),
 * which judges nothing and says no words. Nobody reacts to their own turn. A
 * reaction already held, or one taken back that was not held, writes nothing.
 *
 *   POST { reaction: "light" | "growth" | "reflection" | "gratitude", on: boolean }
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "create_beats" });
  if (gate.response) return gate.response;
  const { id, beatId } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to answer a turn" }, { status: 403 });
  let body: { stance?: unknown; note?: unknown; reaction?: unknown; on?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (body.reaction !== undefined) return react(request, gate.identity, id, beatId, body.reaction, body.on);
  if (!isKind(body.stance)) return NextResponse.json({ error: `stance is one of ${KINDS.join(", ")}` }, { status: 400 });
  const stance = body.stance;
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : undefined;
  if (stance === "reply" && !note) return NextResponse.json({ error: "A reply needs a note: what you say" }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const closed = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (closed.items.length) return NextResponse.json({ error: "The ceremony is closed" }, { status: 409 });
    const circle = ceremony.circle_id ? circleFromNode(await wheel().nodes.get(ceremony.circle_id)) : null;
    const members = ceremony.circle_id ? membersOf(ceremony.circle_id, (await wheel().edges.list({ to: ceremony.circle_id, limit: "all" })).items) : [];
    const facilitates = members.some((m) => m.person_id === me.id && m.role === "facilitator") || circle?.facilitator_id === me.id;
    const seated = ceremony.participants.includes(me.id) || me.role === "admin" || members.some((m) => m.person_id === me.id) || facilitates;
    if (!seated) return NextResponse.json({ error: "Only those seated in the circle may answer a turn" }, { status: 403 });
    const turn = await wheel().beats.get(beatId);
    if (!turn || !turn.ceremonies?.includes(id)) return NextResponse.json({ error: `No turn ${beatId} in ceremony ${id}` }, { status: 404 });
    if (responseOf(turn)) return NextResponse.json({ error: "That is an answer. Answer the turn it answers" }, { status: 409 });
    if (turn.speaker === me.id && stance !== "reply") return NextResponse.json({ error: "You spoke this turn. Someone else judges it, and you may reply" }, { status: 409 });
    const speakerName = turn.speaker ? (personFromNode(await wheel().nodes.get(turn.speaker).catch(() => null))?.name ?? undefined) : undefined;
    const prose = responseProse(stance, speakerName, note);
    const beat = await wheel().beats.create({
      direction: ceremony.direction,
      title: stance === "reply" ? `${me.name} replies` : `${me.name}: ${STANCE_LABEL[stance].toLowerCase()}`,
      description: prose.length > 240 ? `${prose.slice(0, 237)}…` : prose,
      prose,
      ceremonies: [id],
      learnings: [],
      relations_honored: [me.id, ...(turn.speaker && turn.speaker !== me.id ? [turn.speaker] : [])],
      speaker: me.id,
      origin: { producer: RESPONSE_PRODUCER, source_ref: beatId, method: stance },
    });
    // An answer is a turn spoken. The audit vocabulary (@medicine-wheel/community-identity) has no other name for it.
    await audit(gate.identity, "turn.spoken", { type: "beat", id: beat.id }, { ceremony_id: id, turn_id: beatId, stance, speaker: turn.speaker ?? null }, request);
    return NextResponse.json({ response: { ...responseOf(beat), speaker_name: me.name } }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony answer");
  }
}

/** Give (`on: true`) or take back a reaction on a turn, under the same seat rule as an answer. */
async function react(request: Request, identity: Identity, id: string, beatId: string, reaction: unknown, on: unknown) {
  if (!isReactionKey(reaction)) return NextResponse.json({ error: `reaction is one of ${REACTION_KEYS.join(", ")}` }, { status: 400 });
  if (typeof on !== "boolean") return NextResponse.json({ error: "on is true (give it) or false (take it back)" }, { status: 400 });
  const me = identity.person;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const closed = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (closed.items.length) return NextResponse.json({ error: "The ceremony is closed" }, { status: 409 });
    const circle = ceremony.circle_id ? circleFromNode(await wheel().nodes.get(ceremony.circle_id)) : null;
    const members = ceremony.circle_id ? membersOf(ceremony.circle_id, (await wheel().edges.list({ to: ceremony.circle_id, limit: "all" })).items) : [];
    const facilitates = members.some((m) => m.person_id === me.id && m.role === "facilitator") || circle?.facilitator_id === me.id;
    const seated = ceremony.participants.includes(me.id) || me.role === "admin" || members.some((m) => m.person_id === me.id) || facilitates;
    if (!seated) return NextResponse.json({ error: "Only those seated in the circle may react to a turn" }, { status: 403 });
    const turn = await wheel().beats.get(beatId);
    if (!turn || !turn.ceremonies?.includes(id)) return NextResponse.json({ error: `No turn ${beatId} in ceremony ${id}` }, { status: 404 });
    if (responseOf(turn) || reactionOf(turn)) return NextResponse.json({ error: "That is an answer. React to the turn it answers" }, { status: 409 });
    if (turn.speaker === me.id) return NextResponse.json({ error: "You spoke this turn. The others react to it" }, { status: 409 });
    const records = (await wheel().beats.list({ ceremony: id, limit: "all" })).items.map(reactionOf).filter((r): r is NonNullable<typeof r> => r !== null && r.turn_id === beatId);
    const holds = holdsReaction(records, me.id, reaction);
    const answer = { reaction, on, turn_id: beatId };
    if (holds === on) return NextResponse.json({ reaction: { ...answer, changed: false } }, { headers: { "cache-control": "no-store" } });
    const speakerName = turn.speaker ? (personFromNode(await wheel().nodes.get(turn.speaker).catch(() => null))?.name ?? undefined) : undefined;
    const prose = reactionProse(reaction, on, speakerName);
    const label = REACTIONS.find((r) => r.key === reaction)!.label;
    const beat = await wheel().beats.create({
      direction: ceremony.direction,
      title: `${me.name}: ${label.toLowerCase()}${on ? "" : ", taken back"}`,
      description: prose,
      prose,
      ceremonies: [id],
      learnings: [],
      relations_honored: [me.id, ...(turn.speaker ? [turn.speaker] : [])],
      speaker: me.id,
      origin: { producer: RESPONSE_PRODUCER, source_ref: beatId, method: reactionMethod(reaction, on) },
    });
    // A reaction says no words, so it is not a turn spoken: /api/identity/stats counts those. The closed audit
    // vocabulary (@medicine-wheel/community-identity) has no word for it yet; witnessing is the nearest act.
    await audit(identity, "turn.witnessed", { type: "beat", id: beat.id }, { ceremony_id: id, turn_id: beatId, reaction, on, speaker: turn.speaker ?? null }, request);
    return NextResponse.json({ reaction: { ...answer, changed: true, id: beat.id } }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony reaction");
  }
}
