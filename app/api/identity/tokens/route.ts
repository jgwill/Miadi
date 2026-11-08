import { NextResponse } from "next/server";
import { publicCredential } from "@medicine-wheel/community-identity";
import { audit, credentials, requireIdentity } from "@/lib/identity";

export const runtime = "nodejs";

/** My tokens. A person issues their own (STPB `api/user/tokens`); the secret is shown once. */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  if (gate.identity.system) {
    return NextResponse.json({ tokens: [], note: "A system token has no personal tokens." }, { headers: { "cache-control": "no-store" } });
  }
  const list = await credentials().list(gate.identity.person.id);
  return NextResponse.json({ tokens: list.map(publicCredential) }, { headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  if (gate.identity.system) {
    return NextResponse.json({ error: "Sign in as a person to issue a personal token" }, { status: 403 });
  }
  if (!gate.identity.person.api_access) {
    return NextResponse.json({ error: "API access is not enabled for you. Ask an admin to enable it; they can also hand you a token." }, { status: 403 });
  }
  let label = "token";
  try {
    const body = (await request.json()) as { label?: unknown };
    if (typeof body?.label === "string" && body.label.trim()) label = body.label.trim().slice(0, 80);
  } catch {
    /* no body is fine */
  }
  const issued = await credentials().issue(gate.identity.person.id, label);
  await audit(gate.identity, "token.issued", { type: "token", id: issued.record.id }, { label, self: true }, request);
  return NextResponse.json(
    { token: issued.token, record: publicCredential(issued.record), note: "Shown once. Keep it." },
    { status: 201, headers: { "cache-control": "no-store" } },
  );
}

export async function DELETE(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "?id=<credential id> is required" }, { status: 400 });
  const ok = await credentials().revoke(id, gate.identity.person.id);
  if (!ok) return NextResponse.json({ error: "No such token of yours" }, { status: 404 });
  await audit(gate.identity, "token.revoked", { type: "token", id }, { self: true }, request);
  return NextResponse.json({ revoked: id }, { headers: { "cache-control": "no-store" } });
}
