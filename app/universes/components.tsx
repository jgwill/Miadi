/**
 * The pieces the universes' pages share (jgwill/Miadi#1264). Shapes and icons
 * are those of `skills/miadi-ui-signature`.
 */

import Link from "next/link"
import { ArrowUpRight, ChevronLeft, type LucideIcon } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { COLUMN_STYLE, PAGE_STYLE } from "@/app/repositories/shared"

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

/** A page of the universes: where one comes from, what this is, its facts, then what it holds. */
export function UniversePage({ back, title, facts, children }: { back?: { href: string; label: string }; title: string; facts?: string[]; children: React.ReactNode }) {
  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          {back && (
            <Link href={back.href} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 4, alignSelf: "flex-start", minHeight: 34, paddingRight: 8, borderRadius: 8, fontSize: 12.5, color: PALETTE.accent, textDecoration: "none" }}>
              <ChevronLeft size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
              {back.label}
            </Link>
          )}
          <h1 style={{ fontSize: 22, margin: 0, overflowWrap: "anywhere" }}>{title}</h1>
          {facts && <Facts facts={facts} />}
        </header>
        {children}
      </div>
    </main>
  )
}

/** One thing one can open, the whole row the link: its kind at the left, its name in gold, a fact, the arrow. */
export function OpenRow({ href, icon: Icon, kind, name, fact, label }: { href: string; icon: LucideIcon; kind: string; name: string; fact?: string; label: string }) {
  return (
    <Link href={href} className={`${ROW_CLASS} miadi-press`} title={label} aria-label={label} style={{ ...ROW, textDecoration: "none" }}>
      <Icon size={15} strokeWidth={1.9} aria-hidden color={PALETTE.textDim} style={{ flex: "0 0 auto" }} />
      <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, flex: "0 0 auto" }}>{kind}</span>
      <span style={{ fontSize: 13, color: PALETTE.accent, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
      {fact && <span style={{ fontSize: 12, color: PALETTE.faint, flex: "0 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fact}</span>}
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>
        <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />
      </span>
    </Link>
  )
}

export const ROWS = { display: "flex", flexDirection: "column", gap: 6 } as const
export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
