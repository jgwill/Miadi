/**
 *   GET /api/chronicle/episodes/{ref}/screenwalks   the screenwalks an episode holds (public)
 *
 * A screenwalk is a recording of a person working live with agent sessions, held in the episode
 * as `captures/screenwalk-<id>/screenwalk.json` (Episode 550). Each item is the record, the file
 * it was read from, and `early` when only the hand-written `capture.json` exists. Ref: jgwill/Miadi#707.
 */

import { listEpisodeScreenwalks } from "@miadi/inquiry-weave";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { doorContext, errorResponse, noStore, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const { identity, screenwalks } = await listEpisodeScreenwalks(doorContext(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, screenwalks, count: screenwalks.length });
  } catch (error) {
    return errorResponse(error);
  }
}
