import { NextResponse } from "next/server";
import { isRole, personFromNode, roleGrant } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** Grant or change a person's role. Admin only. */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let role: unknown;
  try {
    role = ((await request.json()) as { role?: unknown })?.role;
  } catch {
    return NextResponse.json({ error: "Body must be JSON with a role" }, { status: 400 });
  }
  if (!isRole(role)) return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  try {
    const node = await wheel().nodes.get(id);
    if (!node || node.type !== "human") return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const before = personFromNode(node);
    const patched = await wheel().nodes.patch(id, { metadata: roleGrant(role, node.metadata) });
    const person = personFromNode(patched);
    await audit(gate.identity, "person.role_changed", { type: "person", id }, { name: person?.name, from: before?.role, to: role }, request);
    return NextResponse.json({ person }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/people role");
  }
}
