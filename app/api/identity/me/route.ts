import { NextResponse } from "next/server";
import { circleFromNode, circlesOf, githubHandlePatch, normalizeGithubHandle, outputLanguagePatch, personFromNode, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { profileLanguageOf } from "@/lib/memory-language";
import { audit, cookieToken, effectivePermissions, personByEmail, personByGithubHandle, presentedIdentityToken, requireIdentity, wheelFailure, withIdentityCookie } from "@/lib/identity";
import { MedicineWheelClientError, wheel } from "@/lib/wheel";
import { tierOfIdentity } from "@/lib/api-access";
import { agentRelationsNow, type AgentRelations } from "@/lib/agent-kinship";
import { circleNamedNow, ownCirclePatch } from "@/lib/person-circle-rename";
import { renamePersonMainCircle } from "@/lib/person-main-circle";
import { agentKind } from "@/lib/session-reach";

export const runtime = "nodejs";

/** Who am I, what may I do, which circles hold me (with their names). */
export async function GET(request: Request) {
  // `?anonymous=ok` is the site's own pages asking (`whoAmI`). Every other caller keeps its 401.
  const gate = await requireIdentity(request, { nobodyIsAnAnswer: new URL(request.url).searchParams.get("anonymous") === "ok" });
  if (gate.response) return gate.response;
  const { person, credential, system } = gate.identity;
  const kind = system ? null : agentKind(person);
  try {
    // Circles come from the wheel. When it cannot be reached the answer still
    // says who you are, without circles: an outage must not read as signed out.
    let circlesUnavailable = false;
    const memberships = person.id.startsWith("system:")
      ? []
      : await wheel().edges.list({ from: person.id, limit: "all" }).then(
          (edges) => circlesOf(person.id, edges.items),
          (err: unknown) => {
            if (err instanceof MedicineWheelClientError && err.status >= 500) {
              circlesUnavailable = true;
              return [];
            }
            throw err;
          },
        );
    // Past a few circles, one list of every circle costs ilex less than a request per circle
    // (93 at once took about 8 s, the list 2.8 s). A circle the list lacks is still asked for alone (jgwill/Miadi#1279).
    const listed =
      memberships.length > 8
        ? await wheel()
            .nodes.list({ type: "circle", limit: "all" })
            .then((r) => new Map(r.items.map((n) => [n.id, n] as const)), () => null)
        : null;
    const circles = await Promise.all(
      memberships.map(async (m) => {
        const kept = circleFromNode(listed?.get(m.circle_id) ?? (await wheel().nodes.get(m.circle_id).catch(() => null)));
        const circle = kept && circleNamedNow(kept, person);
        // `own`: the person's own circle (person_role 'main'), which /me opens on first arrival (miadisabelle/mightyeagle#48).
        const own = circle?.person_id === person.id && circle?.person_role === "main";
        return { ...m, name: circle?.name ?? m.circle_id, intention: circle?.intention ?? "", ...(own ? { own: true } : {}),
          // The wheel still holds a former name of theirs: /me asks for their circle, which writes it (jgwill/Miadi#1502).
          ...(own && kept && ownCirclePatch(kept, person.name) ? { name_due: true } : {}) };
      }),
    );
    // An agent also reads its relations: whom it comes from, who answers for it, whom it serves and
    // the circles it sees through them, in the words that were said (Episode 580, phase 2). As for
    // circles, a wheel that cannot be reached leaves them out and says so.
    let relationsUnavailable = false;
    const relations: AgentRelations | undefined =
      kind
        ? await wheel().kinship.of(person.id).then(
            (reading) => (reading ? agentRelationsNow(reading) : undefined),
            (err: unknown) => {
              if (err instanceof MedicineWheelClientError && err.status >= 500) {
                relationsUnavailable = true;
                return undefined;
              }
              throw err;
            },
          )
        : undefined;
    const res = NextResponse.json(
      {
        person,
        role_label: ROLE_LABELS[person.role],
        // The role's permissions, then those given to this person alone (lib/community/permissions.ts).
        permissions: await effectivePermissions(gate.identity),
        grants: gate.identity.grants ?? [],
        // What this token reaches across /api beyond /api/identity (lib/api-access.ts).
        // The shared tokens answer for themselves: writer writes, reader reads.
        api_tier: system ? (system === "writer" ? "write" : "read") : await tierOfIdentity(gate.identity),
        ...(credential ? { credential } : {}),
        ...(system ? { system } : {}),
        ...(kind ? { kind } : {}),
        circles,
        ...(circlesUnavailable ? { circles_unavailable: true } : {}),
        ...(relations ? { relations } : {}),
        ...(relationsUnavailable ? { relations_unavailable: true } : {}),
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

/** Edit my own name, email, GitHub handle or the language answers are written in (`output_language`). The role is not mine to change. */
export async function PATCH(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const me = gate.identity.person;
  if (gate.identity.system) return NextResponse.json({ error: "A system token has no profile" }, { status: 403 });
  let body: { name?: unknown; email?: unknown; github_handle?: unknown; output_language?: unknown } = {};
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
  // null or "" removes it; a tag must be one /admin offers (jgwill/Miadi#1013).
  const language = await profileLanguageOf(body.output_language);
  if (language.error) return NextResponse.json({ error: language.error }, { status: 400 });
  if (name === undefined && email === undefined && github === undefined && language.value === undefined) return NextResponse.json({ error: "Nothing to change" }, { status: 400 });
  try {
    const node = await wheel().nodes.get(me.id);
    if (!node) return NextResponse.json({ error: "You are not on the wheel anymore" }, { status: 404 });
    if (email && (await personByEmail(email, me.id))) return NextResponse.json({ error: `${email} already belongs to another person on the wheel` }, { status: 409 });
    if (github && (await personByGithubHandle(github, me.id))) return NextResponse.json({ error: `@${github} already belongs to another person on the wheel` }, { status: 409 });
    let metadata = { ...node.metadata };
    if (email === null) delete metadata.email;
    else if (email) metadata.email = email;
    if (github !== undefined) metadata = githubHandlePatch(github, metadata);
    if (language.value !== undefined) metadata = outputLanguagePatch(language.value, metadata);
    const patched = await wheel().nodes.patch(me.id, { ...(name ? { name } : {}), metadata });
    // Their own circle carries their name: it follows wherever the wheel wrote it.
    const circleRenamed = name ? await renamePersonMainCircle(gate.identity, { personId: me.id, name, former: node.name, request }) : null;
    await audit(gate.identity, "person.updated", { type: "person", id: me.id }, { self: true, ...(name ? { name } : {}), ...(email !== undefined ? { email: email ?? null } : {}), ...(github !== undefined ? { github_handle: github } : {}), ...(language.value !== undefined ? { output_language: language.value } : {}) }, request);
    return NextResponse.json({ person: personFromNode(patched), ...(circleRenamed ? { circle_renamed: circleRenamed } : {}) }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/me patch");
  }
}
