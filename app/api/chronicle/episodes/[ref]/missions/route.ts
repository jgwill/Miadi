/**
 *   GET /api/chronicle/episodes/{ref}/missions   the missions that belong to an episode, for a viewer who may write
 *
 * A miadi-run mission belongs when the episode holds its pinned prompt version (`tracing:`); a
 * SwarmClaw mission belongs when its goal names the episode by address. Computed from the records
 * and SwarmClaw on this host, never authored into episode.yaml. Each mission carries its sessions
 * and how each belongs, including a seat that worked outside the episode folder. jgwill/Miadi#868.
 */
import { listEpisodeTracing } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { missionsOfEpisode, providerUrlsOf, readMissions, swarmclawPage } from "@/lib/missions";
import { doorContext, errorResponse, noStore, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  if (denied) return denied;
  try {
    const { identity, tracing } = await listEpisodeTracing(doorContext(), await refOf(context), { includeLinks: false });
    const reading = await readMissions();
    const missions = missionsOfEpisode(reading.missions, identity, tracing);
    const provider_urls = await providerUrlsOf(missions, doorContext().wheelUrl);
    return noStore({ episode: { path: identity.name, number: identity.number }, missions, count: missions.length, episode_folders: reading.episode_folders, live_sessions: reading.live_sessions.filter((id) => missions.some((m) => m.sessions.some((x) => x.id === id))), notes: reading.notes, read_at: reading.read_at, swarmclaw_page: swarmclawPage(), provider_urls });
  } catch (error) {
    return errorResponse(error);
  }
}
