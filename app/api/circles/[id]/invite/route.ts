import { NextResponse } from "next/server";
import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import { audit, invitations, may, requireIdentity, wheelFailure } from "@/lib/identity";
import { sendInvitationMail } from "@/lib/invitation-mail";
import { isEmailAddress, publicUrl, type MailResult } from "@/lib/mail";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * Who may mint or revoke a circle's codes: its facilitator and an admin always;
 * any other member when their role carries `invite_members`. A facilitator's
 * standing comes from the seat, not from the platform role.
 */
async function inviter(request: Request, id: string) {
  const gate = await requireIdentity(request);
  if (gate.response) return { response: gate.response };
  const me = gate.identity.person;
  const circle = circleFromNode(await wheel().nodes.get(id));
  if (!circle) return { response: NextResponse.json({ error: `No circle ${id}` }, { status: 404 }) };
  const members = membersOf(id, (await wheel().edges.list({ to: id, limit: "all" })).items);
  const facilitator = circle.facilitator_id === me.id || members.some((m) => m.person_id === me.id && m.role === "facilitator") || me.role === "admin";
  const member = members.some((m) => m.person_id === me.id);
  const allowed = facilitator || (member && (await may(gate.identity, "invite_members")));
  if (!allowed) return { response: NextResponse.json({ error: member ? `Your role (${me.role}) does not carry invite_members` : "Only a member of the circle may invite into it" }, { status: 403 }) };
  return { gate, circle, facilitator };
}

/**
 * Mint an invitation code for this circle. With `send_to`, the code and the
 * link that fills it in go to that address; the answer says whether the mail
 * left, and a failed mail never unmakes the code. Without `expires_at` the
 * package's default lifetime applies (96 hours). `link` is what a QR carries.
 * `circle_ids` names further circles the same code opens; the minter needs the
 * same standing in each (jgwill/Miadi#736).
 */
export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params;
  let body: { role?: unknown; intended_for?: unknown; send_to?: unknown; max_uses?: unknown; expires_at?: unknown; circle_ids?: unknown } = {};
  try {
    body = (await request.json()) ?? {};
  } catch {
    /* no body is fine */
  }
  const sendTo = typeof body.send_to === "string" && body.send_to.trim() ? body.send_to.trim() : undefined;
  if (sendTo && !isEmailAddress(sendTo)) return NextResponse.json({ error: "send_to is not an address" }, { status: 400 });
  if (body.circle_ids !== undefined && (!Array.isArray(body.circle_ids) || !body.circle_ids.every((c) => typeof c === "string" && c.trim()))) return NextResponse.json({ error: "circle_ids must be a list of circle ids" }, { status: 400 });
  const ids = [...new Set([id, ...((body.circle_ids as string[] | undefined) ?? []).map((c) => c.trim())])];
  try {
    const standings = [];
    for (const circleId of ids) {
      const s = await inviter(request, circleId);
      if ("response" in s) return s.response;
      standings.push(s);
    }
    const { gate } = standings[0];
    const me = gate.identity.person;
    const names = standings.map((s) => s.circle.name);
    // Only a facilitator or an admin seats a facilitator by code, in every circle the code opens.
    const invitation = await invitations().create({
      circle_id: id,
      ...(ids.length > 1 ? { circle_ids: ids.slice(1) } : {}),
      invited_by: me.id,
      role: body.role === "facilitator" && standings.every((s) => s.facilitator) ? "facilitator" : "member",
      ...(typeof body.intended_for === "string" && body.intended_for.trim() ? { intended_for: body.intended_for.trim() } : {}),
      ...(sendTo ? { intended_email: sendTo } : {}),
      ...(typeof body.max_uses === "number" && body.max_uses > 0 ? { max_uses: Math.floor(body.max_uses) } : {}),
      ...(typeof body.expires_at === "string" && !Number.isNaN(Date.parse(body.expires_at)) ? { expires_at: body.expires_at } : {}),
    });
    const link = publicUrl(request, `/register?code=${invitation.code}`);
    let delivery: MailResult | null = null;
    if (sendTo) delivery = await sendInvitationMail({ to: sendTo, invitation, link, circleNames: names, inviterName: me.name });
    await audit(gate.identity, "invitation.created", { type: "invitation", id: invitation.code }, { circle_id: id, ...(ids.length > 1 ? { circle_ids: ids } : {}), role: invitation.role, intended_for: invitation.intended_for ?? null, ...(delivery ? { emailed_to: delivery.to, sent: delivery.sent, ...(delivery.sent ? {} : { reason: delivery.reason }) } : {}) }, request);
    return NextResponse.json({ invitation, link, delivery }, { status: 201, headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle invite");
  }
}

/** Revoke one of this circle's codes. The facilitator or an admin. */
export async function DELETE(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const code = new URL(request.url).searchParams.get("code");
  if (!code) return NextResponse.json({ error: "?code= is required" }, { status: 400 });
  try {
    const s = await inviter(request, id);
    if ("response" in s) return s.response;
    const { gate } = s;
    if (!s.facilitator) return NextResponse.json({ error: "Only the facilitator or an admin revokes a code" }, { status: 403 });
    const invitation = (await invitations().listForCircle(id)).find((i) => i.code === code.toUpperCase());
    if (!invitation) return NextResponse.json({ error: "No such code in this circle" }, { status: 404 });
    await invitations().revoke(invitation.code);
    await audit(gate.identity, "invitation.revoked", { type: "invitation", id: invitation.code }, { circle_id: id }, request);
    return NextResponse.json({ revoked: invitation.code }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    return wheelFailure(err, "circle invite revoke");
  }
}
