import type { CSSProperties, ReactNode } from "react"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { CircleCheck, LoaderCircle, TriangleAlert } from "lucide-react"
import { FAILED, glyph, SPIN, when } from "@/components/research/pieces"

/** A date as one fact: `when` holds a dot of its own, which reads as two facts in a line of them. */
export const stamp = (at?: string | null) => when(at ?? undefined).replace("\u00a0·\u00a0", "\u00a0")

/** One line that says where the page is: it reads, it has nothing, or it could not read. */
export function StateLine({ state, children }: { state: "reading" | "none" | "failed"; children: ReactNode }) {
  const color = state === "failed" ? FAILED : PALETTE.textDim
  return (
    <p role={state === "failed" ? "alert" : "status"} style={{ display: "flex", alignItems: "center", gap: 8, margin: 0, fontSize: 14, lineHeight: 1.45, color }}>
      {state === "reading" ? <LoaderCircle size={16} strokeWidth={1.9} aria-hidden className={SPIN} style={{ flex: "0 0 auto" }} /> : glyph(state === "failed" ? TriangleAlert : CircleCheck, color)}
      <span style={{ minWidth: 0 }}>{children}</span>
    </p>
  )
}

const CSS = `.plan-facts { display: flex; flex-wrap: wrap; align-items: center; margin-left: -1.2em; clip-path: inset(0 -4px 0 1.2em); }
.plan-facts > *::before { content: "·"; display: inline-block; width: 1.2em; text-align: center; color: #5f5f5f; }`

/** Facts in one line. Each carries its dot before it and the line's own start is clipped, so a wrapped line begins with its words. */
export function Facts({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <>
      <style href="plan-facts" precedence="default">{CSS}</style>
      <span className="plan-facts" style={{ fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.faint, ...style }}>{children}</span>
    </>
  )
}
