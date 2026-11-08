import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { CircleDashed, MessageSquareText, TriangleAlert } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { listExplorations } from "@/lib/staging-read.mjs"
import { atThePage } from "./lib/access"
import { stagingRoot } from "./lib/staging"
import { ExplorerShell, NotOpen } from "./shell"

export const metadata: Metadata = { title: pageTitle("Explorations"), robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/**
 * What is being explored before it becomes an episode, newest first (`host.rispec.md`, scenario 1).
 * On any other host there is no such page. Ref: jgwill/Miadi#966.
 */
export default async function ExplorerList() {
  const where = await atThePage()
  if (where === "not-here") notFound()
  if (where === "signed-out") redirect(signInHref("/explorer"))
  if ("notOpen" in where) return <NotOpen name={where.notOpen} />
  const explorations = listExplorations(stagingRoot()) as { slug: string; title: string; intent: string; modified: number; answers: number; unheard: number; files: number }[]
  return (
    <ExplorerShell>
      <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.55, margin: "0 0 14px" }}>What could become an episode. Nothing here is one until you choose it.</p>
      <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
        {explorations.map((e) => (
          <li key={e.slug}>
            <Link href={`/explorer/${encodeURIComponent(e.slug)}`} className="miadi-press miadi-row" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "block", padding: "12px 12px", textDecoration: "none" }}>
              <span style={{ display: "block", fontSize: 16, fontWeight: 650, lineHeight: 1.35, overflowWrap: "anywhere" }}>{e.title}</span>
              {e.intent && <span style={{ color: PALETTE.textDim, display: "block", fontSize: 14, lineHeight: 1.5, marginTop: 4, overflowWrap: "anywhere" }}>{e.intent}</span>}
              {e.unheard > 0 && (
                <span style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 14, gap: 6, marginTop: 8 }}>
                  <TriangleAlert aria-hidden size={15} strokeWidth={1.9} style={{ color: "var(--mw-south-ink, #ff7b72)", flex: "0 0 auto" }} />
                  {e.unheard === 1 ? "The circle has not heard one answer" : `The circle has not heard ${e.unheard} answers`}
                </span>
              )}
              <span className="miadi-facts" style={{ alignItems: "center", color: "#959595", display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, gap: 6, marginTop: 8 }}>
                <span>{day(e.modified)}</span>
                <span>{e.files === 1 ? "1 file" : `${e.files} files`}</span>
                {e.answers > 0 ? (
                  <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
                    <MessageSquareText aria-hidden size={13} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
                    {e.answers === 1 ? "1 answer" : `${e.answers} answers`}
                  </span>
                ) : (
                  <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
                    <CircleDashed aria-hidden size={13} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
                    not answered
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {explorations.length === 0 && <p style={{ color: PALETTE.textDim, fontSize: 15 }}>Nothing is staged here right now.</p>}
    </ExplorerShell>
  )
}
