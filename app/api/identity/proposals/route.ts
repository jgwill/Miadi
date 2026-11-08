import { NextResponse } from "next/server";
import { isRole, normalizeGithubHandle, normalizeLocalAccount } from "@medicine-wheel/community-identity";
import { checkProposal, newProposal, proposals, thisHost, type NewProposal } from "@/lib/account-proposals";
import { communityConfig, requireIdentity, wheelFailure } from "@/lib/identity";
import { isEmailAddress } from "@/lib/mail";

export const runtime = "nodejs";

/** The proposals, newest first, for the person who decides them (jgwill/Miadi#887). */
export async function GET(request: Request) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const all = proposals().list().sort((a, b) => b.created_at.localeCompare(a.created_at));
  return NextResponse.json({ proposals: all }, { headers: { "cache-control": "no-store" } });
}

/**
 * Propose an account. Anyone whose role carries `invite_members` may propose,
 * a person or an agent through the same door (D5). The proposal waits: no
 * code is minted and no mail leaves until a person who manages people approves.
 */
export async function POST(request: Request) {
  const gate = await requireIdentity(request, { permission: "invite_members" });
  if (gate.response) return gate.response;
  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  if (!isEmailAddress(email)) return NextResponse.json({ error: "email is required and must be an address" }, { status: 400 });
  let github_handle: string | undefined;
  if (typeof body.github_handle === "string" && body.github_handle.trim()) {
    const h = normalizeGithubHandle(body.github_handle);
    if (!h) return NextResponse.json({ error: "github_handle is not a GitHub handle" }, { status: 400 });
    github_handle = h;
  }
  let local_account: NewProposal["local_account"];
  if (body.local_account && typeof body.local_account === "object") {
    const raw = body.local_account as { host?: unknown; user?: unknown; create?: unknown };
    const account = normalizeLocalAccount({ host: raw.host ?? thisHost(), user: raw.user });
    if (!account) return NextResponse.json({ error: "local_account needs a POSIX user name (and a host name, default this host)" }, { status: 400 });
    local_account = { ...account, create: raw.create === true };
  }
  const config = await communityConfig().get();
  const role = body.role === undefined ? config.default_role : body.role;
  if (!isRole(role)) return NextResponse.json({ error: "Unknown role" }, { status: 400 });
  if (!Array.isArray(body.circle_ids) || !body.circle_ids.length || !body.circle_ids.every((c) => typeof c === "string" && c.trim())) {
    return NextResponse.json({ error: "circle_ids must name the circles the invitation opens" }, { status: 400 });
  }
  const circle_ids = [...new Set((body.circle_ids as string[]).map((c) => c.trim()))];
  let relation: NewProposal["relation"];
  if (body.relation && typeof body.relation === "object") {
    const r = body.relation as { kind?: unknown; to?: unknown; note?: unknown };
    if (r.kind !== "second_person" || typeof r.to !== "string" || !r.to.trim() || typeof r.note !== "string" || !r.note.trim()) {
      return NextResponse.json({ error: "relation is { kind: 'second_person', to: <person or proposal id>, note }" }, { status: 400 });
    }
    relation = { kind: "second_person", to: r.to.trim(), note: r.note.trim().slice(0, 600) };
  }
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 1200) : undefined;
  try {
    const me = gate.identity.person;
    const input: NewProposal = { name, email, ...(github_handle ? { github_handle } : {}), ...(local_account ? { local_account } : {}), role, circle_ids, ...(relation ? { relation } : {}), ...(note ? { note } : {}), proposed_by: { id: me.id, name: me.name } };
    // The proposal record names its proposer and, later, its decider: the audit
    // log's actions are the package's list, and the approval's act is logged
    // there as the invitation it mints.
    const proposal = proposals().put(newProposal(input, await checkProposal(input)));
    return NextResponse.json({ proposal }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/proposals create");
  }
}
