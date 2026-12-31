import { NextResponse } from "next/server";
import { circleFromNode, circleNode, circlesOf, membersOf, membershipEdge, NewCircleSchema, personFromNode } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { episodeAuthor, NO_AUTHOR, personByRef } from "@/lib/episode-main-circle";
import { actsAsFactory, factoryIdentity } from "@/lib/miadi-factory";
import { wheel } from "@/lib/wheel";
import { EPISODE_PATH } from "@/lib/episode-wheel";
import { circleFor } from "@/lib/agent-kinship";
import { circleNamedNow } from "@/lib/person-circle-rename";

export const runtime = "nodejs";

/** Every circle on the wheel, with member counts and whether I belong. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const [nodes, edges] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })]);
    const mine = new Set(circlesOf(gate.identity.person.id, edges.items).map((m) => m.circle_id));
    const admin = gate.identity.person.role === "admin";
    const includeInactive = admin && new URL(request.url).searchParams.get("all") === "1";
    const names = new Map<string, string>();
    const circles = await Promise.all(
      nodes.items
        .map(circleFromNode)
        .filter((c): c is NonNullable<typeof c> => c !== null)
        .filter((c) => c.active || includeInactive || mine.has(c.id))
        .map(async (c) => {
          if (!names.has(c.facilitator_id)) names.set(c.facilitator_id, personFromNode(await wheel().nodes.get(c.facilitator_id).catch(() => null))?.name ?? c.facilitator_id);
          // A circle's answer to agents is listed for its members, the facilitator it names and an admin (lib/agent-kinship.ts).
          const admitted = admin || mine.has(c.id) || c.facilitator_id === gate.identity.person.id;
          return { ...circleFor(circleNamedNow(c, { id: c.facilitator_id, name: names.get(c.facilitator_id)! }), admitted), facilitator_name: names.get(c.facilitator_id)!, members: membersOf(c.id, edges.items).length, member: mine.has(c.id) };
        }),
    );
    circles.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    return NextResponse.json({ circles, count: circles.length }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circles list");
  }
}

/**
 * Open a circle: a `circle` node, and the opener woven in as its facilitator. Needs `create_circles`.
 * `episode_path` opens it for a chronicle episode, which then names it among its circles (jgwill/medicine-wheel#141).
 * The writer token alone is the Miadi Factory: it opens the circle for `facilitator_id` (a person id or
 * exact name), else MIADI_EPISODE_AUTHOR, so the tide clock and other software open circles (K12).
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "create_circles" });
  if (gate.response) return gate.response;
  const factory = actsAsFactory(gate.identity);
  const actor = factory ? await factoryIdentity() : gate.identity;
  const me = gate.identity.person;
  if (me.id.startsWith("system:") && !factory) return NextResponse.json({ error: "Sign in as a person to open a circle" }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  // An admin may open a circle for someone else: the named person becomes its facilitator and takes the seat.
  const named = (body as { facilitator_id?: unknown } | null)?.facilitator_id;
  const namedRef = typeof named === "string" && named.trim() ? named.trim() : undefined;
  let facilitatorId = me.role === "admin" && namedRef ? namedRef : me.id;
  if (factory) {
    const facilitator = namedRef ? await personByRef(namedRef).catch(() => null) : await episodeAuthor().catch(() => null);
    if (!facilitator) return NextResponse.json({ error: namedRef ? `No active person ${namedRef}` : NO_AUTHOR }, { status: 422 });
    facilitatorId = facilitator.id;
  }
  const parsed = NewCircleSchema.safeParse({ ...(body as object), facilitator_id: facilitatorId });
  if (!parsed.success) return NextResponse.json({ error: "Invalid circle", issues: parsed.error.issues }, { status: 400 });
  // An episode's Root Circle is held by the Miadi Factory: it opens through the episode's own door, which seats its people.
  if (parsed.data.episode_role === "main") {
    return NextResponse.json({ error: "An episode's Root Circle opens through POST /api/chronicle/episodes/<ref>/circle" }, { status: 409 });
  }
  // A person's own circle opens through the person's own door, one per person (miadisabelle/mightyeagle#48).
  if (parsed.data.person_role === "main") {
    return NextResponse.json({ error: "A person's own circle opens through POST /api/identity/people/<id>/circle" }, { status: 409 });
  }
  if (parsed.data.person_id !== undefined && parsed.data.person_id !== facilitatorId && me.role !== "admin") {
    return NextResponse.json({ error: "A circle is given to another person by an admin" }, { status: 403 });
  }
  if (parsed.data.episode_path !== undefined && !EPISODE_PATH.test(parsed.data.episode_path)) {
    return NextResponse.json({ error: "Invalid episode_path", message: "episode_path names an episode folder, e.g. 2026-09-17-episode-349-…" }, { status: 400 });
  }
  try {
    if (facilitatorId !== me.id) {
      const facilitator = personFromNode(await wheel().nodes.get(facilitatorId).catch(() => null));
      if (!facilitator) return NextResponse.json({ error: `No person ${facilitatorId}` }, { status: 404 });
      if (facilitator.status === "deactivated") return NextResponse.json({ error: `${facilitator.name} is deactivated` }, { status: 409 });
    }
    const node = circleNode(parsed.data);
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "circle", ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata });
    const edge = membershipEdge(facilitatorId, created.id, "facilitator");
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    await audit(actor, "circle.created", { type: "circle", id: created.id }, { name: created.name, facilitator_id: facilitatorId, ...(parsed.data.episode_path ? { episode_path: parsed.data.episode_path } : {}), ...(factory ? { for: facilitatorId } : {}) }, request);
    return NextResponse.json({ circle: circleFromNode(created), facilitator: facilitatorId, ...(factory ? { opened_by: actor.person.name } : {}) }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circles create");
  }
}
