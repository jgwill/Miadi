/**
 *   GET  /api/chronicle/episodes/{ref}/prototypes   the prototypes an episode holds (public); a viewer who may
 *                                                   manage prototypes also gets each one's editing address, from the node
 *   POST /api/chronicle/episodes/{ref}/prototypes   { prototype, url, title?, editor?, made_with?, source?, commit?,
 *                                                     issue?, relation?, reads?, land?, dryRun? }
 *
 * A POST records the prototype under `prototypes:` in episode.yaml (the
 * published address and what the episode knows about it), puts the
 * `prototype:<slug>` knowledge node and the episode→prototype edge on the
 * wheel with the editing address in the node's metadata only, and lands.
 * The manifest is served to every reader of the episode, so the editing
 * address never goes there. Ref: jgwill/Miadi#769 (A2).
 */

import { attachEpisodePrototype, listEpisodePrototypes } from "@miadi/inquiry-weave";
import { mayHold, requireHolding } from "@/lib/chronicle-holdings";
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
    const editor = await mayHold(request, "prototype");
    const { identity, prototypes } = await listEpisodePrototypes(doorContext(), await refOf(context), { includeEditor: editor });
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, prototypes, count: prototypes.length, editor });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "prototype");
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  try {
    const result = await attachEpisodePrototype(doorContext(), await refOf(context), {
      prototype: optionalString(body.prototype) ?? optionalString(body.slug) ?? optionalString(body.id) ?? "",
      url: optionalString(body.url) ?? "",
      title: optionalString(body.title),
      editor: optionalString(body.editor),
      made_with: optionalString(body.made_with),
      source: optionalString(body.source),
      commit: optionalString(body.commit),
      issue: optionalString(body.issue),
      relation: optionalString(body.relation),
      reads: Array.isArray(body.reads) ? body.reads.map(String) : undefined,
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
