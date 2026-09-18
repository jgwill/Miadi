import { NextResponse } from "next/server";
import { circleFromNode, circlesOf, personFromNode, publicCredential, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { credentials, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** One person, for the admin: role, tokens (no hashes), circles. */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const person = personFromNode(await wheel().nodes.get(id));
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const [tokens, edges] = await Promise.all([credentials().list(id), wheel().edges.list({ limit: "all" })]);
    const circles = await Promise.all(
      circlesOf(id, edges.items).map(async (m) => ({ ...m, name: circleFromNode(await wheel().nodes.get(m.circle_id).catch(() => null))?.name ?? m.circle_id })),
    );
    return NextResponse.json({ person: { ...person, role_label: ROLE_LABELS[person.role] }, tokens: tokens.map(publicCredential), circles }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/person");
  }
}
