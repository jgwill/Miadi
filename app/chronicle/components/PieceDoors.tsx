import Link from "next/link"
import { ArrowRight, Film, Music, type LucideIcon } from "lucide-react"
import { PALETTE } from "../lib/theme"
import type { ShelfKind } from "../lib/pieces"

const DOORS: { kind: ShelfKind; label: string; icon: LucideIcon }[] = [
  { kind: "film", label: "FILM", icon: Film },
  { kind: "music", label: "MUSIC", icon: Music },
]

/** The two doors to the Chronicle's films and music, on its own page and on both of theirs (jgwill/Miadi#1430). */
export function PieceDoors({ current }: { current?: ShelfKind }) {
  return (
    <nav aria-label="Film and music" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, margin: "0 0 18px" }}>
      {DOORS.map(({ kind, label, icon: Icon }) => (
        <Link
          key={kind}
          href={`/chronicle/${kind}`}
          aria-current={kind === current ? "page" : undefined}
          className="miadi-press"
          style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 64, padding: "0 16px", border: `1px solid ${PALETTE.accent}`, borderRadius: 10, ...(kind === current ? { background: "#2e2716" } : {}), color: PALETTE.text, fontSize: 18, fontWeight: 800, letterSpacing: "0.03em" }}
        >
          <Icon size={24} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.accent }} />
          <span style={{ flex: "1 1 auto" }}>{label}</span>
          {kind !== current && <ArrowRight size={18} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.accent }} />}
        </Link>
      ))}
    </nav>
  )
}
