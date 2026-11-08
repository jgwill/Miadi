import { createHmac, randomUUID } from "node:crypto"

export async function sendFactoryWebhook(url: string, event: string, body: string, successStates: ReadonlySet<string>) {
  const secret = process.env.MIADI_FACTORY_WEBHOOK_SECRET
  if (!secret) return "not configured"
  const signature = createHmac("sha256", secret).update(body).digest("hex")
  try {
    const response = await fetch(url, {
      method: "POST",
      redirect: "manual",
      headers: {
        "content-type": "application/json",
        "x-miadi-event": event,
        "x-miadi-delivery": randomUUID(),
        "x-miadi-signature": `sha256=${signature}`,
        ...(process.env.MIADI_FACTORY_DRY_RUN_2 === "1" ? { "x-miadi-dry-run": "1" } : {}),
      },
      body,
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    })
    const payload = await response.json().catch(() => null) as { state?: string } | null
    return response.ok && payload?.state && successStates.has(payload.state)
      ? payload.state : `HTTP ${response.status}`
  } catch {
    return "unreachable"
  }
}
