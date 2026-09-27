import { createHmac, timingSafeEqual } from "node:crypto";

/** Verify the original body in every environment, before processing any event. */
export async function validateGitHubWebhook(
  request: Request,
  secret: string | undefined = process.env.GITHUB_WEBHOOK_SECRET,
): Promise<boolean> {
  const signature = request.headers.get("x-hub-signature-256");
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return false;
  try {
    const payload = Buffer.from(await request.clone().arrayBuffer());
    const expected = createHmac("sha256", secret).update(payload).digest();
    const presented = Buffer.from(signature.slice(7), "hex");
    return presented.length === expected.length && timingSafeEqual(expected, presented);
  } catch {
    return false;
  }
}
