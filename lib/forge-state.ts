import { Redis } from "@upstash/redis"

/**
 * Whether the fire in the forge is lit: `Forge:Open` holding 1 in Redis, the
 * key the menu's flame, /admin/forge-toggle and `miadi_fire` set. Besides
 * choosing what /forge shows, it decides whether STC webhook events steer the
 * stcbot seat (`lib/stc/steering.ts`): a banked fire sends nothing, and what the
 * events record is still written.
 *
 * A key that cannot be read counts as closed, as it does on /forge, and the
 * reason is returned so a refusal can say which of the two it was.
 */
export const FORGE_OPEN_KEY = "Forge:Open"

export async function readForgeOpen(): Promise<{ open: boolean; error?: string }> {
  try {
    const redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!,
    })
    const value = await redis.get(FORGE_OPEN_KEY)
    return { open: value === 1 || value === "1" }
  } catch (err) {
    return { open: false, error: err instanceof Error ? err.message : String(err) }
  }
}
