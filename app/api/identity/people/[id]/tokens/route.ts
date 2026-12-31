import { NextResponse } from "next/server";
import { personFromNode, publicCredential } from "@medicine-wheel/community-identity";
import { personGrantsOf } from "@/lib/community/permissions";
import { audit, credentials, requireIdentity, tokenRefusal, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * An admin issues a token for an existing person: the "I lost my token" door,
 * and the way a newcomer's first token is handed over again. The secret is
 * shown once; the record says who issued it. Needs `manage_people`, and
 * `skills_admin` for someone who holds a permission by name (jgwill/Miadi#1206).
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
    const node = await wheel().nodes.get(id);
    const person = personFromNode(node);
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const refused = await tokenRefusal(gate.identity, person.id, personGrantsOf(node?.metadata));
    if (refused) return NextResponse.json({ error: refused }, { status: 403, headers: { "cache-control": "no-store" } });
    const issued = await credentials().issue(person.id, `${label} (by ${gate.identity.person.name})`);
    await audit(gate.identity, "token.issued", { type: "token", id: issued.record.id }, { for: person.id, label: issued.record.label }, request);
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
  const url = new URL(request.url);
  const tokenId = url.searchParams.get("id");
  if (url.searchParams.get("all") === "1") {
    // "Disable API access": every live token of the person is revoked.
    const live = (await credentials().list(id)).filter((t) => !t.revoked_at);
    for (const t of live) await credentials().revoke(t.id, id);
    await audit(gate.identity, "token.revoked", { type: "person", id }, { count: live.length, all: true }, request);
    return NextResponse.json({ revoked: live.map((t) => t.id), count: live.length }, { headers: { "cache-control": "no-store" } });
  }
  if (!tokenId) return NextResponse.json({ error: "?id=<credential id> or ?all=1 is required" }, { status: 400 });
  const ok = await credentials().revoke(tokenId, id);
  if (!ok) return NextResponse.json({ error: "No such token of that person" }, { status: 404 });
  await audit(gate.identity, "token.revoked", { type: "token", id: tokenId }, { for: id }, request);
  return NextResponse.json({ revoked: tokenId }, { headers: { "cache-control": "no-store" } });
}
