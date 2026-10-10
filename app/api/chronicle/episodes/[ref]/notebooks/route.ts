/**
 *   GET  /api/chronicle/episodes/{ref}/notebooks   the Deep Diver notebooks an episode holds (public)
 *   POST /api/chronicle/episodes/{ref}/notebooks   { notebook, relation?, made_by?, sources?, land?, dryRun? }
 *
 * A POST records the notebook under `notebooks:` in episode.yaml (filling only
 * the keys a hand-written entry lacks), puts the `notebook:<uuid>` knowledge
 * node and the episode→notebook edge on the wheel, and lands. The notebook's
 * files, when the episode keeps them, are under `captures/notebook-<uuid>/`
 * and are read, never written, here. Ref: jgwill/miadi-orchestration-kit#80 (A1).
 */

import { attachEpisodeNotebook, listEpisodeNotebooks } from "@miadi/inquiry-weave";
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
    const { identity, notebooks } = await listEpisodeNotebooks(doorContext(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, notebooks, count: notebooks.length });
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
    const result = await attachEpisodeNotebook(doorContext(), await refOf(context), {
      notebook: optionalString(body.notebook) ?? optionalString(body.url) ?? optionalString(body.id) ?? "",
      relation: optionalString(body.relation),
      made_by: optionalString(body.made_by),
      sources: Array.isArray(body.sources) ? body.sources.map(String) : undefined,
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
