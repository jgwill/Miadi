/**
 *   GET /api/repositories/impact?package=@scope/name[&bump=major|minor|patch]
 *
 * What bumping a package touches: the first-party packages it consumes, who
 * consumes it directly and through others, and with a bump, which direct
 * consumers' ranges stop reaching the new version and what each needs
 * (widen a range, or release again because `workspace:*` publishes the
 * exact version). Read from the scan @miadi/relational-git-repository-mapper
 * ships, each package grounded at a commit. 404 when the scan read no such
 * package. No session data, so the read tier suffices.
 */

import { NextResponse } from "next/server";
import { repositoryImpact } from "@miadi/relational-git-repository-mapper";
import { requireApiAccess } from "@/lib/api-access";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const denied = await requireApiAccess(request, { readOnly: true });
  if (denied) return denied;
  const headers = { "cache-control": "no-store" };
  const params = new URL(request.url).searchParams;
  const pkg = params.get("package")?.trim();
  const bump = params.get("bump")?.trim() || undefined;
  if (!pkg) return NextResponse.json({ error: "usage", message: "?package=@scope/name is needed" }, { status: 400, headers });
  if (bump && !["major", "minor", "patch"].includes(bump)) {
    return NextResponse.json({ error: "usage", message: "bump is major, minor or patch" }, { status: 400, headers });
  }
  try {
    const read = repositoryImpact(pkg, bump as "major" | "minor" | "patch" | undefined);
    if (!read.impact) return NextResponse.json({ ...read, error: "not_found", message: `${pkg} is not a package the shipped scan read` }, { status: 404, headers });
    return NextResponse.json(read, { headers });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : String(error) }, { status: 500, headers });
  }
}
