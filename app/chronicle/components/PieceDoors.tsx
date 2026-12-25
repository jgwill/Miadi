import Link from "next/link"
import { Film, Music, type LucideIcon } from "lucide-react"
import { PALETTE } from "../lib/theme"
import type { ShelfKind } from "../lib/pieces"

const DOORS: { kind: ShelfKind; label: string; icon: LucideIcon }[] = [
  { kind: "film", label: "FILM", icon: Film },
  { kind: "music", label: "MUSIC", icon: Music },
]

/** The two doors to the Chronicle's films and music, on its own page and on both of theirs (jgwill/Miadi#1430). */
export function PieceDoors({ current }: { current?: ShelfKind }) {
  return (
    <nav aria-label="Film and music" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxWidth: 440, margin: "0 0 18px" }}>
      {DOORS.map(({ kind, label, icon: Icon }) => (
        <Link
          key={kind}
          href={`/chronicle/${kind}`}
          aria-current={kind === current ? "page" : undefined}
          className="miadi-press"
          style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 56, padding: "0 14px", border: `1px solid ${kind === current ? PALETTE.accent : PALETTE.border}`, borderRadius: 10, color: PALETTE.text, fontSize: 16, fontWeight: 800, letterSpacing: "0.03em" }}
        >
          <Icon size={20} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", color: PALETTE.accent }} />
          {label}
        </Link>
      ))}
    </nav>
  )
}
