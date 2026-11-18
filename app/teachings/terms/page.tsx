import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import { ArrowLeft, BookText } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { listTeachings, termPage, termsIndex } from "@/packages/teachings/src/index"
import { FACTS, ICON, TeachingsShell } from "../components"
import { teachingsRoot } from "../lib/teachings"

export const metadata: Metadata = { title: pageTitle("Glossary · Teachings") }
export const dynamic = "force-dynamic"

/**
 * The glossary: every word the teachings explain, each with the sentence in which a teaching says what it is,
 * in that teaching's own words. Nothing here is written for the glossary: a word with no defining sentence
 * shows the first sentence that says it, and the page says so. Episode 573, S1.
 */
export default async function GlossaryPage() {
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref("/teachings/terms"))
  const teachings = listTeachings(teachingsRoot())
  // Filed past a leading article, French or English, so "une cérémonie" is under C: the term itself is shown whole.
  const past = (term: string) => term.replace(/^(?:(?:un|une|des|le|la|les|du|a|an|the)\s+|l['’])(?=\S)/i, "")
  const filed = (term: string) => past(term).normalize("NFD").replace(/\p{M}/gu, "").charAt(0).toUpperCase()
  const terms = termsIndex(teachings)
    .map((entry) => ({ entry, page: termPage(teachings, entry.slug), letter: filed(entry.term) }))
    .sort((a, b) => a.letter.localeCompare(b.letter, "fr") || past(a.entry.term).localeCompare(past(b.entry.term), "fr"))
  const letters = [...new Set(terms.map((t) => t.letter))]
  return (
    <TeachingsShell>
      <Link href="/teachings" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
        <ArrowLeft aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        Teachings
      </Link>
      <h1 style={{ alignItems: "center", color: PALETTE.text, display: "flex", fontSize: 24, gap: 10, margin: "12px 0 6px" }}>
        <BookText aria-hidden size={24} strokeWidth={1.8} style={ICON} />
        Glossary
      </h1>
      <p style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.55, margin: "0 0 14px" }}>
        Every word the teachings explain. Each one shows the sentence where a teaching says what it is, in the teaching&apos;s own words, and where to read more.
      </p>
      {terms.length === 0 ? (
        <p style={{ color: PALETTE.textDim, fontSize: 15 }}>No term is explained yet.</p>
      ) : (
        <>
          <nav aria-label="Letters" style={{ display: "flex", flexWrap: "wrap", gap: 6, margin: "0 0 18px" }}>
            {letters.map((letter) => (
              <a key={letter} href={`#letter-${letter}`} className="miadi-press" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, display: "inline-flex", fontSize: 14, justifyContent: "center", minHeight: 34, minWidth: 34, textDecoration: "none" }}>
                {letter}
              </a>
            ))}
          </nav>
          <div style={{ display: "grid", gap: 22 }}>
            {letters.map((letter) => (
              <section key={letter} id={`letter-${letter}`} aria-label={`Words starting with ${letter}`} style={{ scrollMarginTop: 80 }}>
                <h2 style={{ color: PALETTE.faint, fontSize: 12, fontWeight: 800, letterSpacing: "0.06em", margin: "0 0 8px" }}>{letter}</h2>
                <ul style={{ display: "grid", gap: 8, listStyle: "none", margin: 0, padding: 0 }}>
                  {terms
                    .filter((t) => t.letter === letter)
                    .map(({ entry, page }) => (
                      <li key={entry.slug}>
                        <Link href={`/teachings/terms/${entry.slug}`} className="miadi-press miadi-row" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "block", padding: "10px 12px", textDecoration: "none" }}>
                          <span style={{ display: "block", fontSize: 16, fontWeight: 650 }}>{entry.term}</span>
                          {page?.definition && <span style={{ color: PALETTE.textDim, display: "block", fontSize: 14, lineHeight: 1.5, marginTop: 4, overflowWrap: "anywhere" }}>{page.definition.text}</span>}
                          <span className="miadi-facts" style={{ ...FACTS, marginTop: 6 }}>
                            <span>{entry.teachings.length === 1 ? "1 teaching" : `${entry.teachings.length} teachings`}</span>
                            {page && page.together.length > 0 && <span>{page.together.length === 1 ? "with 1 other word" : `with ${page.together.length} other words`}</span>}
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </TeachingsShell>
  )
}
