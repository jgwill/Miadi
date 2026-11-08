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
  const wanted = url.searchParams.get("section")?.trim() ?? ""

  if (wanted.length > 0) {
    const found = TERMINOLOGY.sections.find((candidate) => candidate.slug === wanted)
    if (!found) {
      return NextResponse.json(
        { error: `no section \`${wanted}\`. Known: ${TERMINOLOGY.sections.map((s) => s.slug).join(", ")}` },
        { status: 404 },
      )
    }
    return NextResponse.json({
      section: found.slug,
      title: found.title,
      intro: found.intro,
      entries: found.entries,
    })
  }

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
    // owner/repo, not the path it was generated from on this host (jgwill/Miadi#712)
    source_repo: TERMINOLOGY.source_repo.split("/").slice(-2).join("/"),
    synced_at: TERMINOLOGY.synced_at,
    sections: TERMINOLOGY.sections.map((section) => ({
      slug: section.slug,
      title: section.title,
      count: section.entries.length,
    })),
    legacy_terms: TERMINOLOGY.legacy_terms.length,
  })
}
