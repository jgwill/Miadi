/** While the factory reads the drawing from GitHub (up to 6 s): the working glyph (critic third pass U31). */
import { LoaderCircle } from "lucide-react"
import { FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"

export default function Loading() {
  return (
    <main style={{ minHeight: "100vh", background: PALETTE.bg, color: PALETTE.textDim, fontFamily: FONT_SANS }}>
      <div role="status" style={{ maxWidth: 1200, margin: "0 auto", padding: "20px 14px", display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
        <LoaderCircle size={16} strokeWidth={1.9} color={PALETTE.faint} aria-hidden className="animate-spin motion-reduce:animate-none" style={{ flex: "0 0 auto" }} />
        Reading the drawing
      </div>
    </main>
  )
}
