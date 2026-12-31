import { CircleCheck, CircleDashed, LoaderCircle, PencilLine } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import type { Recommendation } from "@/lib/plan-room"

export const recommendationWords = (r: Recommendation | null) => (r === "accept" ? "Miette says accept" : r === "revise" ? "Miette says revise" : "Miette read it")

/** What Miette made of a plan, as the glyph that leads its row and its page. */
export function ReadingGlyph({ recommendation, reading, size = 18 }: { recommendation: Recommendation | null; reading?: boolean; size?: number }) {
  const props = { size, strokeWidth: 1.9, "aria-hidden": true as const, style: { flex: "0 0 auto", color: recommendation === "revise" ? PALETTE.accent : PALETTE.textDim } }
  if (reading) return <LoaderCircle {...props} className="animate-spin motion-reduce:animate-none" />
  if (recommendation === "revise") return <PencilLine {...props} />
  if (recommendation === "accept") return <CircleCheck {...props} />
  return <CircleDashed {...props} />
}
