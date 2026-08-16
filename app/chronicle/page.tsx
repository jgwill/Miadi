import { getManifest } from "./lib/getManifest"
import { getVoicedEpisodes } from "./lib/episodeRoom"
import { enrichManifest } from "./lib/inference"
import { listOpenAttention } from "./lib/attention"
import { ChronicleExplorer } from "./components/ChronicleExplorer"
import { AttentionBoard } from "./components/AttentionBoard"
import { PALETTE, FONT_SANS } from "./lib/theme"

export const dynamic = "force-dynamic"

export default async function ChroniclePage() {
  const manifest = await getManifest()
  // Voices that exist — folder audio or bound ledger records — not the
  // presence of an episode.yaml (jgwill/Miadi#604).
  const entries = enrichManifest(manifest, await getVoicedEpisodes())
  // What needs a human, chronicle-wide — the first thing the page says.
  const attention = await listOpenAttention()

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
      <AttentionBoard items={attention} />
      <ChronicleExplorer
        entries={entries}
        generatedAt={manifest.generatedAt}
        collisions={collisions}
        series={manifest.series}
      />
    </main>
  )
}
