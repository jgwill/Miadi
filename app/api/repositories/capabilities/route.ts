/**
 *   GET /api/repositories/capabilities                        every capability and the repositories that provide it
 *   GET /api/repositories/capabilities?repository=owner/name  what that repository provides: its packages, CLIs and skills
 *
 * Each capability is a node of @medicine-wheel/capabilities, and each
 * provider a `provides` edge. The rows were read from the repositories'
 * default branches by `miadi-repomap scan`, each grounded in a commit, and
 * stay pending until a person reads them (lane K7c). Read first from
 * MIADI_REPOSITORY_CAPABILITIES when set. No session data, so the read tier
 * suffices.
 */

import { NextResponse } from "next/server";
import { repositoryCapabilities } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { readOnly: true });
  if (denied) return denied;
  const headers = { "cache-control": "no-store" };
  const repository = new URL(request.url).searchParams.get("repository")?.trim() || undefined;
  try {
    return NextResponse.json(repositoryCapabilities(repository), { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers });
  }
}
