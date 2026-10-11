/**
 *   GET  /api/chronicle/episodes/{ref}/rispecs   the RISE specifications an episode holds (public)
 *   POST /api/chronicle/episodes/{ref}/rispecs   { spec, title?, commit?, relation?, derived_from?, system?, land?, dryRun? }
 *
 * A POST records the spec under `rispecs:` in episode.yaml as
 * `rise://<owner>/<repo>/<path>` with the commit the episode stood on, puts
 * the `rise:` knowledge node and the episode→spec edge on the wheel, and
 * lands. Ref: jgwill/Miadi#769 (A4).
 */

import { attachEpisodeRispec, listEpisodeRispecs } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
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
    const { identity, rispecs } = await listEpisodeRispecs(doorContext(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, rispecs, count: rispecs.length });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  try {
    const result = await attachEpisodeRispec(doorContext(), await refOf(context), {
      spec: optionalString(body.spec) ?? optionalString(body.ref) ?? "",
      title: optionalString(body.title),
      commit: optionalString(body.commit),
      relation: optionalString(body.relation),
      derived_from: optionalString(body.derived_from),
      system: optionalString(body.system),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
