import { NextResponse } from "next/server";
import { circleFromNode, personFromNode, personNode } from "@medicine-wheel/community-identity";
import { checkProposal, hasProblem, localAccountHelper, proposals, thisHost, unixUser } from "@/lib/account-proposals";
import { audit, communityConfig, credentials, invitations, requireIdentity, wheelFailure } from "@/lib/identity";
import { sendActivationMail } from "@/lib/invitation-mail";
import { publicUrl, type MailResult } from "@/lib/mail";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * Decide a proposal (jgwill/Miadi#887). `recheck` runs its checks again.
 * `decline` records the decision. `approve` runs the checks again and refuses
 * while one finds a problem; then it creates the local user when asked, creates
 * the person with the email, handle, account and role the proposal names, binds
 * the local account to them, and mails the activation code. A failed mail never
 * unmakes the person or the code; the card shows it.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: { action?: unknown; note?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const proposal = proposals().get(id);
  if (!proposal) return NextResponse.json({ error: `No proposal ${id}` }, { status: 404 });
  if (body.action !== "approve" && body.action !== "decline" && body.action !== "recheck") {
    return NextResponse.json({ error: "action is approve, decline or recheck" }, { status: 400 });
  }
  if (proposal.state !== "waiting") return NextResponse.json({ error: `This proposal was already ${proposal.state}` }, { status: 409 });
  const me = gate.identity.person;
  const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 600) : undefined;
  try {
    if (body.action === "decline") {
      const declined = proposals().put({ ...proposal, state: "declined", decided: { by: { id: me.id, name: me.name }, at: new Date().toISOString(), ...(note ? { note } : {}) } });
      return NextResponse.json({ proposal: declined }, { headers: { "cache-control": "no-store" } });
    }
    const checks = await checkProposal(proposal);
    const rechecked = proposals().put({ ...proposal, checks, checked_at: new Date().toISOString() });
    if (body.action === "recheck") return NextResponse.json({ proposal: rechecked }, { headers: { "cache-control": "no-store" } });
    if (hasProblem(checks)) return NextResponse.json({ error: "A check finds a problem; it is listed on the proposal", proposal: rechecked }, { status: 409 });

    // The person exists from this click, so circles, ceremonies and sessions can
    // name them before they arrive (William, 2026-10-30). The mail activates them.
    let localAccount: string | undefined;
    const account = proposal.local_account;
    if (account && account.host === thisHost()) {
      if (await unixUser(account.user)) localAccount = `${account.user} existed`;
      else if (account.create) localAccount = (await localAccountHelper(["create", account.user])).split("\n")[0] || `${account.user} created`;
    }
    const config = await communityConfig().get();
    const node = personNode({
      name: proposal.name,
      role: proposal.role,
      api_access: config.default_api_access,
      email: proposal.email,
      ...(proposal.github_handle ? { github_handle: proposal.github_handle } : {}),
      ...(account ? { local_accounts: [{ host: account.host, user: account.user }] } : {}),
    });
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: node.type, metadata: node.metadata });
    const person = personFromNode(created) ?? personFromNode(node)!;
    await audit(gate.identity, "person.created", { type: "person", id: person.id }, { name: person.name, role: person.role, proposal_id: proposal.id }, request);

    // The local account acts for the person from now on, with a token of its own (D4).
    if (account && account.host === thisHost() && (await unixUser(account.user))) {
      const local = await credentials().issue(person.id, `local account ${account.host}:${account.user}`);
      try {
        await localAccountHelper(["bind", account.user, person.id], local.token);
        localAccount = `${localAccount ?? account.user}, acts for ${person.name}`;
        await audit(gate.identity, "token.issued", { type: "token", id: local.record.id }, { for: person.id, label: local.record.label }, request);
      } catch (err) {
        await credentials().revoke(local.record.id, person.id);
        localAccount = `${localAccount ?? account.user}, not bound: ${err instanceof Error ? err.message : String(err)}`;
      }
    }

    const [first, ...further] = proposal.circle_ids;
    const invitation = await invitations().create({
      circle_id: first,
      ...(further.length ? { circle_ids: further } : {}),
      invited_by: me.id,
      role: "member",
      intended_for: proposal.name,
      intended_email: proposal.email,
      ...(proposal.github_handle ? { intended_github_handle: proposal.github_handle } : {}),
      ...(account ? { intended_local_account: { host: account.host, user: account.user } } : {}),
      ...(proposal.role !== config.default_role ? { person_role: proposal.role } : {}),
    });
    const link = publicUrl(request, `/register?code=${invitation.code}`);
    const circleNames = await Promise.all(proposal.circle_ids.map(async (c) => circleFromNode(await wheel().nodes.get(c).catch(() => null))?.name ?? c));
    const delivery: MailResult = await sendActivationMail({ to: proposal.email, name: proposal.name, invitation, link, circleNames, inviterName: me.name });
    await audit(gate.identity, "invitation.created", { type: "invitation", id: invitation.code }, { circle_id: first, ...(further.length ? { circle_ids: proposal.circle_ids } : {}), role: invitation.role, intended_for: proposal.name, for: person.id, proposal_id: proposal.id, emailed_to: delivery.to, sent: delivery.sent, ...(delivery.sent ? {} : { reason: delivery.reason }) }, request);
    const approved = proposals().put({
      ...rechecked,
      state: "approved",
      decided: { by: { id: me.id, name: me.name }, at: new Date().toISOString(), ...(note ? { note } : {}) },
      outcome: { person_id: person.id, invitation_code: invitation.code, link, delivery, ...(localAccount ? { local_account: localAccount } : {}) },
    });
    return NextResponse.json({ proposal: approved }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "identity/proposals decide");
  }
}
