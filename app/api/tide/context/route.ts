import { requireApiAccess } from "@/lib/api-access"
import { NextResponse } from "next/server"
import { getContext, TideError } from "@miadi/tide"
import { mergedListing } from "@/lib/cockpit-accounts"
import { requestListingSources } from "@/lib/cockpit-viewer"
import { paneRowKey } from "@/lib/tide-account-rows"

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
    const { rows, accounts, resolved } = await mergedListing(own, "context", await requestListingSources(request))
    // The summary counts panes per domain: a pane of the factory's that is not listed for this
    // reader leaves it, and a pane another account adds joins it.
    const domain_summary = { ...data.domain_summary }
    const listedOwn = accounts[0]?.listed ?? own.length
    const keys = new Set(rows.slice(0, listedOwn).map((pane) => paneRowKey(pane, pane.tmux_pane)))
    for (const pane of own) {
      if (keys.has(paneRowKey(pane, pane.tmux_pane))) continue
      const id = pane.domain_id ?? "unknown"
      if (domain_summary[id]) domain_summary[id] -= 1
      if (domain_summary[id] === 0) delete domain_summary[id]
    }
    for (const pane of rows.slice(listedOwn)) {
      const id = pane.domain_id ?? "unknown"
      domain_summary[id] = (domain_summary[id] ?? 0) + 1
    }
    // The desktop windows and editor buffers are the factory account's: a person who holds nothing on it is given none.
    const holdsFactory = !resolved || accounts[0]?.capability !== undefined
    return NextResponse.json({ ...data, ...(holdsFactory ? {} : { desktop_windows: [], editor_buffers: [] }), terminals: rows, domain_summary, accounts })
  } catch (err) {
    const msg =
      err instanceof TideError || err instanceof Error ? err.message : "tide context failed"
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
