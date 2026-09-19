import { requireApiAccess } from "@/lib/api-access"
/**
 * A2A v2 Health API
 *
 * GET /api/a2a/v2/health
 *
 * Round-trips a real typed envelope through the coordinator + Redis broker
 * and reports liveness. Use this as the canonical "is the v2 layer working?"
 * check.
 */

import { NextResponse } from "next/server"
import { A2ACoordinator } from "@/lib/a2a-v2"
import { randomUUID } from "crypto"

export async function GET(request: Request) {
  // Gated 2026-07-30. All six a2a routes answered unauthenticated, and the inbox
  // returned 200 from the open internet. `POST v2/send` was the sharpest: an
  // anonymous caller could choose its own `from`, so a forged envelope could
  // impersonate any module — and unlike a forged voice card, no human reads an
  // envelope before a worker acts on it. Writes are writer-tier.
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const sessionId = `health-${randomUUID()}`

  try {
    const planner = new A2ACoordinator({ moduleId: "workflow.planner", layer: "workflow" })
    const engine  = new A2ACoordinator({ moduleId: "workflow.engine",  layer: "workflow" })

    // Engine asks planner for a plan (I3) — round-trip the request envelope.
    const sentId = await engine.send(
      "I3",
      { moduleId: "workflow.planner", layer: "workflow" },
      {
        workflowId: sessionId,
        longTermGoal: "health-check",
        endingCondition: "round-trip received",
        currentState: { kind: "health-check" },
      },
      { sessionId, traceId: sessionId },
    )

    const inbox = await planner.inboxFor("I3")
    const received = inbox.find(e => e.messageId === sentId)

    if (!received) {
      return NextResponse.json(
        { ok: false, status: "envelope did not arrive in planner inbox", sentId },
        { status: 503 },
      )
    }

    // Ack to keep the queue clean.
    await planner.ack(received)

    return NextResponse.json({
      ok: true,
      status: "v2 layer operational",
      sessionId,
      iface: "I3",
      from: "workflow.engine",
      to: "workflow.planner",
      messageId: sentId,
      receivedPayload: received.payload,
      receivedAt: received.createdAt,
    })
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ ok: false, error: message }, { status: 500 })
  }
}
