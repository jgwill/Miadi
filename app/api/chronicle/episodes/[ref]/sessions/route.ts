/**
 *   GET /api/chronicle/episodes/{ref}/sessions   the agent sessions that worked in an episode, for a viewer who may write
 *
 * Computed from the binding line (`terminal_bindings.jsonl`), never authored
 * into episode.yaml: one record per session bound to the episode, with its
 * last name, pane and team. `argv`, `cwd`, `transcript_path` and `pid` stay
 * on the host. A reader who may not write gets 403. Ref: jgwill/Miadi#769 (A5).
 */

import { resolveDoorEpisode } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { readEpisodeSessions } from "@/app/chronicle/lib/episodeSessions";
import { doorContext, errorResponse, noStore, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  if (denied) return denied;
  try {
    const identity = await resolveDoorEpisode(doorContext(), await refOf(context));
    const view = await readEpisodeSessions(identity.name);
    return noStore({ episode: { path: identity.name, number: identity.number }, ...view, count: view.sessions.length });
  } catch (error) {
    return errorResponse(error);
  }
}
