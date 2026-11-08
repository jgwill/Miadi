import nodemailer, { type Transporter } from "nodemailer";

/**
 * Outbound mail over SMTP. One URL names the relay, so the provider is
 * configuration, not code (setup and state: docs/mail.md):
 *
 *   Cloudflare Email Service  smtps://api_token:<token>@smtp.mx.cloudflare.net:465
 *   Google Workspace account  smtps://<user>%40<domain>:<app-password>@smtp.gmail.com:465
 *
 * Without MIADI_SMTP_URL and MIADI_MAIL_FROM nothing is sent and the caller
 * hears why; mail never makes the action that asked for it fail.
 */
export type MailResult = { sent: true; to: string; id: string } | { sent: false; to: string; reason: string };

let transport: Transporter | null = null;

export function mailConfigured(): boolean {
  return Boolean(process.env.MIADI_SMTP_URL && process.env.MIADI_MAIL_FROM);
}

export async function sendMail(message: { to: string; subject: string; text: string; html?: string }): Promise<MailResult> {
  if (!mailConfigured()) return { sent: false, to: message.to, reason: "mail is not configured on this server" };
  try {
    transport ??= nodemailer.createTransport(process.env.MIADI_SMTP_URL!);
    const info = await transport.sendMail({ from: process.env.MIADI_MAIL_FROM, ...message });
    return { sent: true, to: message.to, id: info.messageId };
  } catch (err) {
    return { sent: false, to: message.to, reason: err instanceof Error ? err.message : String(err) };
  }
}

export const isEmailAddress = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/**
 * The address people outside this host reach Miadi at, for links that leave
 * it (an emailed invitation, a QR code). MIADI_URL_BASE, the host's public URL
 * in /etc/miadi/miadi.env, wins; otherwise the host the request came in on,
 * which is right only when that host is public.
 */
export function publicUrl(request: Request, path: string): string {
  const configured = process.env.MIADI_URL_BASE?.replace(/\/+$/, "");
  if (configured) return `${configured}${path}`;
  const host = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || request.headers.get("host") || new URL(request.url).host;
  const proto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || new URL(request.url).protocol.replace(":", "");
  return `${proto}://${host}${path}`;
}
