import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { AudioLines, GraduationCap } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { listTeachings } from "@/packages/teachings/src/index"
import { teachingsRoot } from "./lib/teachings"
import { RequestBox } from "./request-box"

export const metadata: Metadata = { title: pageTitle("Teachings") }
export const dynamic = "force-dynamic"

const SHELL = { margin: "0 auto", maxWidth: 760, padding: "24px 16px 64px" } as const

/**
 * Teachings: how the factory works, in words a twelve-year-old can follow, taught by Miette.
 * Each one is a file in the teachings/ folder of the episode that holds its subject.
 * Episode 573, rispecs/teachings/teachings.rispec.md, scenarios S1 and S2.
 */
export default async function TeachingsPage() {
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref("/teachings"))
  const teachings = listTeachings(teachingsRoot())
  return (
    <main style={SHELL}>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 24, gap: 10, margin: "0 0 6px" }}>
        <GraduationCap aria-hidden size={24} strokeWidth={1.8} style={{ flex: "0 0 auto" }} />
        Teachings
      </h1>
      <p style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.55, margin: "0 0 18px" }}>
        How the factory works, explained so that someone who has never seen it can follow. Miette teaches them, and you can listen to each one.
      </p>
      <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
        {teachings.map((t) => (
          <li key={t.file}>
            <Link
              href={`/teachings/${t.episodeNumber ?? encodeURIComponent(t.episode)}/${t.slug}`}
              className="miadi-press miadi-row"
              style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "block", padding: "12px 12px", textDecoration: "none" }}
            >
              <span style={{ display: "block", fontSize: 16, fontWeight: 650, lineHeight: 1.35 }}>{t.title}</span>
              {t.answers && <span style={{ color: PALETTE.textDim, display: "block", fontSize: 14, lineHeight: 1.5, marginTop: 4 }}>{t.answers}</span>}
              <span className="miadi-facts" style={{ alignItems: "center", color: "#959595", display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, gap: 8, marginTop: 8 }}>
                <span>taught by {t.teacher}</span>
                {t.voice && (
                  <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
                    <AudioLines aria-hidden size={13} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
                    can be heard
                  </span>
                )}
                {t.episodeNumber !== undefined && <span>miadi-chronicle://{t.episodeNumber}</span>}
                {t.explains.length > 0 && <span>{t.explains.length === 1 ? "explains 1 thing" : `explains ${t.explains.length} things`}</span>}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {teachings.length === 0 && <p style={{ color: PALETTE.textDim, fontSize: 15 }}>No teaching is written yet.</p>}
      <RequestBox />
    </main>
  )
}
