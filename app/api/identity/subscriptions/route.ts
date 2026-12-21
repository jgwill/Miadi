import { NextResponse } from "next/server"
import { listingSourcesFor } from "@/lib/cockpit-viewer"
import { requireIdentity } from "@/lib/identity"
import { subscriptionsFor } from "@/lib/subscriptions"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

const noStore = { "cache-control": "no-store" }

/**
 * GET: the Claude Code and Codex subscriptions of the accounts whose sessions the signed-in person
 * reaches, each once with the accounts that share it, how much of each window is used and when it
 * resets (jgwill/Miadi#850). `?now=1` has each account ask its programs again. It carries no address of a person, no token and no organisation id.
 */
export async function GET(request: Request) {
  const gate = await requireIdentity(request)
  if (gate.response) return gate.response
  if (gate.identity.system) return NextResponse.json({ subscriptions: [], notes: [], note: "A shared token holds no account. Sign in as a person." }, { headers: noStore })
  try {
    return NextResponse.json(await subscriptionsFor(listingSourcesFor(gate.identity), undefined, new URL(request.url).searchParams.get("now") === "1"), { headers: noStore })
  } catch (err) {
    console.error("[identity/subscriptions] the accounts were not resolved", err)
    return NextResponse.json({ error: "The accounts you reach could not be read now." }, { status: 502, headers: noStore })
  }
}
