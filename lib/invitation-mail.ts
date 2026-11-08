import type { InvitationRecord } from "@medicine-wheel/community-identity";
import { sendMail, type MailResult } from "@/lib/mail";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** "A", "A and B", "A, B and C". */
const listed = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/** The invitation email: the code, the link that fills it in, who invites, to which circles, until when. */
export function sendInvitationMail(input: { to: string; invitation: InvitationRecord; link: string; circleNames: string[]; inviterName: string }): Promise<MailResult> {
  const { invitation, link, circleNames, inviterName } = input;
  const several = circleNames.length > 1;
  const circleName = listed(circleNames);
  const quoted = listed(circleNames.map((n) => `"${n}"`));
  const greeting = invitation.intended_for ? `${invitation.intended_for},` : "Hello,";
  const until = invitation.expires_at ? new Date(invitation.expires_at).toUTCString().replace(/:\d\d GMT$/, " UTC") : null;
  const text = [
    greeting,
    "",
    `${inviterName} invites you to the ${several ? "circles" : "circle"} ${quoted} on Miadi.`,
    "",
    `Enter here: ${link}`,
    `Your invitation code: ${invitation.code}`,
    ...(until ? [`The code is open until ${until}.`] : []),
    "",
    "If you did not expect this, ignore it; nothing happens until the code is used.",
  ].join("\n");
  const html = `<p>${escape(greeting)}</p>
<p>${escape(inviterName)} invites you to the ${several ? "circles" : "circle"} ${listed(circleNames.map((n) => `<strong>${escape(n)}</strong>`))} on Miadi.</p>
<p><a href="${escape(link)}">${several ? "Enter the circles" : "Enter the circle"}</a></p>
<p>Your invitation code: <code style="font-size:1.2em;letter-spacing:0.15em">${escape(invitation.code)}</code>${until ? `<br>Open until ${escape(until)}.` : ""}</p>
<p style="color:#666">If you did not expect this, ignore it; nothing happens until the code is used.</p>`;
  return sendMail({ to: input.to, subject: `${inviterName} invites you to ${circleName}`, text, html });
}

/**
 * The activation email (jgwill/Miadi#887): the person already exists on the
 * wheel, prepared from an approved proposal; the code signs them in as that
 * person and seats them. Same link and code as an invitation.
 */
export function sendActivationMail(input: { to: string; name: string; invitation: InvitationRecord; link: string; circleNames: string[]; inviterName: string }): Promise<MailResult> {
  const { invitation, link, circleNames, inviterName, name } = input;
  const several = circleNames.length > 1;
  const quoted = listed(circleNames.map((n) => `"${n}"`));
  const until = invitation.expires_at ? new Date(invitation.expires_at).toUTCString().replace(/:\d\d GMT$/, " UTC") : null;
  const text = [
    `${name},`,
    "",
    `${inviterName} has prepared your place on Miadi, with a seat in the ${several ? "circles" : "circle"} ${quoted}.`,
    "",
    `Activate it here: ${link}`,
    `Your activation code: ${invitation.code}`,
    ...(until ? [`The code is open until ${until}.`] : []),
    "",
    "If you did not expect this, ignore it; your place stays unused until the code is used.",
  ].join("\n");
  const html = `<p>${escape(name)},</p>
<p>${escape(inviterName)} has prepared your place on Miadi, with a seat in the ${several ? "circles" : "circle"} ${listed(circleNames.map((n) => `<strong>${escape(n)}</strong>`))}.</p>
<p><a href="${escape(link)}">Activate your place</a></p>
<p>Your activation code: <code style="font-size:1.2em;letter-spacing:0.15em">${escape(invitation.code)}</code>${until ? `<br>Open until ${escape(until)}.` : ""}</p>
<p style="color:#666">If you did not expect this, ignore it; your place stays unused until the code is used.</p>`;
  return sendMail({ to: input.to, subject: `Your place on Miadi is ready, ${name}`, text, html });
}
