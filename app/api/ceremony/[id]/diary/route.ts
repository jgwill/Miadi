import { NextResponse } from "next/server";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";
import { canReadCeremony } from "@/lib/ceremony-access";
import { MEDIA_FORM, piecesToKeep, sentPieces } from "@/app/chronicle/lib/keptPieces";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

const PHASES = ["miigwechiwendam", "nindokendaan", "ningwaab", "nindoodam", "migwech"] as const;
const ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"] as const;

/** The diary a ceremony carries: entries on the wheel that name this ceremony. */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: 'Ceremony not found' }, { status: 404 });
    // Reading only: writing an entry (POST below) keeps the rule without the agent's view.
    if (!(await canReadCeremony(gate.identity, ceremony, { agentView: true }))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const page = await wheel().diary.list({ ceremony_id: id, limit: "all" });
    return NextResponse.json({ entries: page.items, count: page.count }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony diary list");
  }
}

/**
 * Write into the ceremony's diary in my own voice. Needs `create_beats` (the same right as speaking). The finished pieces
 * it speaks about, sent as `media` or named in its words, are kept as the entry's `media` (jgwill/Miadi#1430).
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "create_beats" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const me = gate.identity.person;
  let body: { phase?: unknown; entryType?: unknown; content?: unknown; tags?: unknown; media?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const phase = typeof body.phase === "string" ? body.phase : "nindokendaan";
  const entryType = typeof body.entryType === "string" ? body.entryType : "reflection";
  const content = typeof body.content === "string" ? body.content.trim() : "";
  if (!(PHASES as readonly string[]).includes(phase)) return NextResponse.json({ error: `phase must be one of ${PHASES.join(", ")}` }, { status: 400 });
  if (!(ENTRY_TYPES as readonly string[]).includes(entryType)) return NextResponse.json({ error: `entryType must be one of ${ENTRY_TYPES.join(", ")}` }, { status: 400 });
  if (!content) return NextResponse.json({ error: "content is required" }, { status: 400 });
  const sent = sentPieces(body.media);
  if (!sent) return NextResponse.json({ error: MEDIA_FORM }, { status: 400 });
  try {
    const ceremony = await wheel().ceremonies.get(id);
    if (!ceremony) return NextResponse.json({ error: `No ceremony ${id}` }, { status: 404 });
    if (!(await canReadCeremony(gate.identity, ceremony))) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const media = await piecesToKeep(request, sent, content);
    const entry = await wheel().diary.create({
      participant: me.id,
      agent: "miadi",
      phase: phase as (typeof PHASES)[number],
      entryType: entryType as (typeof ENTRY_TYPES)[number],
      content,
      ceremony_id: id,
      ...(media.length ? { media } : {}),
      ...(ceremony.episode_path ? { chronicle: `chronicle:${ceremony.episode_path}` } : {}),
      metadata: { participant_name: me.name, ...(Array.isArray(body.tags) ? { tags: body.tags.filter((t): t is string => typeof t === "string") } : {}) },
    });
    await audit(gate.identity, "diary.written", { type: "diary", id: entry.id }, { ceremony_id: id, phase, entryType }, request);
    return NextResponse.json({ entry }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "ceremony diary write");
  }
}
