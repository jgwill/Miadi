"use client"

import { useId, type ReactNode, type Ref } from "react"
import { ChevronDown, ChevronUp, type LucideIcon } from "lucide-react"
import { PALETTE } from "../lib/theme"

/** One line under an episode's title that says what the episode holds, and opens it in place (jgwill/Miadi#1430). */
export function PieceLine({ id, label, words, icon: Icon, open, onToggle, place, children }: { id?: string; label: string; words: string; icon: LucideIcon; open: boolean; onToggle: () => void; place?: Ref<HTMLElement>; children: ReactNode }) {
  const cards = useId()
  const Chevron = open ? ChevronUp : ChevronDown
  return (
    <section ref={place} id={id} aria-label={label} style={{ marginTop: 14, scrollMarginTop: "60vh", border: `1px solid ${open ? PALETTE.accent : PALETTE.border}`, borderRadius: 10, background: PALETTE.panel }}>
      <button type="button" className="miadi-press" onClick={onToggle} aria-expanded={open} aria-controls={cards} style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: 46, padding: "0 12px", border: "none", borderRadius: 10, color: PALETTE.text, font: "inherit", fontSize: 15, fontWeight: 700, textAlign: "left" }}>
        <Icon size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.accent }} />
        <span style={{ flex: "1 1 auto" }}>{words}</span>
        <Chevron size={17} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
      </button>
      {/* Closed, nothing of the files is asked for: a player starts to read its film as soon as it stands on the page. */}
      <div id={cards} hidden={!open} style={{ padding: "0 10px 10px" }}>{open && children}</div>
    </section>
  )
}
