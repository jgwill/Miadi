import { NextResponse } from "next/server";
import { personFromNode, publicCredential } from "@medicine-wheel/community-identity";
import { credentials, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * An admin issues a token for an existing person: the "I lost my token" door,
 * and the way a newcomer's first token is handed over again. The secret is
 * shown once; the record says who issued it. Needs `manage_people`.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let label = "issued by admin";
  try {
    const body = (await request.json()) as { label?: unknown };
    if (typeof body?.label === "string" && body.label.trim()) label = body.label.trim().slice(0, 80);
  } catch {
    /* no body is fine */
  }
  try {
    const person = personFromNode(await wheel().nodes.get(id));
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const issued = await credentials().issue(person.id, `${label} (by ${gate.identity.person.name})`);
    return NextResponse.json(
      { person, token: issued.token, credential: publicCredential(issued.record), note: "Shown once. Hand it over and let them issue their own." },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/people tokens");
  }
}

/** The person's tokens, without hashes. Admin only. */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const list = await credentials().list(id);
  return NextResponse.json({ tokens: list.map(publicCredential) }, { headers: { "cache-control": "no-store" } });
}

/** Revoke one of the person's tokens. Admin only. */
export async function DELETE(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  const tokenId = new URL(request.url).searchParams.get("id");
  if (!tokenId) return NextResponse.json({ error: "?id=<credential id> is required" }, { status: 400 });
  const ok = await credentials().revoke(tokenId, id);
  if (!ok) return NextResponse.json({ error: "No such token of that person" }, { status: 404 });
  return NextResponse.json({ revoked: tokenId }, { headers: { "cache-control": "no-store" } });
}
