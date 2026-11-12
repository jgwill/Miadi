import { NextResponse } from "next/server";
import { circleFromNode, circlesOf, githubHandlePatch, normalizeGithubHandle, personFromNode, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { audit, cookieToken, credentials as credentialStore, effectivePermissions, personByEmail, personByGithubHandle, presentedIdentityToken, requireIdentity, wheelFailure, withIdentityCookie } from "@/lib/identity";
import { MedicineWheelClientError, wheel } from "@/lib/wheel";
import { seatTier, tierOfIdentity } from "@/lib/api-access";
import { grantView, grantsOfSeat, profileOf, seatMetaOf } from "@/lib/research-participant";

export const runtime = "nodejs";

/** Who am I, what may I do, which circles hold me (with their names). */
export async function GET(request: Request) {
  // `?anonymous=ok` is the site's own pages asking (`whoAmI`). Every other caller keeps its 401.
  const gate = await requireIdentity(request, { nobodyIsAnAnswer: new URL(request.url).searchParams.get("anonymous") === "ok" });
  if (gate.response) return gate.response;
  const { person, credential, system, participation } = gate.identity;
  try {
    // Circles come from the wheel. When it cannot be reached the answer still
    // says who you are, without circles: an outage must not read as signed out.
    let circlesUnavailable = false;
    const memberships = person.id.startsWith("system:")
      ? []
      : await wheel().edges.list({ limit: "all" }).then(
          (edges) => circlesOf(person.id, edges.items),
          (err: unknown) => {
            if (err instanceof MedicineWheelClientError && err.status >= 500) {
              circlesUnavailable = true;
              return [];
            }
            throw err;
          },
        );
    const circles = await Promise.all(
      memberships.map(async (m) => {
        const circle = circleFromNode(await wheel().nodes.get(m.circle_id).catch(() => null));
        return { ...m, name: circle?.name ?? m.circle_id, intention: circle?.intention ?? "" };
      }),
    );
    const res = NextResponse.json(
      {
        person,
        role_label: ROLE_LABELS[person.role],
        // The role's permissions, then those given to this person alone (lib/community/permissions.ts).
        permissions: await effectivePermissions(gate.identity),
        grants: gate.identity.grants ?? [],
        // What this token reaches across /api beyond /api/identity (lib/api-access.ts).
        // The shared tokens answer for themselves: writer writes, reader reads.
        api_tier: system ? (system === "writer" ? "write" : "read") : participation ? seatTier(request) : await tierOfIdentity(gate.identity),
        // A seat's profile, grant and the person who answers for it (jgwill/Miadi#976); the connector reads it.
        ...(participation
          ? {
              seat: {
                profile: { id: participation.profile.id, version: participation.profile.version, label: participation.profile.label, tools: participation.profile.tools, never: participation.profile.never },
                client_profile: { id: participation.client_profile.id, version: participation.client_profile.version, label: participation.client_profile.label, provider: participation.client_profile.provider, observable: participation.client_profile.observable },
                grant: { id: participation.grant.id, environment: participation.grant.environment, audience: participation.grant.audience, issued_at: participation.grant.issued_at, expires_at: participation.grant.expires_at },
                accountable_person: participation.accountable,
              },
            }
          : system
            ? {}
            : await accountableFor(person.id)),
        ...(credential ? { credential } : {}),
        ...(system ? { system } : {}),
        circles,
        ...(circlesUnavailable ? { circles_unavailable: true } : {}),
      },
      { headers: { "cache-control": "no-store" } },
    );
    // Signed in by the cookie: set it again, so the 400 days count from the
    // last visit and a browser in use is never signed out by the calendar.
    const cookie = cookieToken(request);
    return cookie && cookie === presentedIdentityToken(request) ? withIdentityCookie(res, request, cookie) : res;
  } catch (err) {
    return wheelFailure(err, "identity/me");
  }
}

/**
 * The seats this person answers for, with their grants, for the "Seats I answer
 * for" card. A wheel outage says so instead of failing who-am-I.
 */
async function accountableFor(personId: string): Promise<{ accountable_for: unknown[] } | { accountable_for_unavailable: true }> {
  try {
    const agents = await wheel().nodes.list({ type: "agent", limit: "all" });
    const mine = agents.items.filter((n) => seatMetaOf(n.metadata)?.accountable_person_id === personId);
    const out = [];
    for (const node of mine) {
      const seat = personFromNode(node);
      const meta = seatMetaOf(node.metadata)!;
      if (!seat) continue;
      const used = new Map((await credentialStore().list(seat.id)).map((c) => [c.id, c.last_used_at]));
      out.push({
        seat: { id: seat.id, name: seat.name, status: seat.status },
        profile: { ...meta.participation_profile, label: profileOf(meta.participation_profile.id, meta.participation_profile.version)?.label ?? meta.participation_profile.id },
        grants: grantsOfSeat(seat.id).map((g) => grantView(g, used.get(g.credential_id))),
      });
    }
    return { accountable_for: out };
  } catch {
    return { accountable_for_unavailable: true };
  }
}

/** Edit my own name, email or GitHub handle. The role is not mine to change. */
export async function PATCH(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (gate.identity.system) return NextResponse.json({ error: "A system token has no profile" }, { status: 403 });
  let body: { name?: unknown; email?: unknown; github_handle?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const name = typeof body.name === "string" && body.name.trim() ? body.name.trim().slice(0, 120) : undefined;
  const email = body.email === null ? null : typeof body.email === "string" ? body.email.trim() : undefined;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "email is not an address" }, { status: 400 });
  // null or "" removes the handle (jgwill/Miadi#874).
  const github = body.github_handle === null || body.github_handle === "" ? null : typeof body.github_handle === "string" ? normalizeGithubHandle(body.github_handle) ?? false : undefined;
  if (github === false) return NextResponse.json({ error: "github_handle is not a GitHub handle" }, { status: 400 });
  if (name === undefined && email === undefined && github === undefined) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  try {
    const node = await wheel().nodes.get(me.id);
    if (!node) return NextResponse.json({ error: "You are not on the wheel anymore" }, { status: 404 });
    if (email && (await personByEmail(email, me.id))) return NextResponse.json({ error: `${email} already belongs to another person on the wheel` }, { status: 409 });
    if (github && (await personByGithubHandle(github, me.id))) return NextResponse.json({ error: `@${github} already belongs to another person on the wheel` }, { status: 409 });
    let metadata = { ...node.metadata };
    if (email === null) delete metadata.email;
    else if (email) metadata.email = email;
    if (github !== undefined) metadata = githubHandlePatch(github, metadata);
    const patched = await wheel().nodes.patch(me.id, { ...(name ? { name } : {}), metadata });
    await audit(gate.identity, "person.updated", { type: "person", id: me.id }, { self: true, ...(name ? { name } : {}), ...(email !== undefined ? { email: email ?? null } : {}), ...(github !== undefined ? { github_handle: github } : {}) }, request);
    return NextResponse.json({ person: personFromNode(patched) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/me patch");
  }
}
