import { NextResponse } from "next/server"
import { COMPANION_SEATS } from "@miadi/companion-ui/seat"
import { loadAgents } from "@/lib/factory-agents"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * GET /api/factory/agents — the factory's agents for any surface that shows them,
 * first the cockpit's glyph row (jgwill/Miadi#817):
 *   { agents: [{ key, name, glyph, role, description, seat, capabilities }], sources }
 *
 * `seat` is true when a companion seat opens for the agent (`COMPANION_SEATS`).
 * Merged from ~/.agents/agents, data/GlyphMap.json and data/personas.json by
 * lib/factory-agents.ts. Public: it holds names, glyphs and descriptions, never
 * an agent's prompt, and `sources` names the files read on this host.
 */
export async function GET() {
  return NextResponse.json(loadAgents(COMPANION_SEATS), { headers: { "cache-control": "no-store" } })
}
