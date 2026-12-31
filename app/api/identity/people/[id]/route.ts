import { NextResponse } from "next/server";
import { apiAccessPatch, circleFromNode, circlesOf, deactivatePatch, githubHandlePatch, isRole, localAccountsPatch, normalizeGithubHandle, outputLanguagePatch, normalizeLocalAccount, permissionsFor, personFromNode, publicCredential, reactivatePatch, roleGrant, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { profileLanguageOf } from "@/lib/memory-language";
import { isGrantable, personGrantsOf } from "@/lib/community/permissions";
import { isSkillPermission, SKILLS_ADMIN } from "@miadi/llmops/skills/permissions";
import { audit, auditLog, communityConfig, credentials, firstHolderPermissions, may, personByEmail, personByGithubHandle, requireIdentity, wheelFailure } from "@/lib/identity";
import { localAccountHolder, localAccountRefusal } from "@/lib/account-proposals";
import { wheel } from "@/lib/wheel";
import { agentsAnsweredFor } from "@/lib/agent-kinship";
import { agentKind } from "@/lib/session-reach";
import { renamePersonMainCircle } from "@/lib/person-main-circle";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/** One person, for the admin: role, status, additional permissions, tokens (no hashes), circles. */
export async function GET(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  try {
    const node = await wheel().nodes.get(id);
    const found = personFromNode(node);
    if (!found) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    const kind = agentKind(found);
    // What the role already carries, so the admin page shows those as given by the role.
    const person = { ...found, grants: personGrantsOf(node?.metadata), role_permissions: [...permissionsFor(found.role, await communityConfig().get()), ...firstHolderPermissions(id)] };
    const [tokens, edges] = await Promise.all([credentials().list(id), wheel().edges.list({ limit: "all" })]);
    const circles = await Promise.all(
      circlesOf(id, edges.items).map(async (m) => ({ ...m, name: circleFromNode(await wheel().nodes.get(m.circle_id).catch(() => null))?.name ?? m.circle_id })),
    );
    // The agents this person answers for: what an admin weighs before deactivating them, and what is left to decide after.
    const answersFor = await agentsAnsweredFor(id);
    return NextResponse.json({ person: { ...person, role_label: ROLE_LABELS[person.role] }, ...(kind ? { kind } : {}), tokens: tokens.map(publicCredential), circles, ...(answersFor ? { answers_for_agents: answersFor } : {}) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/person");
  }
}

/** Deactivate or reactivate, rename, change email or GitHub handle. Admin only. A deactivated person's tokens open nothing. */
export async function PATCH(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: { status?: unknown; name?: unknown; email?: unknown; github_handle?: unknown; local_accounts?: unknown; api_access?: unknown; role?: unknown; grants?: unknown; agent?: unknown; output_language?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  if (body.status !== undefined && body.status !== "active" && body.status !== "deactivated") {
    return NextResponse.json({ error: "status must be active or deactivated" }, { status: 400 });
  }
  if (body.role !== undefined && !isRole(body.role)) return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  if (body.agent !== undefined && typeof body.agent !== "boolean") {
    return NextResponse.json({ error: "agent must be true or false" }, { status: 400 });
  }
  if (body.api_access !== undefined && typeof body.api_access !== "boolean") {
    return NextResponse.json({ error: "api_access must be true or false" }, { status: 400 });
  }
  // The person's whole set of additional permissions, from PERMISSION_CATALOG only.
  if (body.grants !== undefined && (!Array.isArray(body.grants) || !body.grants.every(isGrantable))) {
    return NextResponse.json({ error: "grants must be a list of permissions from the catalog" }, { status: 400 });
  }
  // "" or null removes the handle (jgwill/Miadi#874).
  const github = body.github_handle === null || body.github_handle === "" ? null : typeof body.github_handle === "string" ? normalizeGithubHandle(body.github_handle) ?? false : undefined;
  if (github === false) return NextResponse.json({ error: "github_handle is not a GitHub handle" }, { status: 400 });
  // The whole list of local accounts that act for the person; [] or null removes it (jgwill/Miadi#887).
  const accounts = body.local_accounts === undefined ? undefined : body.local_accounts === null ? [] : Array.isArray(body.local_accounts) ? body.local_accounts.map((a) => normalizeLocalAccount(a ?? {})) : false;
  if (accounts === false || accounts?.some((a) => a === null)) return NextResponse.json({ error: "local_accounts must be a list of { host, user }" }, { status: 400 });
  // The language answers are written in, among those /admin offers; null or "" removes it (jgwill/Miadi#1013).
  const language = await profileLanguageOf(body.output_language);
  if (language.error) return NextResponse.json({ error: language.error }, { status: 400 });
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
    const grantsBefore = personGrantsOf(node.metadata);
    const grantsAfter = Array.isArray(body.grants) ? [...new Set(body.grants as string[])].sort() : grantsBefore;
    // Who reads, proposes, publishes and manages shared skills is said by a holder of skills_admin, not by every admin (jgwill/Miadi#1206).
    const skillsChanged = [...grantsAfter.filter((g) => !grantsBefore.includes(g)), ...grantsBefore.filter((g) => !grantsAfter.includes(g))].filter(isSkillPermission);
    if (skillsChanged.length && !(await may(gate.identity, SKILLS_ADMIN))) {
      return NextResponse.json({ error: `${skillsChanged.join(", ")}: given and taken back by a holder of ${SKILLS_ADMIN}, which you are not` }, { status: 403 });
    }
    if (Array.isArray(body.grants)) metadata.grants = grantsAfter;
    if (typeof body.email === "string" && body.email.trim() && (await personByEmail(body.email, id))) {
      return NextResponse.json({ error: `${body.email.trim()} already belongs to another person on the wheel` }, { status: 409 });
    }
    if (typeof body.email === "string") {
      if (body.email.trim() === "") delete metadata.email;
      else metadata.email = body.email.trim();
    }
    if (github && (await personByGithubHandle(github, id))) {
      return NextResponse.json({ error: `@${github} already belongs to another person on the wheel` }, { status: 409 });
    }
    if (github !== undefined) metadata = githubHandlePatch(github, metadata);
    for (const a of accounts ?? []) {
      const refusal = localAccountRefusal(await localAccountHolder(a!, id));
      if (refusal) return NextResponse.json({ error: refusal }, { status: 409 });
    }
    if (accounts !== undefined) metadata = localAccountsPatch(accounts as { host: string; user: string }[], metadata);
    if (language.value !== undefined) metadata = outputLanguagePatch(language.value, metadata);
    const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 120) : undefined;
    // What holds the seat: an agent is an `agent` node, a person a `human` one (jgwill/medicine-wheel#152).
    // The id stays as minted; only the type says what the node is.
    const being = typeof body.agent === "boolean" ? (body.agent ? "agent" : "human") : undefined;
    const patched = await wheel().nodes.patch(id, { ...(name ? { name } : {}), ...(being ? { type: being } : {}), metadata });
    const person = personFromNode(patched)!;
    // The person's own circle carries their name: it follows wherever the wheel wrote it.
    const circleRenamed = name ? await renamePersonMainCircle(gate.identity, { personId: id, name, former: before.name, request }) : null;
    // The agents this person answers for keep their own tokens: their view of this person's circles ends
    // (lib/ceremony-access.ts), and what else to do with them is the admin's to decide, so the answer
    // and the audit record name them. Left out when the wheel cannot say.
    let answersFor: { id: string; name: string }[] | undefined;
    if (body.status === "deactivated" && before.status !== "deactivated") {
      for (const t of await credentials().list(id)) if (!t.revoked_at) await credentials().revoke(t.id, id);
      answersFor = await agentsAnsweredFor(id);
      await audit(gate.identity, "person.deactivated", { type: "person", id }, { name: person.name, tokens_revoked: true, ...(answersFor ? { answers_for_agents: answersFor } : {}) }, request);
    } else if (body.status === "active" && before.status !== "active") {
      await audit(gate.identity, "person.reactivated", { type: "person", id }, { name: person.name }, request);
    }
    if (typeof body.api_access === "boolean" && before.api_access !== body.api_access) {
      await audit(gate.identity, body.api_access ? "person.api_access_enabled" : "person.api_access_disabled", { type: "person", id }, { name: person.name }, request);
    }
    if (being && before.being !== being) await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, being_from: before.being, being_to: being }, request);
    if (isRole(body.role) && before.role !== body.role) await audit(gate.identity, "person.role_changed", { type: "person", id }, { name: person.name, from: before.role, to: body.role }, request);
    if (name || typeof body.email === "string") await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, email: person.email ?? null }, request);
    if (accounts !== undefined) await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, local_accounts: (person.local_accounts ?? []).map((a) => `${a.user}@${a.host}`) }, request);
    if (language.value !== undefined && (before.output_language ?? null) !== language.value) await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, output_language: language.value }, request);
    if (github !== undefined && (before.github_handle ?? null) !== github) await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, github_handle: github }, request);
    const added = grantsAfter.filter((g) => !grantsBefore.includes(g));
    const removed = grantsBefore.filter((g) => !grantsAfter.includes(g));
    if (added.length || removed.length) await audit(gate.identity, "person.updated", { type: "person", id }, { name: person.name, grants_added: added, grants_removed: removed }, request);
    return NextResponse.json({ person: { ...person, role_label: ROLE_LABELS[person.role], grants: grantsAfter }, ...(answersFor ? { answers_for_agents: answersFor } : {}), ...(circleRenamed ? { circle_renamed: circleRenamed } : {}) }, { headers: { "cache-control": "no-store" } });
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
