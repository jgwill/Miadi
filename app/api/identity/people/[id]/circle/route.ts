import { NextResponse } from "next/server";
import { requireIdentity, wheelFailure } from "@/lib/identity";
import { openPersonMainCircle } from "@/lib/person-main-circle";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * Open a person's own circle and its first ceremony, and seat the agents the person chose
 * (lib/person-main-circle.ts, miadisabelle/mightyeagle#48). The person calls it on their first
 * arrival at /me; an admin calls it for a person who asks. Answers the circle already open.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const hold = await openPersonMainCircle(gate.identity, { personId: id, request });
    if (hold.state === "refused") return NextResponse.json({ error: hold.reason }, { status: hold.status });
    return NextResponse.json(hold, { status: hold.state === "opened" ? 201 : 200, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "person circle");
  }
}
