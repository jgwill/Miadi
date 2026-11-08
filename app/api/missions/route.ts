/**
 *   GET /api/missions   every mission on this host, from miadi-run and SwarmClaw, for a viewer who may write
 *
 * One read-only view (`MissionView`, @miadi/llmops/missions) in SwarmClaw's field names: status,
 * team, sessions and how each belongs, episodes, milestones. A reader who may not write gets 403:
 * a mission names the people who authorized it and the sessions that did it. jgwill/Miadi#868.
 */
import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/api-access";
import { doorContext } from "@/app/api/chronicle/episodes/shared";
import { providerUrlsOf, readMissions, swarmclawPage } from "@/lib/missions";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  if (denied) return denied;
  try {
    const reading = await readMissions();
    // Writers only, so the provider pages are theirs to open (K7d).
    const provider_urls = await providerUrlsOf(reading.missions, doorContext().wheelUrl);
    return NextResponse.json({ ...reading, count: reading.missions.length, swarmclaw_page: swarmclawPage(), provider_urls }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
