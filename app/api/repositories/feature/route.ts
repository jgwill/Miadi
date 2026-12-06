/**
 *   GET /api/repositories/feature?address=miadi-feature:<owner>/<repo>/<slug>
 *
 * One feature, by the address an episode's manifest, an issue or a circle turn
 * cites it by (jgwill/medicine-wheel#195): the owner hub's row
 * (`features.jsonl`: what it is, its stage, its issues, the episodes that
 * develop it), the platform capability it realizes, and the episodes whose
 * `episode.yaml` names it, as far as the reader may see them. The page
 * /features/<owner>/<repo>/<slug> reads it. The read tier suffices, as on
 * /api/repositories/capability.
 */

import { NextResponse } from "next/server";
import { mayWrite, requireApiAccess } from "@/lib/api-access";
import { canonicalFeatureRef, featurePageRoute, parseFeatureUri } from "@/app/chronicle/lib/dsl";
import { featureHoldersOf, featureLookupOf } from "@/lib/feature-info";
import { getVisibleManifestFor } from "@/lib/chronicle-audience";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const USAGE = "GET /api/repositories/feature?address=miadi-feature:<owner>/<repo>/<slug>";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { readOnly: true });
  if (denied) return denied;
  const headers = { "cache-control": "no-store" };
  const address = new URL(request.url).searchParams.get("address")?.trim() ?? "";
  const parsed = parseFeatureUri(address);
  if (!parsed) return NextResponse.json({ error: "not a feature address", usage: USAGE }, { status: 400, headers });
  // The episodes whose manifest names it, as far as this reader may see them (jgwill/Miadi#712).
  let visible = new Set<string>();
  try {
    visible = new Set((await getVisibleManifestFor(request)).episodes.map((e) => e.name));
  } catch {
    // The audience is unknown: no episode is named.
  }
  const holders = featureHoldersOf(canonicalFeatureRef(parsed)).filter((h) => visible.has(h.episode));
  const { hub, record } = await featureLookupOf(parsed);
  // Where the hub lives on this host is for the write tier; any reader learns whether one is read.
  const hubShown = (await mayWrite(request)) ? { state: hub.state, ...(hub.path ? { path: hub.path } : {}) } : { state: hub.state };
  if (!record) {
    const message = hub.state === "no-hub"
      ? "This host reads no repository mapping hub, so no feature can be found here."
      : hub.state === "read"
        ? `The owner hub holds no feature ${parsed.slug} of ${parsed.owner}/${parsed.repo}.`
        : "The repository mapping hub could not be read.";
    return NextResponse.json({ error: "not_found", canonical: parsed.canonical, hub: hubShown, holders, message }, { status: 404, headers });
  }
  return NextResponse.json({ canonical: parsed.canonical, page: featurePageRoute(parsed), hub: hubShown, ...record, holders }, { headers });
}
