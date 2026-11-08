/**
 *   GET  /api/chronicle/episodes/{ref}/reviews   the reviews an episode holds, each with its ceremony and
 *                                                whether the review moved past the version the episode used (public)
 *   POST /api/chronicle/episodes/{ref}/reviews   { review, relation?, obligations?, intention?, circle_id?, ceremony?, land?, dryRun? }
 *
 * A POST records the review in episode.yaml, puts the review node and the
 * episode→review edge on the wheel (the Episode 345 shape), opens a talking
 * circle about it for a person, and lands manifest and ceremony note in one
 * commit. A circle is opened by a person: the cookie, the bearer of a person
 * who may hold reviews (an admin, or "What episodes hold → Reviews",
 * jgwill/Miadi#830), or `x-miadi-person-token` beside the writer token.
 * Without one the ceremony is answered as owed. Ref: jgwill/Miadi#682.
 */

import { attachEpisodeReview, listEpisodeReviews } from "@miadi/inquiry-weave";
import { requireHolding } from "@/lib/chronicle-holdings";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { openReviewCeremony, reviewPerson } from "@/lib/review-ceremony";
import {
  doorContext,
  errorResponse,
  noStore,
  optionalBoolean,
  optionalString,
  readJsonBody,
  refOf,
  type RefRouteContext,
} from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const live = new URL(request.url).searchParams.get("live") !== "0";
    const { identity, reviews } = await listEpisodeReviews(doorContext(), await refOf(context), { live });
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, reviews, count: reviews.length });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "review");
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  const review = optionalString(body.review) ?? optionalString(body.url) ?? "";
  const ceremony = optionalBoolean(body.ceremony, true);
  try {
    const person = ceremony ? await reviewPerson(request) : null;
    const result = await attachEpisodeReview(doorContext(), await refOf(context), {
      review,
      relation: optionalString(body.relation),
      obligations: Array.isArray(body.obligations) ? body.obligations.map(String) : undefined,
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
      ceremony,
      hold: ceremony
        ? ({ identity, review: held }) =>
            openReviewCeremony(person, {
              episodePath: identity.name,
              episodeNumber: identity.number,
              review: held,
              intention: optionalString(body.intention),
              circleId: optionalString(body.circle_id),
              request,
            })
        : undefined,
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
