/**
 *   GET /api/repositories/capability?address=miadi-capability:<owner>/<repo>/<kind>/<name>
 *
 * One capability, by the address episodes, inquiries, ceremony diaries and
 * circle turns cite it by (Episode 568's Capability Registry): its row (what
 * its files say, where and at which commit they were read, its review state)
 * and, for a package, what it consumes and what consumes it, and the episodes
 * that used, revised or brought it into being, as far as the reader may see
 * them. The page
 * /capabilities/<owner>/<repo>/<kind>/<name> reads it. The read tier
 * suffices, as on /api/repositories/capabilities. For the write tier only, it
 * also lists the sessions whose inventory record names the capability (used,
 * revised, brought into being), as /api/repositories/{owner}/{name} lists a
 * repository's sessions (jgwill/Miadi#993).
 */

import { NextResponse } from "next/server";
import { findCapability } from "@miadi/relational-git-repository-mapper";
import { mayWrite, requireApiAccess } from "@/lib/api-access";
import { canonicalCapabilityRef, capabilityPageRoute, parseCapabilityUri } from "@/app/chronicle/lib/dsl";
import { capabilityHoldersOf } from "@/lib/capability-info";
import { getVisibleManifestFor } from "@/lib/chronicle-audience";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const USAGE = "GET /api/repositories/capability?address=miadi-capability:<owner>/<repo>/<kind>/<name>";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { readOnly: true });
  if (denied) return denied;
  const headers = { "cache-control": "no-store" };
  const address = new URL(request.url).searchParams.get("address")?.trim() ?? "";
  const parsed = parseCapabilityUri(address);
  if (!parsed) return NextResponse.json({ error: "not a capability address", usage: USAGE }, { status: 400, headers });
  try {
    // The episodes holding it, as far as this reader may see them (jgwill/Miadi#712).
    let visible = new Set<string>();
    try {
      visible = new Set((await getVisibleManifestFor(request)).episodes.map((e) => e.name));
    } catch {
      // The audience is unknown: no episode is named.
    }
    const episodes = capabilityHoldersOf(canonicalCapabilityRef(parsed)).filter((h) => visible.has(h.episode));
    const record = findCapability(parsed, { sessions: await mayWrite(request) });
    if (!record) {
      return NextResponse.json({ error: "not_found", canonical: parsed.canonical, episodes, message: `${parsed.owner}/${parsed.repo} provides no ${parsed.kind} named ${parsed.name} in the rows the registry has read` }, { status: 404, headers });
    }
    return NextResponse.json({ canonical: parsed.canonical, page: capabilityPageRoute(parsed), ...record, episodes }, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers });
  }
}
