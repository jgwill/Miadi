/**
 * GET /api/chronicle/episodes/{ref} — the five-stage closing proof for one
 * episode, public. Ref: jgwill/Miadi#621.
 */

import { episodeDoorStatus } from "@miadi/inquiry-weave";
import { capabilities, doorContext, errorResponse, noStore, refOf, type RefRouteContext } from "../shared";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const status = await episodeDoorStatus(doorContext(), await refOf(context));
    // An episode for the community is not on a visitor's shelf (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, status.identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ capabilities: await capabilities(request), ...status });
  } catch (error) {
    return errorResponse(error);
  }
}
