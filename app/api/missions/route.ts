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
import { draftMissionViews } from "@/lib/mission-drafts";
import { readerOf } from "@/lib/tide-drafts-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  try {
    const person = await readerOf(request);
    const drafts = person ? draftMissionViews(person.person.id) : [];
    if (denied) {
      return drafts.length
        ? NextResponse.json({ missions: drafts, notes: [], read_at: new Date().toISOString(), count: drafts.length }, { headers: { "cache-control": "no-store, private" } })
        : denied;
    }
    const reading = await readMissions(undefined, undefined, drafts);
    // Writers only, so the provider pages are theirs to open (K7d).
    const provider_urls = await providerUrlsOf(reading.missions, doorContext().wheelUrl);
    return NextResponse.json({ ...reading, count: reading.missions.length, swarmclaw_page: swarmclawPage(), provider_urls }, { headers: { "cache-control": "no-store, private" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
