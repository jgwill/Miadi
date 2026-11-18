import { NextResponse } from "next/server"
import { communityEpisodes, getVisibleManifestFor } from "@/lib/chronicle-audience"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

/**
 * The episodes this caller may see, for a browser on another host that holds no chronicle
 * (rispecs/events/02-drafts-followed-from-another-host.spec.md, S4; jgwill/Miadi#1054).
 *
 *   GET /api/chronicle/catalog → { episodes: [{ entry, audience }] }
 *
 * `entry` is the chronicle manifest's entry for the episode (number, title, date, status, goal,
 * relations), the same catalog `/chronicle` reads. A visitor gets the public episodes only, and a
 * signed-in person every one, as on `/chronicle` (jgwill/Miadi#712). No vessel file is read here.
 */
export async function GET(request: Request) {
  try {
    const manifest = await getVisibleManifestFor(request)
    const community = communityEpisodes()
    return NextResponse.json(
      {
        episodes: manifest.episodes.map((entry) => ({ entry, audience: community.has(entry.name) ? "community" : "public" })),
      },
      { headers: { "cache-control": "no-store, private" } },
    )
  } catch (err) {
    console.error("[chronicle/catalog]", err)
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500, headers: { "cache-control": "no-store" } })
  }
}
