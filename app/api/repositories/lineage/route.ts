/**
 *   GET /api/repositories/lineage                        every lineage: which git repository learned from which
 *   GET /api/repositories/lineage?repository=owner/name  what that repository learned from, and who learned from it
 *
 * A lineage is not a dependency: `learned-from` names what a repository took
 * from another and carries on its own (Episode 297, V5 and V6). Read from
 * MIADI_REPOSITORY_LINEAGE when set, then the rows
 * @miadi/relational-git-repository-mapper ships. No session data, so the
 * read tier suffices.
 */

import { NextResponse } from "next/server";
import { repositoryLineage } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { readOnly: true });
  if (denied) return denied;
  const headers = { "cache-control": "no-store" };
  const repository = new URL(request.url).searchParams.get("repository")?.trim() || undefined;
  try {
    return NextResponse.json(repositoryLineage(repository), { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers });
  }
}
