import { createHmac, timingSafeEqual } from "node:crypto";

function signs(secret: string | undefined, payload: Buffer, presented: Buffer): boolean {
  if (!secret) return false;
  const expected = createHmac("sha256", secret).update(payload).digest();
  return presented.length === expected.length && timingSafeEqual(expected, presented);
}

/**
 * Which of this host's secrets signed the original body, or null when neither did.
 * `GITHUB_WEBHOOK_SECRET_PREVIOUS` is set only while the webhooks are being moved to a renewed
 * `GITHUB_WEBHOOK_SECRET`, so that no delivery is refused in between (jgwill/Miadi#1516).
 */
export async function githubWebhookSignedWith(
  request: Request,
  current: string | undefined = process.env.GITHUB_WEBHOOK_SECRET,
  previous: string | undefined = process.env.GITHUB_WEBHOOK_SECRET_PREVIOUS,
): Promise<"current" | "previous" | null> {
  const signature = request.headers.get("x-hub-signature-256");
  if (!signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return null;
  try {
    const payload = Buffer.from(await request.clone().arrayBuffer());
    const presented = Buffer.from(signature.slice(7), "hex");
    if (signs(current, payload, presented)) return "current";
    return signs(previous, payload, presented) ? "previous" : null;
  } catch {
    return null;
  }
}

/** Verify the original body in every environment, before processing any event. A caller that names its own secret is held to that one. */
export async function validateGitHubWebhook(request: Request, secret?: string): Promise<boolean> {
  return (await (secret === undefined ? githubWebhookSignedWith(request) : githubWebhookSignedWith(request, secret, ""))) !== null;
}
