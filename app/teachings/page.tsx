import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { BookOpen, BookText, CircleCheck, GraduationCap, Hash, ListChecks, MessageSquarePlus, ScrollText } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { byEpisode, listTeachings, requestStates, teachingRef, termsIndex } from "@/packages/teachings/src/index"
import { episodeAddress, episodeHref, FACTS, ICON, RequestRow, SectionTitle, TeachingRow, TeachingsShell } from "./components"
import { episodeTitle, readRequests, teachingsRoot } from "./lib/teachings"
import { stewardship } from "./lib/stewardship"
import { circleFromNode } from "@medicine-wheel/community-identity"
import { wheel } from "@/lib/wheel"
import { RequestBox } from "./request-box"
import { RelayedRequest } from "./steward"

export const metadata: Metadata = { title: pageTitle("Teachings") }
export const dynamic = "force-dynamic"

const SECTION = { borderTop: `1px solid ${PALETTE.border}`, marginTop: 28, paddingTop: 18 } as const

/**
 * Teachings: how the factory works, in words a twelve-year-old can follow, taught by Miette.
 * Each one is a file in the teachings/ folder of the episode that produced it, so the section shows the
 * teachings under their episodes, an index of every term they explain, and each request for a teaching with
 * where it stands. Episode 573, rispecs/teachings/teachings.rispec.md, S1, S2, S6, S7.
 */
export default async function TeachingsPage({ searchParams }: { searchParams: Promise<{ ask?: string | string[]; about?: string | string[] }> }) {
  const query = await searchParams
  const ask = typeof query.ask === "string" && query.ask.trim() ? query.ask.trim().slice(0, 500) : undefined
  // What the question is about, an address such as miadi-chronicle://257, from the room it was asked in.
  const about = ask && typeof query.about === "string" && /^miadi-[a-z]+:\/\/\S{1,200}$/.test(query.about.trim()) ? query.about.trim() : undefined
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(ask ? `/teachings?ask=${encodeURIComponent(ask)}${about ? `&about=${encodeURIComponent(about)}` : ""}` : "/teachings"))
  const teachings = listTeachings(teachingsRoot())
  const episodes = byEpisode(teachings)
  const terms = termsIndex(teachings)
  const requests = requestStates(readRequests(), teachings)
  const existing = teachings.map((t) => ({ ref: teachingRef(t), title: t.title }))
  const rights = await stewardship(identity)
  // The name of each circle a steward chose for a request, so a request reads "talked about in <circle>".
  const heldNames = new Map<string, string>()
  for (const circle of new Set(requests.map((r) => r.held?.circle).filter((c): c is string => !!c))) {
    const node = await wheel().nodes.get(circle).catch(() => null)
    const name = circleFromNode(node)?.name
    if (name) heldNames.set(circle, name)
  }
  const titles = new Map<string, string | null>()
  const titleOf = (folder: string) => {
    if (!titles.has(folder)) titles.set(folder, episodeTitle(folder))
    return titles.get(folder) ?? null
  }
  return (
    <TeachingsShell>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 24, gap: 10, margin: "0 0 6px" }}>
        <GraduationCap aria-hidden size={24} strokeWidth={1.8} style={ICON} />
        Teachings
      </h1>
      <p style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.55, margin: "0 0 14px" }}>
        How the factory works, explained so that someone who has never seen it can follow. Miette teaches them, and you can listen to each one.
      </p>
      <ol style={{ color: PALETTE.textDim, display: "grid", fontSize: 14, gap: 6, lineHeight: 1.5, listStyle: "none", margin: "0 0 22px", padding: 0 }}>
        <li style={{ alignItems: "flex-start", display: "flex", gap: 8 }}>
          <ScrollText aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span>An episode of work ends, and something in it needs explaining.</span>
        </li>
        <li style={{ alignItems: "flex-start", display: "flex", gap: 8 }}>
          <GraduationCap aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span>Miette writes the teaching in that episode and speaks it. The episode is then marked as having a teaching available.</span>
        </li>
        <li style={{ alignItems: "flex-start", display: "flex", gap: 8 }}>
          <BookOpen aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span>The teaching appears here, under its episode, and each word it explains joins the index below.</span>
        </li>
        <li style={{ alignItems: "flex-start", display: "flex", gap: 8 }}>
          <MessageSquarePlus aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, marginTop: 2 }} />
          <span>You may ask for a teaching. The agents hear your words in the episode&apos;s circle, and you see here where your request stands.</span>
        </li>
      </ol>
      <p style={{ margin: "0 0 22px" }}>
        <Link href="/teachings/process" className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
          <ListChecks aria-hidden size={16} strokeWidth={1.9} style={ICON} />
          How a teaching is written, and the prompts that guide each step
        </Link>
      </p>

      {episodes.length === 0 && <p style={{ color: PALETTE.textDim, fontSize: 15 }}>No teaching is written yet.</p>}
      <div style={{ display: "grid", gap: 22 }}>
        {episodes.map((group) => {
          const title = titleOf(group.episode)
          return (
            <section key={group.episode} aria-label={`Teachings of ${episodeAddress(group.episodeNumber, group.episode)}`}>
              <h2 style={{ color: PALETTE.text, fontSize: 17, fontWeight: 650, lineHeight: 1.35, margin: "0 0 4px" }}>
                <Link href={episodeHref(group.episode)} style={{ color: PALETTE.accent, textDecoration: "none" }}>
                  {group.episodeNumber !== undefined ? `Episode ${group.episodeNumber}` : group.episode}
                </Link>
                {title ? ` · ${title}` : ""}
              </h2>
              <p className="miadi-facts" style={{ ...FACTS, margin: "0 0 10px" }}>
                <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
                  <CircleCheck aria-hidden size={13} strokeWidth={1.9} style={ICON} />
                  teaching available
                </span>
                <span>{group.teachings.length === 1 ? "1 teaching" : `${group.teachings.length} teachings`}</span>
                <span>{episodeAddress(group.episodeNumber, group.episode)}</span>
              </p>
              <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
                {group.teachings.map((t) => (
                  <li key={t.file}>
                    <TeachingRow t={t} />
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      <section id="terms" style={SECTION}>
        <SectionTitle icon={<Hash aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>What is explained</SectionTitle>
        <p style={{ margin: "0 0 4px" }}>
          <Link href="/teachings/terms" className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
            <BookText aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            Open the glossary: each word as the teachings say it
          </Link>
        </p>
        <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5, margin: 0 }}>
          {terms.length === 0 ? "No term is explained yet." : `${terms.length} ${terms.length === 1 ? "word is" : "words are"} explained across ${teachings.length} ${teachings.length === 1 ? "teaching" : "teachings"}. Each has a page with the sentence where a teaching says what it is.`}
        </p>
      </section>

      <section id="asked" style={SECTION}>
        <SectionTitle icon={<MessageSquarePlus aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Asked for</SectionTitle>
        {requests.length === 0 ? (
          <p style={{ color: PALETTE.textDim, fontSize: 14, margin: 0 }}>Nobody has asked for a teaching yet.</p>
        ) : (
          <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
            {requests.map((r) => (
              <RequestRow
                key={r.at}
                r={r}
                mine={r.person.id === identity.person.id}
                hostTitle={r.host && !r.teaching ? titleOf(r.host) : undefined}
                rights={rights}
                heldName={r.held?.circle ? heldNames.get(r.held.circle) : undefined}
              />
            ))}
          </ul>
        )}
        <RequestBox person={identity.person.name} ask={ask} about={about} teachings={existing} />
        {rights.steward && <RelayedRequest teachings={existing} />}
      </section>
    </TeachingsShell>
  )
}
