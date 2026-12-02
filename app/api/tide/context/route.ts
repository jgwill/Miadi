import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { getContext, TideError } from "@miadi/tide"
import { mergedListing } from "@/lib/cockpit-accounts"
import { requestListingSources } from "@/lib/cockpit-viewer"

/**
 * The snapshot the cockpit lists its panes from. It is the factory account's snapshot, then
 * the panes of each other account on this host that resolves to the reader
 * (jgwill/Miadi#1165, lib/cockpit-accounts.ts). `accounts` names each account of the answer:
 * which one is the factory's own, how many panes each lists, and why one lists nothing.
 */
export async function GET(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  try {
    const data = await getContext()
    const own = Array.isArray(data.terminals) ? data.terminals : []
    const { rows, accounts } = await mergedListing(own, "context", await requestListingSources(request))
    // The summary counts panes per domain: a pane another account adds is counted with them.
    const domain_summary = { ...data.domain_summary }
    for (const pane of rows.slice(accounts[0]?.listed ?? own.length)) {
      const id = pane.domain_id ?? "unknown"
      domain_summary[id] = (domain_summary[id] ?? 0) + 1
    }
    return NextResponse.json({ ...data, terminals: rows, domain_summary, accounts })
  } catch (err) {
    const msg =
      err instanceof TideError || err instanceof Error ? err.message : "tide context failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
