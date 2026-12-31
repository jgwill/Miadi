import type { CSSProperties, ReactNode } from "react"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { when } from "@/components/research/pieces"

/** A date as one fact: `when` holds a dot of its own, which reads as two facts in a line of them. */
export const stamp = (at?: string | null) => when(at ?? undefined).replace("\u00a0·\u00a0", "\u00a0")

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
