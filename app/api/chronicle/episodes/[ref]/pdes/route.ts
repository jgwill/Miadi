/**
 *   GET  /api/chronicle/episodes/{ref}/pdes   the decompositions an episode holds (public): every PDE
 *                                             in its own .pde/ folder, merged with what episode.yaml
 *                                             declares, then the PDEs only the manifest names
 *   POST /api/chronicle/episodes/{ref}/pdes   { pde, repo?, path?, commit?, title?, engine?, model?,
 *                                               session?, issue?, relation?, land?, dryRun? }
 *
 * A visitor gets each PDE's address, where it sits and when it was made; its
 * title, engine and repository path are for signed-in readers (Guillaume,
 * 2026-10-14). A PDE in the episode's own `.pde/` belongs to it without a POST. A POST
 * records one under `pdes:` in episode.yaml — a PDE kept in a repository
 * (repo + its path there, never an absolute path), or what a person adds
 * about one the folder already holds — and lands. Ref: jgwill/Miadi#778.
 */

import { attachEpisodePde, listEpisodePdes } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest, requestIsSignedIn } from "@/lib/chronicle-audience";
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
    const { identity, pdes } = await listEpisodePdes(doorContext(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    const signedIn = await requestIsSignedIn(request);
    const shown = signedIn
      ? pdes
      : pdes.map(({ uuid, held, stamp, made, parent }) => ({ uuid, held, ...(stamp ? { stamp } : {}), ...(made ? { made } : {}), ...(parent ? { parent } : {}) }));
    return noStore({ episode: { path: identity.name, number: identity.number }, pdes: shown, count: shown.length, signedIn });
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
    const result = await attachEpisodePde(doorContext(), await refOf(context), {
      pde: optionalString(body.pde) ?? optionalString(body.uuid) ?? optionalString(body.reference) ?? "",
      repo: optionalString(body.repo),
      path: optionalString(body.path),
      commit: optionalString(body.commit),
      title: optionalString(body.title),
      engine: optionalString(body.engine),
      model: optionalString(body.model),
      session: optionalString(body.session),
      issue: optionalString(body.issue),
      relation: optionalString(body.relation),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
