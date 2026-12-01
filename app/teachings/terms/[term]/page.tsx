import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft, ArrowUpRight, BookOpen, BookText, CalendarDays, Network, Quote } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { listTeachings, markTerms, termPage } from "@/packages/teachings/src/index"
import { FACTS, ICON, SectionTitle, teachingHref, TeachingRow, TermChips, TeachingsShell } from "../../components"
import { teachingsRoot } from "../../lib/teachings"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ term: string }> }

export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const { term } = await params
  const page = termPage(listTeachings(teachingsRoot()), decodeURIComponent(term))
  return { title: pageTitle(page ? `${page.term} · Glossary` : "Glossary") }
}

const SECTION = { borderTop: `1px solid ${PALETTE.border}`, marginTop: 22, paddingTop: 14 } as const
const paragraphHref = (t: Parameters<typeof teachingHref>[0], paragraph: number) => `${teachingHref(t)}#p${paragraph + 1}`

/**
 * One word of the glossary: the sentence in which a teaching says what it is, every paragraph that says it with
 * the word marked, the teachings that explain it, and the words explained beside it. Built from the teachings'
 * own text and from nothing written for the page. Episode 573, S1. When several teachings say what the word is,
 * each sentence carries the day its teaching's words date from (revised, else asked), the most recent first, so a
 * reader tells today's definition from an earlier one (jgwill/Miadi#1152).
 */
export default async function TermPage({ params }: Context) {
  const { term } = await params
  const slug = decodeURIComponent(term)
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(`/teachings/terms/${term}`))
  const page = termPage(listTeachings(teachingsRoot()), slug)
  if (!page) notFound()
  const definition = page.definition
  // The other teachings' own sentences for the word: shown only when there is more than one, each with its day.
  const others = page.definitions.filter((d) => d !== definition)
  // The day a sentence dates from, said the same way wherever it shows: after its link, in the faint facts line.
  // The day is the teaching's, not the sentence's: a revision may have left this sentence as it was. The words say so.
  const dayOf = (s: { date: string; teaching: { revised_on?: string } }) => (s.teaching.revised_on ? `its teaching was revised on ${s.date}` : s.date ? `its teaching was asked for on ${s.date}` : "its teaching has no date")
  return (
    <TeachingsShell>
      <Link href="/teachings/terms" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
        <ArrowLeft aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        Glossary
      </Link>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 26, gap: 10, lineHeight: 1.3, margin: "12px 0 10px" }}>
        <BookText aria-hidden size={24} strokeWidth={1.8} style={ICON} />
        {page.term}
      </h1>

      {definition && (
        <section aria-label="What it is" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, margin: "0 0 6px", padding: "12px 14px" }}>
          <p style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 17, gap: 10, lineHeight: 1.6, margin: 0 }}>
            <Quote aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, marginTop: 6 }} />
            <span>{definition.text}</span>
          </p>
          <Link href={paragraphHref(definition.teaching, definition.paragraph)} className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
            <span>
              {definition.teaching.teacher} in &ldquo;{definition.teaching.title}&rdquo;, paragraph {definition.paragraph + 1}
            </span>
            <ArrowUpRight aria-hidden size={15} strokeWidth={1.9} style={ICON} />
          </Link>
          <p className="miadi-facts" style={{ ...FACTS, margin: 0 }}>
            <span>{dayOf(definition)}</span>
            {others.length > 0 && <span>{others.length === 1 ? "1 other teaching says it, below" : `${others.length} other teachings say it, below`}</span>}
          </p>
        </section>
      )}

      <p className="miadi-facts" style={{ ...FACTS, margin: "8px 0 0" }}>
        <span>{page.teachings.length === 1 ? "explained in 1 teaching" : `explained in ${page.teachings.length} teachings`}</span>
        <span>{page.said.length === 1 ? "said in 1 paragraph" : `said in ${page.said.length} paragraphs`}</span>
      </p>

      {others.length > 0 && (
        <section style={SECTION}>
          <SectionTitle icon={<CalendarDays aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>How the other teachings say it, by the day of their teaching</SectionTitle>
          <ul style={{ display: "grid", gap: 12, listStyle: "none", margin: 0, padding: 0 }}>
            {others.map((d) => (
              <li key={`${d.teaching.file}#${d.paragraph}`} style={{ borderLeft: `2px solid ${PALETTE.border}`, display: "grid", gap: 4, paddingLeft: 12 }}>
                <p style={{ color: PALETTE.text, fontSize: 16, lineHeight: 1.65, margin: 0 }}>{d.text}</p>
                <Link href={paragraphHref(d.teaching, d.paragraph)} className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 13, gap: 6, minHeight: 34, textDecoration: "none" }}>
                  {d.teaching.title}, paragraph {d.paragraph + 1}
                  <ArrowUpRight aria-hidden size={14} strokeWidth={1.9} style={ICON} />
                </Link>
                <p className="miadi-facts" style={{ ...FACTS, margin: 0 }}>
                  <span>{dayOf(d)}</span>
                  {!d.defines && <span>says the word without saying what it is</span>}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section style={SECTION}>
        <SectionTitle icon={<Quote aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Where it is said</SectionTitle>
        <ul style={{ display: "grid", gap: 12, listStyle: "none", margin: 0, padding: 0 }}>
          {page.said.map((s) => (
            <li key={`${s.teaching.file}#${s.paragraph}`} style={{ borderLeft: `2px solid ${PALETTE.border}`, display: "grid", gap: 4, paddingLeft: 12 }}>
              <p style={{ color: PALETTE.text, fontSize: 16, lineHeight: 1.65, margin: 0 }}>
                {markTerms(s.text, [page.term]).map((part, i) =>
                  part.term ? (
                    <mark key={i} style={{ background: "transparent", color: "inherit", fontWeight: 750 }}>
                      {part.text}
                    </mark>
                  ) : (
                    <span key={i}>{part.text}</span>
                  ),
                )}
              </p>
              <Link href={paragraphHref(s.teaching, s.paragraph)} className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", fontSize: 13, gap: 6, minHeight: 34, textDecoration: "none" }}>
                {s.teaching.title}, paragraph {s.paragraph + 1}
                <ArrowUpRight aria-hidden size={14} strokeWidth={1.9} style={ICON} />
              </Link>
              <p className="miadi-facts" style={{ ...FACTS, margin: 0 }}>
                <span>{dayOf(s)}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      {page.together.length > 0 && (
        <section style={SECTION}>
          <SectionTitle icon={<Network aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Explained beside it</SectionTitle>
          <TermChips terms={page.together.map((t) => t.term)} />
        </section>
      )}

      <section style={SECTION}>
        <SectionTitle icon={<BookOpen aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Teachings that explain it</SectionTitle>
        <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
          {page.teachings.map((t) => (
            <li key={t.file}>
              <TeachingRow t={t} withEpisode />
            </li>
          ))}
        </ul>
      </section>
    </TeachingsShell>
  )
}
