import { NextResponse } from "next/server";
import { apiAccessPatch, circleFromNode, circlesOf, deactivatePatch, isRole, personFromNode, publicCredential, reactivatePatch, roleGrant, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { audit, auditLog, credentials, requireIdentity, wheelFailure } from "@/lib/identity";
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
  let body: { status?: unknown; name?: unknown; email?: unknown; api_access?: unknown; role?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (body.status !== undefined && body.status !== "active" && body.status !== "deactivated") {
    return NextResponse.json({ error: "status must be active or deactivated" }, { status: 400 });
  }
  if (body.role !== undefined && !isRole(body.role)) return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  if (body.api_access !== undefined && typeof body.api_access !== "boolean") {
    return NextResponse.json({ error: "api_access must be true or false" }, { status: 400 });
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
    if (typeof body.api_access === "boolean") metadata = apiAccessPatch(body.api_access, metadata);
    if (isRole(body.role)) metadata = roleGrant(body.role, metadata);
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
    if (typeof body.api_access === "boolean" && before.api_access !== body.api_access) {
      await audit(gate.identity, body.api_access ? "person.api_access_enabled" : "person.api_access_disabled", { type: "person", id }, { name: person.name }, request);
    }
    if (isRole(body.role) && before.role !== body.role) await audit(gate.identity, "person.role_changed", { type: "person", id }, { name: person.name, from: before.role, to: body.role }, request);
    if (name || typeof body.email === "string") await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, email: person.email ?? null }, request);
    return NextResponse.json({ person: { ...person, role_label: ROLE_LABELS[person.role] } }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/person patch");
  }
}

/**
 * Delete a person who never took part: no circle, no ceremony spoken in, no
 * entry written. Anyone with history is deactivated instead, so the record of
 * what they did keeps its author. Admin only; never oneself.
 */
export async function DELETE(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  if (id === gate.identity.person.id) return NextResponse.json({ error: "You cannot delete yourself" }, { status: 409 });
  try {
    const person = personFromNode(await wheel().nodes.get(id));
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const edges = (await wheel().edges.list({ limit: "all" })).items;
    if (circlesOf(id, edges).length) return NextResponse.json({ error: "They are seated in a circle; remove them from it first, or deactivate them" }, { status: 409 });
    const acted = await auditLog().query({ actor_id: id, action: ["turn.spoken", "turn.witnessed", "diary.written", "ceremony.opened", "ceremony.closed"], limit: 1 });
    if (acted.total > 0) return NextResponse.json({ error: "They took part in ceremony; their record keeps its author. Deactivate instead." }, { status: 409 });
    for (const t of await credentials().list(id)) if (!t.revoked_at) await credentials().revoke(t.id, id);
    await wheel().nodes.remove(id);
    await audit(gate.identity, "person.deleted", { type: "person", id }, { name: person.name }, request);
    return NextResponse.json({ deleted: id }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "person delete");
  }
}
