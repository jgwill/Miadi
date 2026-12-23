/**
 * GET /api/chronicle/episodes/{ref} — the five-stage closing proof for one
 * episode, public. Ref: jgwill/Miadi#621.
 *
 * A visitor reads each stage and its state, and nothing about the host. A person
 * signed in, an accepted token and a caller on the host read the whole proof,
 * with the command behind each stage (jgwill/Miadi#1361).
 */

import { episodeDoorStatus, statusForVisitor } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { capabilities, doorContext, errorResponse, noStore, refOf, type RefRouteContext } from "../shared";
import { episodeHiddenFromRequest, requestIsSignedIn } from "@/lib/chronicle-audience";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const status = await episodeDoorStatus(doorContext(), await refOf(context));
    // An episode for the community is not on a visitor's shelf (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, status.identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    const whole = (await requestIsSignedIn(request)) || (await requireApiAccess(request)) === null;
    return noStore({ capabilities: await capabilities(request), ...(whole ? status : statusForVisitor(status)) });
  } catch (error) {
    return errorResponse(error);
  }
}
