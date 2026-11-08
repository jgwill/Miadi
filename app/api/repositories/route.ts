/**
 *   GET /api/repositories   every repository a mapping hub holds or a session record names, for a viewer who may write
 *
 * The rows come from the hub at MIADI_REPOSITORY_MAPPING_HUB (a jgwill/jgwill
 * clone; its meta mapping reads the hubs it registers). The sessions come from
 * the witness team's inventory (MIADI_SESSION_INVENTORY_DIR). Without a hub,
 * every repository says "no mapping yet". A reader who may not write gets 403:
 * session missions stay with those who may act on them.
 * Ref: rispecs/developer-suite/repository-mapping/STATUS.md (P4) in jgwill/medicine-wheel.
 */

import { NextResponse } from "next/server";
import { repositoryListing } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  if (denied) return denied;
  try {
    return NextResponse.json(await repositoryListing(), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers: { "cache-control": "no-store" } });
  }
}
