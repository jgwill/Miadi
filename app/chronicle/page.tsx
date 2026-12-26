import Link from "next/link"
import { Orbit } from "lucide-react"
import { universesOpenTo } from "@/lib/universes"
import { communityEpisodes, getVisibleManifest, readerIsSignedIn } from "@/lib/chronicle-audience"
import { getVoicedEpisodes } from "./lib/episodeRoom"
import { enrichManifest } from "./lib/inference"
import { listOpenAttention } from "./lib/attention"
import { ChronicleExplorer } from "./components/ChronicleExplorer"
import { PALETTE, FONT_SANS } from "./lib/theme"

export const dynamic = "force-dynamic"

export default async function ChroniclePage() {
  // A visitor's shelf leaves out the episodes marked for the community (jgwill/Miadi#712).
  const manifest = await getVisibleManifest()
  // Voices that exist — folder audio or bound ledger records — not the
  // presence of an episode.yaml (jgwill/Miadi#604).
  const entries = enrichManifest(manifest, await getVoicedEpisodes())
  // What needs a human, chronicle-wide — entered as a view of the explorer.
  const signedIn = await readerIsSignedIn()
  const hidden = signedIn ? new Set<string>() : communityEpisodes()
  const attention = (await listOpenAttention()).filter((item) => !hidden.has(item.episode))

  // The way to the other universes, for a reader who has more than this one open (jgwill/Miadi#1264).
  // On a host with one universe the shelf is what it always was.
  const others = universesOpenTo({ signedIn }).length - 1

  const collisions = manifest.diagnostics.filter((d) => d.code.includes("collision")).length

  return (
    <main
      style={{
        background: PALETTE.bg,
        color: PALETTE.text,
        fontFamily: FONT_SANS,
        minHeight: "100vh",
      }}
    >
      {others > 0 && (
        <Link href="/universes" className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, margin: "6px 12px 0", padding: "0 8px", borderRadius: 8, fontSize: 13, color: PALETTE.accent, textDecoration: "none" }}>
          <Orbit size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
          The universes open to you
        </Link>
      )}
      <ChronicleExplorer
        entries={entries}
        attention={attention}
        generatedAt={manifest.generatedAt}
        collisions={collisions}
        series={manifest.series}
      />
    </main>
  )
}
