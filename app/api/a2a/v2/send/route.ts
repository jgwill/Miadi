/**
 * A2A v2 Send API
 *
 * POST /api/a2a/v2/send
 * Body: { iface, from: { moduleId, layer }, to: { moduleId, layer }, payload, opts? }
 *
 * Typed contract layer over the v1 Redis broker. Every message goes through
 * @miadi/a2a-contracts so producers and consumers can statically verify
 * payload shape.
 */

import { NextRequest, NextResponse } from "next/server"
import { A2ACoordinator, type ModuleAddress, type SendOptions } from "@/lib/a2a-v2"
import type { InterfaceId, RequestOf } from "@miadi/a2a-contracts"

interface SendBody {
  iface: InterfaceId
  from: ModuleAddress
  to: ModuleAddress
  payload: RequestOf<InterfaceId>
  opts?: SendOptions
}

export async function POST(request: NextRequest) {
  let body: SendBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  if (!body.iface || !body.from?.moduleId || !body.to?.moduleId || !body.payload) {
    return NextResponse.json(
      { error: "Missing required fields: iface, from.moduleId, to.moduleId, payload" },
      { status: 400 },
    )
  }

  try {
    const coord = new A2ACoordinator(body.from)
    const messageId = await coord.send(body.iface, body.to, body.payload, body.opts ?? {})
    return NextResponse.json({ ok: true, messageId, iface: body.iface })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
