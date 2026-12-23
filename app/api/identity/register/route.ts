import { NextResponse } from "next/server";
import { personFromNode, personNode, publicCredential } from "@medicine-wheel/community-identity";
import { localAccountHelper, localAccountHolder, proposalByActivationCode, thisHost } from "@/lib/account-proposals";
import { audit, communityConfig, credentials, invitations, personByEmail, personByGithubHandle, withIdentityCookie, wheelFailure } from "@/lib/identity";
import { endMediaSignIn } from "@/lib/media-sign-in";
import { closedReason, named, seatIn, seatPlan } from "@/lib/invitation-seats";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";

/**
 * Register: a newcomer enters with an invitation code. STPB admits by ceremony
 * code (`api/auth/signup` + `admin/ceremony-codes`); here the code is the one a
 * circle member minted, so registering also seats the newcomer in that circle.
 * The person becomes a `human` node on the wheel (role participant), gets a
 * first token (shown once) and is signed in.
 */
export async function POST(request: Request) {
  let body: { name?: unknown; email?: unknown; code?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" && body.email.trim() ? body.email.trim() : undefined;
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!name) return NextResponse.json({ error: "name is required" }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "email is not an address" }, { status: 400 });
  try {
    // The community decides who may register: with a code (default), anyone, or nobody.
    const config = await communityConfig().get();
    if (config.registration === "closed") return NextResponse.json({ error: "Registration is closed" }, { status: 403 });
    if (config.registration === "invite_only" && !code) return NextResponse.json({ error: "An invitation code is required to register" }, { status: 400 });

    let invitation = code ? await invitations().get(code) : null;
    if (code && !invitation) return NextResponse.json({ error: "Unknown invitation code" }, { status: 404 });
    // A code seats the newcomer in every circle it opens that still takes a seat (jgwill/Miadi#736).
    const plan = invitation ? await seatPlan(invitation) : null;
    if (plan && !plan.open.length) {
      const { error, status } = closedReason(plan);
      return NextResponse.json({ error }, { status });
    }

    // A code from an approved account proposal activates the person approval
    // prepared: no second person, their prepared name and address, a first token,
    // and the seats the code opens (jgwill/Miadi#887).
    const activation = invitation && plan ? proposalByActivationCode(code) : null;
    if (activation && invitation && plan) {
      const prepared = personFromNode(await wheel().nodes.get(activation.outcome!.person_id).catch(() => null));
      if (!prepared) return NextResponse.json({ error: "The place this code prepared is no longer on the wheel" }, { status: 404 });
      if (prepared.status === "deactivated") return NextResponse.json({ error: "This place was deactivated" }, { status: 403 });
      const accepted = await invitations().accept(code, prepared.id);
      if (!accepted.ok) {
        const already = accepted.reason === "already";
        return NextResponse.json({ error: already ? "This place is already activated. Sign in with your token." : `Invitation ${accepted.reason}`, ...(already ? { existing_person: true } : {}) }, { status: 409 });
      }
      await seatIn(prepared.id, plan.open, accepted.record.role);
      const circles = named(plan.open);
      const issued = await credentials().issue(prepared.id, "first token (activation)");
      for (const c of circles) await audit(prepared, "invitation.accepted", { type: "invitation", id: code }, { circle_id: c.id, role: accepted.record.role, activation: true }, request);
      await audit(prepared, "session.signed_in", { type: "person", id: prepared.id }, { via: "activation" }, request);
      const res = NextResponse.json(
        { person: prepared, circle: circles[0], circles, role_in_circle: accepted.record.role, token: issued.token, credential: publicCredential(issued.record), activated: true, note: "Your place is activated. Your token is shown once; keep it, and issue more on /me." },
        { status: 201, headers: { "cache-control": "no-store" } },
      );
      await endMediaSignIn(request, issued.token);
      return withIdentityCookie(res, request, issued.token);
    }

    // An invitation sent to an address gives the newcomer that address unless they typed another.
    const address = email ?? invitation?.intended_email;
    // One address, one person: someone already on the wheel signs in and accepts instead (jgwill/Miadi#705).
    if (address && (await personByEmail(address))) {
      return NextResponse.json(
        { error: `${address} already has a place on the wheel. Sign in with your token to take your seat.`, existing_person: true },
        { status: 409, headers: { "cache-control": "no-store" } },
      );
    }
    // A code minted from an approved proposal also carries the GitHub handle, the
    // local account and the role it was proposed with (jgwill/Miadi#887). Each is
    // taken only while no other person holds it.
    const handle = invitation?.intended_github_handle && !(await personByGithubHandle(invitation.intended_github_handle)) ? invitation.intended_github_handle : undefined;
    const account = invitation?.intended_local_account && (await localAccountHolder(invitation.intended_local_account)).found === "none" ? invitation.intended_local_account : undefined;
    const node = personNode({
      name,
      role: invitation?.person_role ?? config.default_role,
      api_access: config.default_api_access,
      ...(address ? { email: address } : {}),
      ...(handle ? { github_handle: handle } : {}),
      ...(account ? { local_accounts: [account] } : {}),
    });
    const created = await wheel().nodes.create({ id: node.id, name: node.name, type: "human", metadata: node.metadata });
    const person = personFromNode(created) ?? personFromNode(node)!;

    let seated: { circle: { id: string; name: string }; circles: { id: string; name: string }[]; role: string } | null = null;
    if (invitation && plan) {
      const accepted = await invitations().accept(code, person.id);
      if (!accepted.ok) {
        return NextResponse.json({ error: `Invitation ${accepted.reason}`, person, note: "You exist on the wheel; ask for a fresh code to enter the circle." }, { status: 409 });
      }
      await seatIn(person.id, plan.open, accepted.record.role);
      const circles = named(plan.open);
      seated = { circle: circles[0], circles, role: accepted.record.role };
      invitation = accepted.record;
    }
    const issued = await credentials().issue(person.id, "first token (registration)");
    // The local account's shell acts as this person with a token of its own,
    // written by the one host helper (D4). A failure here leaves the person registered.
    let localAccount: { bound: boolean; account: string; reason?: string } | null = null;
    if (account && account.host === thisHost()) {
      const local = await credentials().issue(person.id, `local account ${account.host}:${account.user}`);
      try {
        await localAccountHelper(["bind", account.user, person.id], local.token);
        localAccount = { bound: true, account: `${account.user}@${account.host}` };
      } catch (err) {
        await credentials().revoke(local.record.id, person.id);
        localAccount = { bound: false, account: `${account.user}@${account.host}`, reason: err instanceof Error ? err.message : String(err) };
        console.error("[identity/register] local account bind", localAccount.reason);
      }
    }
    await audit(person, "person.registered", { type: "person", id: person.id }, { name: person.name, role: person.role, ...(seated ? { circle_id: seated.circle.id, via_code: code } : { via_code: null }), ...(person.github_handle ? { github_handle: person.github_handle } : {}), ...(localAccount ? { local_account: localAccount.account, bound: localAccount.bound } : {}) }, request);
    for (const c of seated?.circles ?? []) await audit(person, "invitation.accepted", { type: "invitation", id: code }, { circle_id: c.id, role: seated!.role }, request);
    await audit(person, "session.signed_in", { type: "person", id: person.id }, { via: "registration" }, request);
    const res = NextResponse.json(
      {
        person,
        ...(seated ? { circle: seated.circle, circles: seated.circles, role_in_circle: seated.role } : {}),
        token: issued.token,
        credential: publicCredential(issued.record),
        note: seated ? "Your token is shown once. Keep it; you can issue more on /me." : "Your token is shown once. You are on the wheel; a circle's code seats you in one.",
      },
      { status: 201, headers: { "cache-control": "no-store" } },
    );
    await endMediaSignIn(request, issued.token);
    return withIdentityCookie(res, request, issued.token);
  } catch (err) {
    return wheelFailure(err, "identity/register");
  }
}
