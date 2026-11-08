import { NextResponse } from "next/server";
import { personFromNode } from "@medicine-wheel/community-identity";
import { audit, requireIdentity, wheelFailure } from "@/lib/identity";
import { sendMail } from "@/lib/mail";
import { wheel } from "@/lib/wheel";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ id: string }> };

/**
 * An admin sends one person one email, exactly as read: a permissions explanation, a question about their consent.
 * The address comes from the person's record, never from the caller. The audit log keeps who sent what subject to whom.
 */
export async function POST(request: Request, context: RouteContext) {
  const gate = await requireIdentity(request, { permission: "manage_people" });
  if (gate.response) return gate.response;
  const { id } = await context.params;
  let body: { subject?: unknown; text?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Body must be JSON." }, { status: 400 });
  }
  const subject = typeof body.subject === "string" ? body.subject.trim().replace(/[\r\n]+/g, " ").slice(0, 200) : "";
  const text = typeof body.text === "string" ? body.text.trim().slice(0, 40000) : "";
  if (!subject || !text) return NextResponse.json({ error: "A subject and a text are needed." }, { status: 400 });
  try {
    const person = personFromNode(await wheel().nodes.get(id));
    if (!person) return NextResponse.json({ error: `No person ${id}` }, { status: 404 });
    if (!person.email) return NextResponse.json({ error: `${person.name} has no email address on file.` }, { status: 409 });
    const delivery = await sendMail({ to: person.email, subject, text });
    await audit(gate.identity, "person.updated", { type: "person", id: person.id }, { mailed: subject, sent: delivery.sent, ...(delivery.sent ? {} : { reason: delivery.reason }) }, request);
    return NextResponse.json({ delivery: { sent: delivery.sent, ...(delivery.sent ? {} : { reason: delivery.reason }) } }, { status: delivery.sent ? 201 : 502 });
  } catch (err) {
    return wheelFailure(err, "identity/people mail");
  }
}
