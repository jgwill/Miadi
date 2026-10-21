/**
 *   GET  /api/chronicle/episodes/{ref}/tracing   the tracing resources an episode holds, by domain and resource (public);
 *                                                a viewer who may manage prompts gets each prompt's page at the
 *                                                provider, one who may manage traces every other resource's
 *   POST /api/chronicle/episodes/{ref}/tracing   { reference | domain+resource+id, name?, version?, label?, session?,
 *                                                  relation?, backstage?, ui_url?, land?, dryRun? }
 *
 * A POST records the resource under `tracing:` in episode.yaml (never a key,
 * a base URL or a provider), puts the `tracing:<domain>/<resource>/<id>`
 * knowledge node on the wheel with the provider and, when given, the
 * provider's page in its metadata, the episode→resource edge, and lands.
 * A prompt given with a label and no version is held at the version that label
 * names now, asked of the provider; the label stays as how it was chosen.
 * A prompt is managed under "What episodes hold → Prompts", every other
 * resource under "Traces" (jgwill/Miadi#830).
 * Ref: jgwill/Miadi#769 (A3).
 */

import { isTracingResource, tracingHoldingKind } from "@miadi/episodic-memory-schema";
import { attachEpisodeTracing, listEpisodeTracing } from "@miadi/inquiry-weave";
import { isTracingDomain, parseTracingRef, tracingReference } from "@miadi/tracing";
import { tracingService } from "@/app/chronicle/lib/artefactRef";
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
    const [prompts, traces] = await Promise.all([mayHold(request, "prompt"), mayHold(request, "trace")]);
    const links = prompts || traces;
    const listed = await listEpisodeTracing(doorContext(), await refOf(context), { includeLinks: links });
    const { identity, provider } = listed;
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    // A link to the provider goes only to a viewer who may manage that kind.
    const tracing = listed.tracing.map(({ ui_url, ...entry }) =>
      ui_url && (tracingHoldingKind(entry.resource) === "prompt" ? prompts : traces) ? { ...entry, ui_url } : entry,
    );
    return noStore({ episode: { path: identity.name, number: identity.number }, tracing, count: tracing.length, provider, links });
  } catch (error) {
    return errorResponse(error);
  }
}

/**
 * A label moves and a version does not, so a prompt held by its label alone is
 * pinned to the version the label names now (miadi-foundation:tracing-provider-vocabulary
 * F5). Answers the reference and version to write; when the provider cannot answer,
 * the body is written as given.
 */
async function pinLabelledPrompt(body: Record<string, unknown>): Promise<{ reference?: string; version?: number | string }> {
  const reference = optionalString(body.reference);
  const version = typeof body.version === "number" ? body.version : optionalString(body.version);
  const label = optionalString(body.label);
  const ref = reference ? parseTracingRef(reference) : null;
  const domain = ref?.domain ?? optionalString(body.domain);
  const resource = ref?.resource ?? optionalString(body.resource);
  const id = ref?.id ?? optionalString(body.id);
  if (!label || version !== undefined || ref?.version !== undefined || resource !== "prompt" || !id || !isTracingDomain(domain)) {
    return { reference, version };
  }
  const pinned = (await tracingService().prompt(domain, id, { label }))?.version;
  if (pinned === undefined) return { reference, version };
  return ref ? { reference: tracingReference(domain, "prompt", id, pinned) } : { reference, version: pinned };
}

/** The kind this POST holds: a prompt, or (for every other resource, and a body that names none) a trace. */
function holdingKindOf(body: Record<string, unknown>): "prompt" | "trace" {
  const reference = optionalString(body.reference);
  const resource = (reference ? parseTracingRef(reference)?.resource : undefined) ?? optionalString(body.resource);
  return isTracingResource(resource) ? tracingHoldingKind(resource) : "trace";
}

export async function POST(request: Request, context: RefRouteContext) {
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  const denied = await requireHolding(request, holdingKindOf(body));
  if (denied) return denied;
  try {
    const pinned = await pinLabelledPrompt(body);
    const result = await attachEpisodeTracing(doorContext(), await refOf(context), {
      reference: pinned.reference,
      domain: optionalString(body.domain),
      resource: optionalString(body.resource),
      id: optionalString(body.id),
      name: optionalString(body.name),
      version: pinned.version,
      label: optionalString(body.label),
      session: optionalString(body.session),
      relation: optionalString(body.relation),
      backstage: Array.isArray(body.backstage) ? body.backstage.map(String) : undefined,
      ui_url: optionalString(body.ui_url),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
