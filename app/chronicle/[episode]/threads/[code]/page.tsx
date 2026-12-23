// One plot thread of an episode, as its record keeps it (`threads.yaml#<code>`):
// what it wants and where it stands, its beats with when and by whom they were
// recorded, the groupings proposed from them, and the belts the Wampum bridge
// made from the record (Episode 57), with this thread lit. The open door sends
// `miadi-chronicle:<N>/threads.yaml#<code>` here. Ref: jgwill/Miadi#780.
import type { CSSProperties } from "react"
import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { accessDoor } from "@/components/community/access-door"
import { episodeHiddenFromReader, readerIsSignedIn } from "@/lib/chronicle-audience"
import { forReader } from "@/lib/host-text"
import { pageTitle } from "@/lib/page-title"
import { EpisodeBelts } from "../../../components/EpisodeBelts"
import { openPageOfNumber } from "../../../lib/numberDoor"
import { groupingsOf, readThreads, threadBelts } from "../../../lib/threads"
import { FONT_MONO, FONT_SANS, PALETTE } from "../../../lib/theme"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ episode: string; code: string }>; searchParams?: Promise<Record<string, string | string[] | undefined>> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { episode, code } = await params
  const folder = decodeURIComponent(episode)
  // The title of a community episode's thread is not told to a visitor (jgwill/Miadi#1361).
  if (await episodeHiddenFromReader(folder)) return { title: pageTitle("Plot thread") }
  const record = forReader(readThreads(folder), await readerIsSignedIn())
  const thread = record?.threads.find((t) => t.code === decodeURIComponent(code))
  return { title: pageTitle(thread ? `${thread.code} · ${thread.name}` : "Plot thread") }
}

const door = (address: string) => `/api/chronicle/open?uri=${encodeURIComponent(address)}`

const section: CSSProperties = { background: PALETTE.panel, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, padding: 16, marginTop: 16 }
const label: CSSProperties = { fontSize: 11, letterSpacing: "0.12em", textTransform: "uppercase", color: PALETTE.muted, margin: "0 0 6px" }
const mono: CSSProperties = { fontFamily: FONT_MONO, fontSize: 12 }
const link: CSSProperties = { color: PALETTE.accent, textDecoration: "none" }

export default async function PlotThreadPage({ params, searchParams }: Params) {
  const { episode: rawEpisode, code: rawCode } = await params
  const folder = decodeURIComponent(rawEpisode)
  const code = decodeURIComponent(rawCode)
  await openPageOfNumber(folder, ["threads", code], searchParams)
  if (await episodeHiddenFromReader(folder)) {
    const gate = await accessDoor("signed-in", "This episode is shared with the community; it is not public yet.")
    if (gate) return gate
  }
  const whole = await readerIsSignedIn()
  const record = forReader(readThreads(folder), whole)
  const thread = record?.threads.find((t) => t.code === code)
  if (!record || !thread) notFound()

  const address = `${record.address}/threads.yaml#${thread.code}`
  // A belt is shown only from an episode this reader may open (a public thread can be carried by a community episode).
  const belts = []
  for (const { folder: holder, belt } of threadBelts(record.address)) {
    if (!(await episodeHiddenFromReader(holder))) belts.push(forReader(belt, whole))
  }
  const groupings = forReader(groupingsOf(folder, thread.code), whole)
  const beats = [...thread.beats].reverse()

  return (
    <main style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh", padding: "24px 16px 64px" }}>
      <div style={{ maxWidth: 980, margin: "0 auto" }}>
        <nav style={{ fontSize: 13, color: PALETTE.muted }}>
          <a href={`/chronicle/${encodeURIComponent(folder)}`} style={link}>
            {record.address}
          </a>{" "}
          ·{" "}
          <a href={`/chronicle/${encodeURIComponent(folder)}/threads`} style={link}>
            its plot threads
          </a>{" "}
          · <span style={mono}>{address}</span>
        </nav>

        <header style={{ marginTop: 12 }}>
          <p style={label}>Plot thread · {thread.code}</p>
          <h1 style={{ margin: 0, fontSize: 26, lineHeight: 1.25 }}>{thread.name}</h1>
          <p style={{ margin: "8px 0 0", fontSize: 14, color: PALETTE.textDim }}>
            {thread.state && (
              <span style={{ ...mono, border: `1px solid ${PALETTE.accent}`, color: PALETTE.accentSoft, borderRadius: 4, padding: "1px 6px", marginRight: 8 }}>{thread.state}</span>
            )}
            {thread.stateNote}
          </p>
        </header>

        {(thread.wantedResult || thread.currentReality) && (
          <section style={{ ...section, display: "grid", gap: 16, gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
            {thread.wantedResult && (
              <div>
                <p style={label}>Wanted result</p>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{thread.wantedResult}</p>
              </div>
            )}
            {thread.currentReality && (
              <div>
                <p style={label}>Current reality</p>
                <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{thread.currentReality}</p>
              </div>
            )}
          </section>
        )}

        <section style={section}>
          <p style={label}>Beats · newest first · {thread.beats.length}</p>
          <ol style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {beats.map((beat, i) => (
              <li key={`${beat.ref}-${i}`} style={{ borderLeft: `2px solid ${PALETTE.accent}`, padding: "4px 0 12px 14px", marginLeft: 4 }}>
                <p style={{ margin: 0, fontSize: 12, color: PALETTE.muted }}>
                  {beat.at ?? "undated"}
                  {beat.by ? ` · recorded by ${beat.by}` : ""}
                </p>
                <p style={{ margin: "2px 0", lineHeight: 1.5 }}>{beat.what}</p>
                {beat.ref &&
                  (beat.href ? (
                    <a href={beat.href} style={{ ...mono, ...link }} target={beat.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
                      {beat.ref}
                    </a>
                  ) : (
                    <span style={{ ...mono, color: PALETTE.muted }}>{beat.ref}</span>
                  ))}
              </li>
            ))}
          </ol>
        </section>

        <section style={{ ...section, display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", fontSize: 13 }}>
          {thread.carriedBy && (
            <p style={{ margin: 0 }}>
              <span style={{ color: PALETTE.muted }}>Carried by</span> {thread.carriedBy}
            </p>
          )}
          {record.keeper && (
            <p style={{ margin: 0 }}>
              <span style={{ color: PALETTE.muted }}>Record kept by</span> {record.keeper}
            </p>
          )}
          {thread.openedAt && (
            <p style={{ margin: 0 }}>
              <span style={{ color: PALETTE.muted }}>Opened</span> {thread.openedAt}
              {thread.openedByBeat ? ` by ${thread.openedByBeat}` : ""}
            </p>
          )}
          {thread.committedByBeat && (
            <p style={{ margin: 0 }}>
              <span style={{ color: PALETTE.muted }}>Committed by</span> {thread.committedByBeat}
            </p>
          )}
          {thread.dependsOn.length > 0 && (
            <p style={{ margin: 0 }}>
              <span style={{ color: PALETTE.muted }}>Depends on</span>{" "}
              {thread.dependsOn.map((d, i) => (
                <span key={d}>
                  {i > 0 && ", "}
                  <a href={`/chronicle/${encodeURIComponent(folder)}/threads/${encodeURIComponent(d)}`} style={link}>
                    {d}
                  </a>
                </span>
              ))}
            </p>
          )}
        </section>

        <section style={section}>
          <p style={label}>On the belt · the Wampum Narrative Engine</p>
          {belts.length > 0 ? (
            <>
              <p style={{ margin: "0 0 8px", fontSize: 13, color: PALETTE.textDim }}>
                The bridge of <a href={door("miadi-chronicle:57")} style={link}>Episode 57</a> carried this thread record onto a belt; {thread.code} is lit, one bead per
                beat it carried. A belt here is read, never woven.
              </p>
              <EpisodeBelts belts={belts} lit={thread.code} defaultOpen />
            </>
          ) : (
            <p style={{ margin: 0, fontSize: 13, color: PALETTE.textDim }}>
              No belt that you may open has been made from this record yet. The bridge of Episode 57 makes one from a thread record.
            </p>
          )}
        </section>

        {groupings.length > 0 && (
          <section style={section}>
            <p style={label}>Groupings proposed from its beats</p>
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {groupings.map((g) => (
                <li key={`${g.file}-${g.name}`} style={{ marginBottom: 8 }}>
                  <strong>{g.name}</strong>{" "}
                  <span style={{ fontSize: 12, color: PALETTE.muted }}>
                    {g.beats} of its beats · proposed by {g.proposedBy}
                    {g.for ? ` for ${g.for}` : ""}
                  </span>
                  {g.why && <p style={{ margin: "2px 0 0", fontSize: 13, color: PALETTE.textDim }}>{g.why}</p>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p style={{ marginTop: 16, fontSize: 12, color: PALETTE.muted }}>
          The record itself:{" "}
          <a href={`/chronicle/${encodeURIComponent(folder)}?file=threads.yaml`} style={link}>
            threads.yaml in the room
          </a>
          . Cite this thread on a card at the Author&apos;s Desk as <span style={mono}>{address}</span>.
        </p>
      </div>
    </main>
  )
}
