/**
 *   GET /api/foundations/{slug}   one foundation packet: title, fields, files,
 *                                 version, address and page (public). The
 *                                 lookup @miadi/inquiry-weave's
 *                                 foundationLookupFromFront reads. Ref: jgwill/Miadi#713.
 */

import { NextResponse } from "next/server";
import { getFoundationSummary } from "@/lib/foundations";
import { canonicalFoundationRef, foundationRoute } from "@/app/chronicle/lib/dsl";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  const f = getFoundationSummary(slug);
  if (!f) return NextResponse.json({ error: "foundation_not_found", message: `No foundation packet named ${slug}` }, { status: 404 });
  return NextResponse.json({
    foundation: {
      slug: f.slug,
      title: f.title,
      fields: f.fields,
      files: f.files,
      generated: f.generated,
      hasLedger: f.hasLedger,
      version: f.version ?? null,
      address: canonicalFoundationRef(f.slug),
      route: foundationRoute({ slug: f.slug }),
    },
  });
}
