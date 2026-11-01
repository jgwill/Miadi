/**
 *   GET /api/repositories/capability?address=miadi-capability:<owner>/<repo>/<kind>/<name>
 *
 * One capability, by the address episodes, inquiries, ceremony diaries and
 * circle turns cite it by (Episode 568's Capability Registry): its row (what
 * its files say, where and at which commit they were read, its review state)
 * and, for a package, what it consumes and what consumes it. The page
 * /capabilities/<owner>/<repo>/<kind>/<name> reads it. No session data, so
 * the read tier suffices, as on /api/repositories/capabilities.
 */

import { NextResponse } from "next/server";
import { findCapability } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";
import { capabilityPageRoute, parseCapabilityUri } from "@/app/chronicle/lib/dsl";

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
    const record = findCapability(parsed);
    if (!record) {
      return NextResponse.json({ error: "not_found", canonical: parsed.canonical, message: `${parsed.owner}/${parsed.repo} provides no ${parsed.kind} named ${parsed.name} in the rows the registry has read` }, { status: 404, headers });
    }
    return NextResponse.json({ canonical: parsed.canonical, page: capabilityPageRoute(parsed), ...record }, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers });
  }
}
