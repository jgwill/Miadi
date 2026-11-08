import { requireApiAccess } from "@/lib/api-access"
/**
 * A2A v2 Inbox API
 *
 * GET  /api/a2a/v2/inbox?moduleId=...&layer=...&iface=...
 *   List typed envelopes addressed to this module. Optional `iface` narrows.
 *
 * POST /api/a2a/v2/inbox/ack
 *   Body: { moduleId, layer, messageId } — acknowledge an envelope.
 */

import { NextRequest, NextResponse } from "next/server"
import { A2ACoordinator } from "@/lib/a2a-v2"
import type { InterfaceId, Layer, ModuleId } from "@miadi/a2a-contracts"

export async function GET(request: NextRequest) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url)
  const moduleId = searchParams.get("moduleId") as ModuleId | null
  const layer    = searchParams.get("layer") as Layer | null
  const iface    = searchParams.get("iface") as InterfaceId | null

  if (!moduleId || !layer) {
    return NextResponse.json(
      { error: "Missing required query params: moduleId, layer" },
      { status: 400 },
    )
  }

  try {
    const coord = new A2ACoordinator({ moduleId, layer })
    const envelopes = iface
      ? await coord.inboxFor(iface)
      : await coord.inbox()
    return NextResponse.json({ ok: true, count: envelopes.length, envelopes })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}

interface AckBody {
  moduleId: ModuleId
  layer: Layer
  messageId: string
}

export async function POST(request: NextRequest) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  let body: AckBody
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 })
  }

  if (!body.moduleId || !body.layer || !body.messageId) {
    return NextResponse.json(
      { error: "Missing required fields: moduleId, layer, messageId" },
      { status: 400 },
    )
  }

  try {
    const coord = new A2ACoordinator({ moduleId: body.moduleId, layer: body.layer })
    // Minimal envelope just for ack purposes
    const acked = await coord.ack({
      messageId: body.messageId,
      traceId: "ack",
      createdAt: new Date().toISOString(),
      from: body.moduleId,
      to: body.moduleId,
      sourceLayer: body.layer,
      targetLayer: body.layer,
      payload: null,
    })
    // Report what actually happened. This returned ok:true unconditionally and threw
    // the boolean away, so an ack for a messageId never in the store looked identical
    // to a real one — the same lie the coordinator was fixed for in 3e3be26e,
    // surviving one layer up because nobody read the return value.
    if (!acked) {
      return NextResponse.json(
        {
          ok: false,
          error: "not_found",
          message:
            "No stored message with that messageId for this module. It may have expired, " +
            "already been acked, or been addressed elsewhere - nothing was marked handled.",
        },
        { status: 404 },
      )
    }
    return NextResponse.json({ ok: true, acked: true })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
