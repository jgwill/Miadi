/**
 *   GET  /api/chronicle/episodes/{ref}/foundations   the foundation packets an episode holds (public)
 *   POST /api/chronicle/episodes/{ref}/foundations   { foundation, source?, relation?, land?, dryRun? }
 *
 * A POST records the packet under `foundations:` in episode.yaml with the
 * @miadi/foundations version this app serves, puts the `foundation:<slug>`
 * knowledge node and the episode→foundation edge on the wheel, and lands.
 * `source: "episode"` holds a packet the episode wrote under
 * `foundations/<topic>/`. Ref: jgwill/Miadi#713.
 */

import { attachEpisodeFoundation, listEpisodeFoundations } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { getFoundationSummary } from "@/lib/foundations";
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
    const { identity, foundations } = await listEpisodeFoundations(doorContext(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) {
      return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    }
    return noStore({ episode: { path: identity.name, number: identity.number }, foundations, count: foundations.length });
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
    const result = await attachEpisodeFoundation(
      {
        ...doorContext(),
        // The packets this app serves at /foundations, under the version it serves them.
        foundationLookup: async (slug) => {
          const packet = getFoundationSummary(slug);
          return packet
            ? { slug, title: packet.title, ...(packet.version ? { version: packet.version } : {}), fields: packet.fields }
            : null;
        },
      },
      await refOf(context),
      {
        foundation: optionalString(body.foundation) ?? optionalString(body.slug) ?? "",
        source: body.source === "episode" ? "episode" : "package",
        relation: optionalString(body.relation),
        land: optionalBoolean(body.land, true),
        dryRun: optionalBoolean(body.dryRun, false),
      },
    );
    return noStore(result, result.dryRun ? 200 : 201);
  } catch (error) {
    return errorResponse(error);
  }
}
