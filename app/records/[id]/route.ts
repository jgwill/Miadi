import { NextResponse } from "next/server"
import { connectorPublicUrl } from "@/lib/research"

export const dynamic = "force-dynamic"

/**
 * A connector record's id said on the factory's host. Its page lives on the connector host, where the
 * reader gives their person token and the connector decides who reads it: the author, the people and
 * circles it is shared with, the people seated in a circle of an episode it names, and Miadi's read
 * tier (packages/connector/src/record-shares.ts). The factory sends the reader there, so an id handed
 * between agents opens wherever it is typed (jgwill/Miadi#1211).
 */
type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_req: Request, context: RouteContext) {
  const { id } = await context.params
  const recordId = decodeURIComponent(id)
  if (!/^[a-z_]+:[A-Za-z0-9-]{8,80}$/.test(recordId)) {
    return NextResponse.json({ error: `"${recordId}" is not a Miadi record id (<kind>:<uuid>)` }, { status: 404 })
  }
  return NextResponse.redirect(`${connectorPublicUrl()}/records/${encodeURIComponent(recordId)}`, 307)
}
