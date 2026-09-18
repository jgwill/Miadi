import { NextResponse } from "next/server";
import { circleFromNode, circleNode, circlesOf, membersOf, membershipEdge, NewCircleSchema } from "@medicine-wheel/community-identity";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/** Every circle on the wheel, with member counts and whether I belong. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  try {
    const [nodes, edges] = await Promise.all([wheel().nodes.list({ type: "circle", limit: "all" }), wheel().edges.list({ limit: "all" })]);
    const mine = new Set(circlesOf(gate.identity.person.id, edges.items).map((m) => m.circle_id));
    const circles = nodes.items
      .map(circleFromNode)
      .filter((c): c is NonNullable<typeof c> => c !== null)
      .map((c) => ({ ...c, members: membersOf(c.id, edges.items).length, member: mine.has(c.id) }));
    return NextResponse.json({ circles, count: circles.length }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circles list");
  }
}

/** Open a circle: a `circle` node, and the opener woven in as its facilitator. Needs `create_circles`. */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "create_circles" });
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (me.id.startsWith("system:")) return NextResponse.json({ error: "Sign in as a person to open a circle" }, { status: 403 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = NewCircleSchema.safeParse({ ...(body as object), facilitator_id: me.id });
  if (!parsed.success) return NextResponse.json({ error: "Invalid circle", issues: parsed.error.issues }, { status: 400 });
  try {
    const node = circleNode(parsed.data);
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "circle", ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata });
    const edge = membershipEdge(me.id, created.id, "facilitator");
    await wheel().edges.create({ from_id: edge.from_id, to_id: edge.to_id, relationship_type: edge.relationship_type, strength: edge.strength, ceremony_honored: edge.ceremony_honored, obligations: edge.obligations });
    return NextResponse.json({ circle: circleFromNode(created), facilitator: me.id }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circles create");
  }
}
