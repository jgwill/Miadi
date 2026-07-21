import { getManifest } from "./lib/getManifest"
import { enrichManifest } from "./lib/inference"
import { ChronicleExplorer } from "./components/ChronicleExplorer"
import { PALETTE, FONT_SANS } from "./lib/theme"

export const dynamic = "force-dynamic"

export default async function ChroniclePage() {
  const manifest = await getManifest()
  const entries = enrichManifest(manifest)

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
      <ChronicleExplorer
        entries={entries}
        generatedAt={manifest.generatedAt}
        collisions={collisions}
        series={manifest.series}
      />
    </main>
  )
}
