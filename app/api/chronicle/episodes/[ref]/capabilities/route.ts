/**
 *   GET  /api/chronicle/episodes/{ref}/capabilities   the capabilities an episode holds (public, as the episode is)
 *   POST /api/chronicle/episodes/{ref}/capabilities   { capability, relation?, version?, evidence?[], title?, land?, dryRun? }
 *   PATCH  …/capabilities   { capability, version?, relation?, evidence?[], title?, land?, dryRun? }  correct one holding
 *   DELETE …/capabilities   { capability, version?, land?, dryRun? }  stop holding it, at one version or at all
 *
 * A POST records what the episode did with a capability at one version
 * (`uses`, `revises`, `brings-into-being`) and the evidence of the work under
 * `capabilities:` in episode.yaml, puts the capability node (the registry's
 * id, `capability:<kind>-<slug>`) and the episode→capability edge on the
 * wheel, and lands. PATCH and DELETE correct what was held (P19) and make the
 * wheel edge agree: gone once no holding of the capability remains, the first
 * holding's relation otherwise. Episode 568's Capability Registry,
 * EpisodeCapabilityHolding.
 */

import { amendEpisodeCapability, attachEpisodeCapability, listEpisodeCapabilities, removeEpisodeCapability } from "@miadi/inquiry-weave";
import { parseCapabilityRef } from "@miadi/episodic-memory-schema";
import { findCapability, type RelatedCapability } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";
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
    // The capabilities beside each held one, for a reader the registry's read tier admits.
    const related: Record<string, RelatedCapability[]> = {};
    if ((await requireApiAccess(request, { readOnly: true })) === null) {
      for (const address of new Set(capabilities.map((c) => c.capability))) {
        const ref = parseCapabilityRef(address);
        const record = ref ? findCapability(ref) : undefined;
        if (record && record.related.length > 0) related[address] = record.related;
      }
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, capabilities, count: capabilities.length, related });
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
  const evidence = evidenceOf(body.evidence);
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

function evidenceOf(raw: unknown): string[] | undefined {
  if (Array.isArray(raw)) return raw.filter((e: unknown): e is string => typeof e === "string");
  if (typeof raw === "string") return raw.split(/[\s,]+/).filter(Boolean);
  return undefined;
}

export async function PATCH(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "capability");
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  try {
    const result = await amendEpisodeCapability(doorContext(), await refOf(context), {
      capability: optionalString(body.capability) ?? optionalString(body.address) ?? "",
      version: optionalString(body.version),
      relation: optionalString(body.relation),
      evidence: evidenceOf(body.evidence),
      title: typeof body.title === "string" ? body.title : undefined,
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, context: RefRouteContext) {
  const denied = await requireHolding(request, "capability");
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  try {
    const result = await removeEpisodeCapability(doorContext(), await refOf(context), {
      capability: optionalString(body.capability) ?? optionalString(body.address) ?? "",
      version: optionalString(body.version),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}

