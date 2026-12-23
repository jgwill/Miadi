// An episode's plot threads (`threads.yaml`), one line each, opening the
// thread viewer. Ref: jgwill/Miadi#780.
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { accessDoor } from "@/components/community/access-door"
import { episodeHiddenFromReader, readerIsSignedIn } from "@/lib/chronicle-audience"
import { forReader } from "@/lib/host-text"
import { pageTitle } from "@/lib/page-title"
import { openPageOfNumber } from "../../lib/numberDoor"
import { readThreads } from "../../lib/threads"
import { FONT_MONO, FONT_SANS, PALETTE } from "../../lib/theme"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ episode: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata(): Promise<Metadata> {
  return { title: pageTitle("Plot threads") }
}

export default async function PlotThreadsPage({ params, searchParams }: Params) {
  const folder = decodeURIComponent((await params).episode)
  await openPageOfNumber(folder, ["threads"], searchParams)
  if (await episodeHiddenFromReader(folder)) {
    const gate = await accessDoor("signed-in", "This episode is shared with the community; it is not public yet.")
    if (gate) return gate
  }
  const record = forReader(readThreads(folder), await readerIsSignedIn())
  if (!record) notFound()
  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh", padding: "24px 16px 64px" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <a href={`/chronicle/${encodeURIComponent(folder)}`} style={{ color: PALETTE.accent, textDecoration: "none", fontSize: 13 }}>
          {record.address}
        </a>
        <h1 style={{ margin: "8px 0 4px", fontSize: 24 }}>Plot threads</h1>
        <p style={{ margin: "0 0 16px", fontSize: 13, color: PALETTE.muted }}>
          {record.threads.length} threads{record.keeper ? `, kept by ${record.keeper}` : ""}.
        </p>
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {record.threads.map((t) => (
            <li key={t.code}>
              <a
                href={`/chronicle/${encodeURIComponent(folder)}/threads/${encodeURIComponent(t.code)}`}
                style={{ display: "block", background: PALETTE.panel, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 8, padding: "10px 14px", color: PALETTE.text, textDecoration: "none" }}
              >
                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.accent }}>{t.code}</span> {t.name}
                <span style={{ display: "block", fontSize: 12, color: PALETTE.muted, marginTop: 2 }}>
                  {t.beats.length} beats{t.state ? ` · ${t.state}` : ""}
                  {t.beats.at(-1)?.at ? ` · latest ${t.beats.at(-1)!.at}` : ""}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
