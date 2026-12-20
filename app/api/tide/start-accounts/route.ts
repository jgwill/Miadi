import { hostname } from "node:os"
import { personAccess, requireApiAccess } from "@/lib/api-access"
import { teamAccounts } from "@/lib/cockpit-accounts"
import { listingSourcesFor } from "@/lib/cockpit-viewer"
import { NextRequest, NextResponse } from "next/server"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * The accounts of this host where the request's person may start an agent's session: their own,
 * and those of each person they hold full trust toward (`teamAccounts`, jgwill/Miadi#1301). The
 * Miadi connector asks it for a Mission: what to offer, where the Mission opens when nobody
 * chooses, and, at approval, whether the approver may start one there.
 *
 * The relations are read from the wheel at this moment (`fresh`), as for every act that writes: a
 * trust that ended is gone from the next answer. GET /api/tide/teams/sessions answers a form and
 * may repeat the reading before.
 *
 * `default` marks the account this service runs in. It is not where a Mission opens by default:
 * that is the person's own account, which the connector picks from `own`.
 *
 * Gate: a signed-in person, about themselves, whatever their tier. A request that carries no
 * person needs the reader tier, and is answered the service's own account.
 */
export async function GET(req: NextRequest) {
  const access = await personAccess(req).catch(() => null)
  if (!access) {
    const denied = await requireApiAccess(req)
    if (denied) return denied
  }
  const headers = { "cache-control": "no-store" }
  try {
    const accounts = await teamAccounts(listingSourcesFor(access?.identity ?? null, { fresh: true }))
    return NextResponse.json({ host: hostname(), accounts }, { headers })
  } catch (err) {
    console.error("[tide/start-accounts] the accounts were not resolved", err)
    return NextResponse.json({ error: "The accounts you may start in could not be read now." }, { status: 502, headers })
  }
}
