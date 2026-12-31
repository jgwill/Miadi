import { NextResponse } from "next/server";
import { circlesOf, isRole, NewPersonSchema, permissionsFor, personFromNode, personNode, publicCredential, ROLE_LABELS } from "@medicine-wheel/community-identity";
import { personGrantsOf } from "@/lib/community/permissions";
import { audit, communityConfig, credentials, firstHolderPermissions, personByEmail, personByGithubHandle, requireIdentity, seatHolderNodes, wheelFailure } from "@/lib/identity";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/**
 * Everyone the wheel knows as a person. Any signed-in caller may see names and
 * roles (a facilitator seats from this directory); emails, status detail, API
 * access (live tokens), their accounts on a host, when they were last seen and their circles are the admin's.
 * Filters as STPB's users list: ?search= (a name, and for an admin an email), ?role=, ?status=active|deactivated, ?limit=, ?offset=.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request);
  if (gate.response) return gate.response;
  const admin = gate.identity.person.role === "admin";
  const { searchParams } = new URL(request.url);
  const search = (searchParams.get("search") ?? "").trim().toLowerCase();
  const role = searchParams.get("role");
  const status = searchParams.get("status");
  const limit = Math.min(Math.max(parseInt(searchParams.get("limit") ?? "200", 10) || 200, 1), 1000);
  const offset = Math.max(parseInt(searchParams.get("offset") ?? "0", 10) || 0, 0);
  if (role && !isRole(role)) return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  try {
    const [holders, edges] = await Promise.all([seatHolderNodes(), admin ? wheel().edges.list({ limit: "all" }) : Promise.resolve(null)]);
    let people = holders.map(personFromNode).filter((p): p is NonNullable<typeof p> => p !== null);
    // Additional permissions live on each node (lib/community/permissions.ts); the admin's menu shows them.
    const grantsById = new Map(holders.map((n) => [n.id, personGrantsOf(n.metadata)]));
    const config = admin ? await communityConfig().get() : null;
    if (search) people = people.filter((p) => p.name.toLowerCase().includes(search) || (admin && (p.email ?? "").toLowerCase().includes(search)));
    if (role) people = people.filter((p) => p.role === role);
    if (status === "active" || status === "deactivated") people = people.filter((p) => p.status === status);
    people.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const total = people.length;
    const slice = people.slice(offset, offset + limit);
    const rows = await Promise.all(
      slice.map(async (p) => {
        const base = { ...p, role_label: ROLE_LABELS[p.role] };
        if (!admin) {
          const { email: _email, api_access: _access, local_accounts: _accounts, ...directory } = base;
          return directory;
        }
        const tokens = await credentials().list(p.id);
        const live = tokens.filter((t) => !t.revoked_at);
        const lastSeen = tokens.map((t) => t.last_used_at).filter((x): x is string => !!x).sort().at(-1);
        return {
          ...base,
          live_tokens: live.length,
          ...(lastSeen ? { last_seen: lastSeen } : {}),
          circles: edges ? circlesOf(p.id, edges.items).length : 0,
          grants: grantsById.get(p.id) ?? [],
          role_permissions: config ? [...permissionsFor(p.role, config), ...firstHolderPermissions(p.id)] : [],
        };
      }),
    );
    return NextResponse.json({ people: rows, count: rows.length, total, truncated: offset + rows.length < total }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/people");
  }
}

/**
 * Bring a person into the wheel and hand them their first token. Needs
 * `manage_people` (admin), which the legacy writer token carries, so the first
 * person can be created before anyone has a personal token.
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const parsed = NewPersonSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid person", issues: parsed.error.issues }, { status: 400 });
  }
  try {
    if (parsed.data.email && (await personByEmail(parsed.data.email))) {
      return NextResponse.json({ error: `${parsed.data.email} already belongs to a person on the wheel`, existing_person: true }, { status: 409 });
    }
    if (parsed.data.github_handle && (await personByGithubHandle(parsed.data.github_handle))) {
      return NextResponse.json({ error: `@${parsed.data.github_handle} already belongs to a person on the wheel`, existing_person: true }, { status: 409 });
    }
    const config = await communityConfig().get();
    const node = personNode({ ...parsed.data, api_access: parsed.data.api_access ?? config.default_api_access });
    // `agent: true` brings in a seat held by software: an `agent` node (jgwill/medicine-wheel#152).
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: node.type, ...(node.direction ? { direction: node.direction } : {}), metadata: node.metadata });
    const person = personFromNode(created) ?? personFromNode(node)!;
    const issued = await credentials().issue(person.id, "first token");
    await audit(gate.identity, "person.created", { type: "person", id: person.id }, { name: person.name, role: person.role }, request);
    await audit(gate.identity, "token.issued", { type: "token", id: issued.record.id }, { for: person.id, label: issued.record.label }, request);
    return NextResponse.json(
      { person, token: issued.token, credential: publicCredential(issued.record), note: "The token is shown once. Give it to them." },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
  } catch (err) {
    return wheelFailure(err, "identity/people create");
  }
}
