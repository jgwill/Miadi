"use client"

/**
 * The teachings an episode produced, in its room: each a row that opens the teaching in the Teachings section.
 * An episode with a teaching has reached the stage "teaching available" (Episode 573, S6 and S7); the stage is
 * read from the files, `<episode>/teachings/*.md`. The page reads them server-side and passes this view.
 */
import Link from "next/link"
import { ArrowUpRight, AudioLines, GraduationCap } from "lucide-react"
import { FONT_MONO, PALETTE } from "../lib/theme"

export interface EpisodeTeachingView {
  slug: string
  title: string
  teacher: string
  answers?: string
  /** True when the teaching has a spoken version. */
  spoken: boolean
  /** The address the section opens it at. */
  href: string
}

const ICON = { flex: "0 0 auto" } as const

export function EpisodeTeachings({ teachings }: { teachings: EpisodeTeachingView[] }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 12.5, gap: 6 }}>
        <GraduationCap aria-hidden size={14} strokeWidth={1.9} style={ICON} />
        A teaching is available for this episode.
      </div>
      {teachings.map((t) => (
        <Link
          key={t.slug}
          href={t.href}
          className="miadi-press miadi-row"
          style={{ alignItems: "center", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "6px 3px 6px 10px", textDecoration: "none" }}
        >
          <span style={{ display: "grid", flex: "1 1 auto", gap: 2, minWidth: 0 }}>
            <span style={{ color: PALETTE.accent, fontSize: 13, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere" }}>{t.title}</span>
            <span style={{ color: PALETTE.muted, display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 10.5, gap: 8 }}>
              <span>taught by {t.teacher}</span>
              {t.spoken && (
                <span style={{ alignItems: "center", display: "inline-flex", gap: 3 }}>
                  <AudioLines aria-hidden size={11} strokeWidth={1.9} style={ICON} />
                  can be heard
                </span>
              )}
            </span>
          </span>
          <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
        </Link>
      ))}
    </div>
  )
}
