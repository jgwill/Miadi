/**
 *   GET /api/foundations   every foundation packet this app serves, with the
 *                          @miadi/foundations version (public). Ref: jgwill/Miadi#713.
 */

import { NextResponse } from "next/server";
import { foundationsVersion, listFoundationSummaries } from "@/lib/foundations";
import { canonicalFoundationRef, foundationRoute } from "@/app/chronicle/lib/dsl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  const foundations = listFoundationSummaries().map((f) => ({
    slug: f.slug,
    title: f.title,
    fields: f.fields,
    files: f.files,
    generated: f.generated,
    address: canonicalFoundationRef(f.slug),
    route: foundationRoute({ slug: f.slug }),
  }));
  return NextResponse.json({ version: foundationsVersion() ?? null, count: foundations.length, foundations });
}
