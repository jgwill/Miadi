import { NextResponse } from "next/server"

/**
 * The Flowise chatbot integration is DISABLED unless explicitly enabled.
 *
 * William, 2026-07-30: "that is an old attempt at integrating Flowise chatbot
 * into the platform but quite honestly never really worked… given our new skills
 * and where we are, I am confident we can create something replacing that."
 *
 * It is switched off rather than deleted because the shape is a real extension
 * point — a registry of external endpoints plus a proxy that forwards to them is
 * how any future assistant backend would attach. What made it dangerous was not
 * the idea; it was that both halves were unauthenticated, which let an internet
 * caller make this server originate a LOOPBACK request the gate then admitted.
 * Found by security review 2026-07-29.
 *
 * So: writer-gated AND off by default. Set MIADI_FLOWISE_ENABLED=1 to bring it
 * back, and read the security note before you do.
 */
export function flowiseDisabled(): NextResponse | null {
  if (process.env.MIADI_FLOWISE_ENABLED === "1") return null
  return NextResponse.json(
    {
      error: "Disabled",
      message:
        "The Flowise chatbot integration is disabled. It is an outbound proxy to a " +
        "caller-registered host and stays off until it is redesigned. Set " +
        "MIADI_FLOWISE_ENABLED=1 to enable it deliberately.",
    },
    { status: 503, headers: { "cache-control": "no-store" } },
  )
}
