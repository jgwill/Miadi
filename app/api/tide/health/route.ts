import { NextResponse } from "next/server"
import { describeTransport, pingDaemon } from "@miadi/tide"

// Live diagnostic — never cache.
export const dynamic = "force-dynamic"

/**
 * Operator-cockpit health surface. Tells a Hermes/Ava/Miadi session, before it
 * reads context or proposes a steer, WHICH transport is live and whether the
 * daemon is actually answering — so "auto" fallback is observable, not silent.
 */
export async function GET() {
  const t = describeTransport() // { transport, socketPath, socketAvailable }

  let daemonOk = false
  let daemonError: string | null = null
  if (t.socketAvailable) {
    try {
      daemonOk = await pingDaemon(2_000)
      if (!daemonOk) daemonError = "daemon socket present but ping did not return pong"
    } catch (err) {
      daemonError = err instanceof Error ? err.message : String(err)
    }
  } else {
    daemonError = "no daemon socket — getContext() will use the CLI fallback"
  }

  // What getContext() will actually serve from right now (socket only if it pings).
  const effective: "socket" | "cli" = t.socketAvailable && daemonOk ? "socket" : "cli"

  return NextResponse.json({
    ok: true,
    transport: {
      selected: t.transport, // socket if the socket file exists
      effective, // socket only if the daemon also answered ping
      fallback: "cli",
      socketPath: t.socketPath,
      socketAvailable: t.socketAvailable,
    },
    daemon: {
      pinged: t.socketAvailable,
      ok: daemonOk,
      error: daemonError,
    },
    timestamp: new Date().toISOString(),
  })
}
