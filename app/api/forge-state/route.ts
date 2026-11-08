import { Redis } from "@upstash/redis"
import { identityOf, may, requireIdentity } from "@/lib/identity"

// Initialize Redis client using environment variables
const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!,
})

// The forge is the place; what this route lights or banks is the fire in it
// (Forge:Open = 1 means the fire is lit). The route and key keep the forge's
// name because the CustomGPT specs in app/docs/apis and mcp_server call them.
//
// Who may tend the fire: whoever holds `tend_fire` — the writer
// token and admins through `*`, firekeepers through their role
// (MIADI_ROLE_PERMISSIONS), anyone given it in /admin → Additional permissions.
// A person's token comes as a Bearer header, x-miadi-token, or the cookie
// signing in at /me sets.
function requireForgeToggle(request: Request) {
  return requireIdentity(request, { permission: "tend_fire" })
}

// GET: whether the forge is open, for anyone — the nav lock already shows it
// on every page. `canToggle` says whether this caller holds tend_fire, so
// the lock and /admin/forge-toggle know to offer the switch.
export async function GET(request: Request) {
  try {
    const forgeOpenValue = await redis.get("Forge:Open")
    const isOpen = forgeOpenValue === 1 || forgeOpenValue === "1"

    const identity = await identityOf(request).catch(() => null)
    const canToggle = identity ? await may(identity, "tend_fire").catch(() => false) : false

    return new Response(
      JSON.stringify({
        isOpen,
        canToggle,
        timestamp: new Date().toISOString(),
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
      },
    )
  } catch (error) {
    console.error("Error accessing forge state:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while accessing forge state",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}

// POST endpoint to update forge state
export async function POST(request: Request) {
  try {
    // 401 without a person, 403 without tend_fire
    const gate = await requireForgeToggle(request)
    if (gate.response) return gate.response

    // Parse the request body
    const body = await request.json()

    // Check if state is provided
    if (body.state === undefined) {
      return new Response(
        JSON.stringify({
          error: "Missing state parameter",
          message: "Please provide a state parameter in the request body",
        }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      )
    }

    // Convert the state to a number (1 for open, 0 for closed)
    const newState = body.state ? 1 : 0

    // Store the new state in Redis
    await redis.set("Forge:Open", newState)

    // Return the updated state
    return new Response(
      JSON.stringify({
        isOpen: newState === 1,
        timestamp: new Date().toISOString(),
        message: `Forge is now ${newState === 1 ? "open" : "closed"}`,
      }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    )
  } catch (error) {
    console.error("Error updating forge state:", error)

    return new Response(
      JSON.stringify({
        error: "Internal server error",
        message: "An error occurred while updating forge state",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      },
    )
  }
}
