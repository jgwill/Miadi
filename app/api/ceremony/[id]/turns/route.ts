import { NextResponse } from "next/server";
import { episodeOf } from "@medicine-wheel/client";
import { circleFromNode, membersOf, personFromNode } from "@medicine-wheel/community-identity";
import { handOff, postTurnFor, revisionVersion, type HandoffRecord } from "@/lib/agent-handoff";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { MEDIA_FORM, piecesToKeep, sentPieces } from "@/app/chronicle/lib/keptPieces";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * Speak: one turn in the circle is one beat on the wheel, naming the ceremony
 * in `ceremonies[]`, the speaker in `speaker`, and the speaker among the
 * relations honoured. Needs `create_beats` and a seat in the circle.
 *
 * The finished pieces it speaks about, sent as `media` or named in its words, are
 * kept as the beat's `media` (app/chronicle/lib/keptPieces.ts, jgwill/Miadi#1430).
 *
 * A facilitator's "Revision for vN: …" on a Page post is handed to the agent
 * who spoke that post (lib/agent-handoff.ts). The reply carries the record.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "create_beats" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to speak" }, { status: 403 });
  let body: { said?: unknown; title?: unknown; learnings?: unknown; media?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const said = typeof body.said === "string" ? body.said.trim() : "";
  if (!said) return NextResponse.json({ error: "said is required: what was spoken" }, { status: 400 });
  const sent = sentPieces(body.media);
  if (!sent) return NextResponse.json({ error: MEDIA_FORM }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    const closed = await wheel().ceremonies.list({ closes: id, limit: 1 });
    if (closed.items.length) return NextResponse.json({ error: "The ceremony is closed" }, { status: 409 });
    const circle = ceremony.circle_id ? circleFromNode(await wheel().nodes.get(ceremony.circle_id)) : null;
    const members = ceremony.circle_id ? membersOf(ceremony.circle_id, (await wheel().edges.list({ to: ceremony.circle_id, limit: "all" })).items) : [];
    const facilitates = members.some((m) => m.person_id === me.id && m.role === "facilitator") || circle?.facilitator_id === me.id;
    const seated = ceremony.participants.includes(me.id) || me.role === "admin" || members.some((m) => m.person_id === me.id) || facilitates;
    if (!seated) return NextResponse.json({ error: "Only those seated in the circle may speak" }, { status: 403 });
    const title = typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 120) : `${me.name} speaks`;
    const media = await piecesToKeep(request, sent, said);
    const beat = await wheel().beats.create({
      direction: ceremony.direction,
      title,
      description: said.length > 240 ? `${said.slice(0, 237)}…` : said,
      prose: said,
      ceremonies: [id],
      learnings: Array.isArray(body.learnings) ? body.learnings.filter((s): s is string => typeof s === "string") : [],
      relations_honored: [me.id],
      speaker: me.id,
      ...(media.length ? { media } : {}),
      origin: { producer: "miadi:talking-circle", source_ref: id, method: "spoken in the circle" },
    });
    await audit(gate.identity, "turn.spoken", { type: "beat", id: beat.id }, { ceremony_id: id, words: said.split(/\s+/).length }, request);
    let handoff: HandoffRecord | null = null;
    const asked = facilitates ? revisionVersion(said) : null;
    if (asked) {
      const turns = (await wheel().beats.list({ ceremony: id, limit: "all" })).items.filter((t) => t.id !== beat.id);
      const target = postTurnFor(turns, beat.timestamp ?? new Date().toISOString(), asked.version);
      if (target?.turn.speaker) {
        const agent = personFromNode(await wheel().nodes.get(target.turn.speaker).catch(() => null));
        const episode = episodeOf(ceremony);
        handoff = await handOff({
          kind: "revision",
          turnId: beat.id,
          postTurn: target.turn,
          post: target.post,
          ceremonyId: id,
          circleName: circle?.name ?? null,
          episodePath: episode?.episode_path ?? null,
          episodeNumber: episode?.episode_number ?? null,
          facilitatorName: me.name,
          agentName: agent?.name ?? target.turn.speaker,
          revision: said,
        });
      }
    }
    return NextResponse.json({ turn: { ...beat, speaker_name: me.name }, handoff }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony speak");
  }
}
