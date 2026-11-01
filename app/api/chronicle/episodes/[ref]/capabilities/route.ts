/**
 *   GET  /api/chronicle/episodes/{ref}/capabilities   the capabilities an episode holds (public, as the episode is)
 *   POST /api/chronicle/episodes/{ref}/capabilities   { capability, relation?, version?, evidence?[], title?, land?, dryRun? }
 *
 * A POST records what the episode did with a capability at one version
 * (`uses`, `revises`, `brings-into-being`) and the evidence of the work under
 * `capabilities:` in episode.yaml, puts the capability node (the registry's
 * id, `capability:<kind>-<slug>`) and the episode→capability edge on the
 * wheel, and lands. Episode 568's Capability Registry, EpisodeCapabilityHolding.
 */

import { attachEpisodeCapability, listEpisodeCapabilities } from "@miadi/inquiry-weave";
import { requireHolding } from "@/lib/chronicle-holdings";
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
    const { identity, capabilities } = await listEpisodeCapabilities(doorContext(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, capabilities, count: capabilities.length });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "capability");
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  const evidence = Array.isArray(body.evidence)
    ? body.evidence.filter((e: unknown): e is string => typeof e === "string")
    : typeof body.evidence === "string"
      ? body.evidence.split(/[\s,]+/).filter(Boolean)
      : undefined;
  try {
    const result = await attachEpisodeCapability(doorContext(), await refOf(context), {
      capability: optionalString(body.capability) ?? optionalString(body.address) ?? "",
      relation: optionalString(body.relation),
      version: optionalString(body.version),
      evidence,
      title: optionalString(body.title),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
