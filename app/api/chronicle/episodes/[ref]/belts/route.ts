/**
 *   GET /api/chronicle/episodes/{ref}/belts   the belts the episode's crossings hold (as public as the room)
 *
 * Each belt is the bridge's `belt.json` with the moments of the narrative it
 * projected (threads when it was read from a thread record) and the bridge's
 * report, ready for `@miadi/wampum-ui`. A community episode is not named to a
 * visitor. Ref: jgwill/Miadi#780.
 */

import { crossingBeltsOf } from "@/app/chronicle/lib/belts";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { resolveEpisodeName } from "../files/shared";
import { noStore, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  const name = resolveEpisodeName(await refOf(context));
  if (!name || (await episodeHiddenFromRequest(request, name))) {
    return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
  }
  return noStore({ episode: name, belts: crossingBeltsOf(name) });
}
