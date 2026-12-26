/**
 * The pieces the universes' pages share (jgwill/Miadi#1264), rendered on the
 * server. The rows are in `rows.tsx`. Shapes and icons are those of
 * `skills/miadi-ui-signature`.
 */

import Link from "next/link"
import { ChevronRight, Orbit } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { COLUMN_STYLE, PAGE_STYLE } from "@/app/repositories/shared"
import { readersOf } from "@/lib/universes"

export const LINE = { fontSize: 12.5, color: PALETTE.textDim, lineHeight: 1.5, margin: 0, overflowWrap: "anywhere" } as const
const FACTS = { fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint, lineHeight: 1.5 } as const

/** Facts in one faint line, a middle dot between them. */
export function Facts({ facts }: { facts: string[] }) {
  return (
    <div className="miadi-facts" style={FACTS}>
      {facts.map((fact) => <span key={fact} style={{ display: "inline-block", maxWidth: "100%", overflowWrap: "anywhere" }}>{fact}</span>)}
    </div>
  )
}

/** A page of the universes: where it is, from `/universes` down, what this is, its facts, then what it holds. */
export function UniversePage({ up = [], title, facts, children }: { up?: { href: string; label: string }[]; title: string; facts?: string[]; children: React.ReactNode }) {
  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {up.length > 0 && (
            <nav aria-label="Where this is" style={{ display: "flex", flexWrap: "wrap", alignItems: "center" }}>
              {up.map((one, i) => (
                <Link key={one.href} href={one.href} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 34, paddingRight: 8, borderRadius: 8, fontSize: 12.5, color: PALETTE.accent, textDecoration: "none" }}>
                  {i === 0 ? <Orbit size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} /> : <ChevronRight size={16} strokeWidth={1.9} color={PALETTE.faint} aria-hidden style={{ flex: "0 0 auto" }} />}
                  {one.label}
                </Link>
              ))}
            </nav>
          )}
          <h1 style={{ fontSize: 27, fontWeight: 800, lineHeight: 1.25, margin: 0, overflowWrap: "anywhere" }}>{title}</h1>
          {facts && <Facts facts={facts} />}
        </header>
        {children}
      </div>
    </main>
  )
}

export const ROWS = { display: "flex", flexDirection: "column", gap: 6 } as const
/** Who reads what a page shows. Someone with no place in the universe is told that they see a part of it. */
export const whoReads = (universe: Parameters<typeof readersOf>[0], reads: boolean) => (reads ? `read by ${readersOf(universe)}` : "only its public episodes are shown")
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
