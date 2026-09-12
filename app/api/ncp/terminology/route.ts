import { NextResponse } from "next/server"
import { TERMINOLOGY, lookup, search } from "@miadi/ncp-story-studio/terminology"

export const dynamic = "force-dynamic"

/**
 * The canonical NCP vocabulary. Read-only reference data, so it is open the way
 * the terminology documentation it comes from is open.
 */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const query = url.searchParams.get("q")?.trim() ?? ""
  const exact = url.searchParams.get("term")?.trim() ?? ""

  if (exact.length > 0) {
    return NextResponse.json({
      term: exact,
      hits: lookup(exact).map((hit) => ({ section: hit.section.slug, name: hit.name, ...hit.entry })),
    })
  }

  if (query.length > 0) {
    return NextResponse.json({
      query,
      hits: search(query, 40).map((hit) => ({ section: hit.section.slug, name: hit.name, ...hit.entry })),
    })
  }

  return NextResponse.json({
    source_repo: TERMINOLOGY.source_repo,
    synced_at: TERMINOLOGY.synced_at,
    sections: TERMINOLOGY.sections.map((section) => ({
      slug: section.slug,
      title: section.title,
      count: section.entries.length,
    })),
    legacy_terms: TERMINOLOGY.legacy_terms.length,
  })
}
