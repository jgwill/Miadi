import { NextResponse } from "next/server";
import { circleFromNode, circlesOf, deactivatePatch, personFromNode, publicCredential, reactivatePatch, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { audit, credentials, requireIdentity, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** One person, for the admin: role, status, tokens (no hashes), circles. */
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

/** Deactivate or reactivate, rename, change email. Admin only. A deactivated person's tokens open nothing. */
export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: { status?: unknown; name?: unknown; email?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (body.status !== undefined && body.status !== "active" && body.status !== "deactivated") {
    return NextResponse.json({ error: "status must be active or deactivated" }, { status: 400 });
  }
  if (body.status === "deactivated" && id === gate.identity.person.id) {
    return NextResponse.json({ error: "You cannot deactivate yourself" }, { status: 409 });
  }
  try {
    const node = await wheel().nodes.get(id);
    const before = personFromNode(node);
    if (!node || !before) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    let metadata = { ...(node.metadata ?? {}) };
    if (body.status === "deactivated") metadata = deactivatePatch(metadata);
    if (body.status === "active") metadata = reactivatePatch(metadata);
    if (typeof body.email === "string") {
      if (body.email.trim() === "") delete metadata.email;
      else metadata.email = body.email.trim();
    }
    const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 120) : undefined;
    const patched = await wheel().nodes.patch(id, { ...(name ? { name } : {}), metadata });
    const person = personFromNode(patched)!;
    if (body.status === "deactivated" && before.status !== "deactivated") {
      for (const t of await credentials().list(id)) if (!t.revoked_at) await credentials().revoke(t.id, id);
      await audit(gate.identity, "person.deactivated", { type: "person", id }, { name: person.name, tokens_revoked: true }, request);
    } else if (body.status === "active" && before.status !== "active") {
      await audit(gate.identity, "person.reactivated", { type: "person", id }, { name: person.name }, request);
    }
    if (name || typeof body.email === "string") await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, email: person.email ?? null }, request);
    return NextResponse.json({ person: { ...person, role_label: ROLE_LABELS[person.role] } }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/person patch");
  }
}
