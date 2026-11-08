import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { findTeaching } from "@/packages/teachings/src/index"
import { teachingsRoot } from "../../lib/teachings"
import { RequestBox } from "../../request-box"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string; slug: string }> }

export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const { episode, slug } = await params
  const t = findTeaching(teachingsRoot(), decodeURIComponent(episode), slug)
  return { title: pageTitle(t ? t.title : "Teaching") }
}

/** One teaching: its text, its voice, what it explains and the episode that holds it. Scenario S1. */
export default async function TeachingPage({ params }: Context) {
  const { episode, slug } = await params
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(`/teachings/${episode}/${slug}`))
  const t = findTeaching(teachingsRoot(), decodeURIComponent(episode), slug)
  if (!t) notFound()
  const facts = { color: "#959595", fontFamily: FONT_MONO, fontSize: 12 } as const
  return (
    <main style={{ margin: "0 auto", maxWidth: 760, padding: "24px 16px 64px" }}>
      <Link href="/teachings" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", fontSize: 14, gap: 6, textDecoration: "none" }}>
        <ArrowLeft aria-hidden size={15} strokeWidth={1.9} />
        Teachings
      </Link>
      <h1 style={{ color: PALETTE.text, fontSize: 24, lineHeight: 1.3, margin: "12px 0 6px" }}>{t.title}</h1>
      {t.answers && <p style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.55, margin: "0 0 8px" }}>{t.answers}</p>}
      <p style={{ ...facts, margin: "0 0 16px" }}>
        taught by {t.teacher}
        {t.audience ? ` · for ${t.audience}` : ""}
        {t.asked_by ? ` · asked by ${t.asked_by}${t.asked_on ? ` on ${t.asked_on}` : ""}` : ""}
      </p>
      {t.voice && (
        <audio controls preload="none" src={`/api/voice/audio/${encodeURIComponent(`${t.voice}.mp3`)}`} style={{ display: "block", margin: "0 0 18px", width: "100%" }}>
          This browser does not play audio.
        </audio>
      )}
      <article style={{ color: PALETTE.text, fontSize: 17, lineHeight: 1.65 }}>
        {t.paragraphs.map((p, i) => (
          <p key={i} style={{ margin: "0 0 14px" }}>
            {p}
          </p>
        ))}
      </article>
      {t.explains.length > 0 && (
        <section style={{ borderTop: `1px solid ${PALETTE.border}`, marginTop: 20, paddingTop: 14 }}>
          <h2 style={{ color: PALETTE.textDim, fontSize: 14, fontWeight: 600, margin: "0 0 8px" }}>What it explains</h2>
          <ul style={{ display: "flex", flexWrap: "wrap", gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
            {t.explains.map((term) => (
              <li key={term} style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 999, color: PALETTE.text, fontSize: 13, padding: "3px 10px" }}>
                {term}
              </li>
            ))}
          </ul>
        </section>
      )}
      <p style={{ ...facts, marginTop: 16 }}>
        {t.episodeNumber !== undefined ? (
          <Link href={`/chronicle/${t.episode}`} style={{ color: "#959595" }}>
            miadi-chronicle://{t.episodeNumber}
          </Link>
        ) : (
          t.episode
        )}
        {` · ${t.file.split("/").slice(1).join("/")}`}
        {t.skill ? ` · for agents: skill ${t.skill}` : ""}
      </p>
      <RequestBox about={t.episodeNumber !== undefined ? `miadi-chronicle://${t.episodeNumber}` : undefined} />
    </main>
  )
}
