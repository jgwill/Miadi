/**
 *   GET /api/repositories/{owner}/{name}   one repository: its mapping rows (or "no mapping yet") and the sessions that worked in it
 *
 * Matched case-folded, as GitHub names are. 404 when no hub holds the
 * repository and no session record names it. Same access as /api/repositories.
 */

import { NextResponse } from "next/server";
import { repositoryDetail } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ owner: string; name: string }> };

export async function GET(request: Request, context: Context) {
  const denied = await requireApiAccess(request, { write: true, readOnly: true });
  if (denied) return denied;
  const { owner, name } = await context.params;
  const headers = { "cache-control": "no-store" };
  try {
    const detail = await repositoryDetail(`${owner}/${name}`);
    if (!detail.repository) {
      return NextResponse.json({ ...detail, error: "not_found", message: `${owner}/${name} is in no hub and no session record` }, { status: 404, headers });
    }
    return NextResponse.json(detail, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers });
  }
}
