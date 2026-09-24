import type { InvitationRecord } from "@medicine-wheel/community-identity";
import { sendMail, type MailResult } from "@/lib/mail";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The invitation email: the code, the link that fills it in, who invites, until when. */
export function sendInvitationMail(input: { to: string; invitation: InvitationRecord; link: string; circleName: string; inviterName: string }): Promise<MailResult> {
  const { invitation, link, circleName, inviterName } = input;
  const greeting = invitation.intended_for ? `${invitation.intended_for},` : "Hello,";
  const until = invitation.expires_at ? new Date(invitation.expires_at).toUTCString().replace(/:\d\d GMT$/, " UTC") : null;
  const text = [
    greeting,
    "",
    `${inviterName} invites you to the circle "${circleName}" on Miadi.`,
    "",
    `Enter here: ${link}`,
    `Your invitation code: ${invitation.code}`,
    ...(until ? [`The code is open until ${until}.`] : []),
    "",
    "If you did not expect this, ignore it; nothing happens until the code is used.",
  ].join("\n");
  const html = `<p>${escape(greeting)}</p>
<p>${escape(inviterName)} invites you to the circle <strong>${escape(circleName)}</strong> on Miadi.</p>
<p><a href="${escape(link)}">Enter the circle</a></p>
<p>Your invitation code: <code style="font-size:1.2em;letter-spacing:0.15em">${escape(invitation.code)}</code>${until ? `<br>Open until ${escape(until)}.` : ""}</p>
<p style="color:#666">If you did not expect this, ignore it; nothing happens until the code is used.</p>`;
  return sendMail({ to: input.to, subject: `${inviterName} invites you to ${circleName}`, text, html });
}
