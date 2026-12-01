import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowLeft, ArrowUpRight, AudioLines, BookOpen, ChevronDown, CircleDashed, FileClock, Hash, Languages, RefreshCw, ScrollText } from "lucide-react"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import path from "node:path"
import { findTeaching, languageName, listTeachings, markTerms, readParagraphAnswers, relatedTeachings, tallyAnswers, teachingRef, translationsOf } from "@/packages/teachings/src/index"
import { episodeAddress, episodeHref, FACTS, ICON, SectionTitle, teachingHref, TeachingRow, TermChips, termHref, TeachingsShell } from "../../components"
import { episodeTitle, teachingsRoot } from "../../lib/teachings"
import { ParagraphAnswers } from "../../paragraph-answers"
import { RequestBox } from "../../request-box"

export const dynamic = "force-dynamic"

type Context = { params: Promise<{ episode: string; slug: string }> }

export async function generateMetadata({ params }: Context): Promise<Metadata> {
  const { episode, slug } = await params
  const t = findTeaching(teachingsRoot(), decodeURIComponent(episode), slug)
  return { title: pageTitle(t ? t.title : "Teaching"), ...(t?.answers ? { description: t.answers } : {}) }
}

const SECTION = { borderTop: `1px solid ${PALETTE.border}`, marginTop: 22, paddingTop: 14 } as const

/**
 * One teaching: its text with the words it explains marked, Miette's voice, the terms as chips into the
 * section's index, the teachings near it, and the episode that produced it. Scenario S1, S6. When it was
 * revised it says when, why, and where the earlier text is; when it has a translation the two link each other,
 * and the one that has not received the other's last revision says so (jgwill/Miadi#1152).
 */
export default async function TeachingPage({ params }: Context) {
  const { episode, slug } = await params
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(`/teachings/${episode}/${slug}`))
  const root = teachingsRoot()
  const t = findTeaching(root, decodeURIComponent(episode), slug)
  if (!t) notFound()
  const all = listTeachings(root)
  const related = relatedTeachings(all, t)
  const translations = translationsOf(all, t)
  const hostTitle = episodeTitle(t.episode)
  const marked = new Set<string>()
  const paragraphs = t.paragraphs.map((p) => markTerms(p, t.explains, marked))
  const tallies = tallyAnswers(readParagraphAnswers(path.join(root, t.episode), t.slug), t.paragraphs, identity.person.id)
  const answerEpisode = t.episodeNumber !== undefined ? String(t.episodeNumber) : t.episode
  const facts = { ...FACTS, fontFamily: FONT_MONO } as const
  return (
    <TeachingsShell>
      <Link href="/teachings" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", fontSize: 14, gap: 6, minHeight: 34, textDecoration: "none" }}>
        <ArrowLeft aria-hidden size={15} strokeWidth={1.9} style={ICON} />
        Teachings
      </Link>
      <h1 lang={t.language} style={{ color: PALETTE.text, fontSize: 24, lineHeight: 1.3, margin: "12px 0 6px" }}>{t.title}</h1>
      {t.answers && <p lang={t.language} style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.55, margin: "0 0 8px" }}>{t.answers}</p>}
      <p className="miadi-facts" style={{ ...facts, margin: "0 0 16px" }}>
        <span>taught by {t.teacher}</span>
        {t.audience && <span lang={t.language}>for {t.audience}</span>}
        {t.asked_by && <span>asked by {t.asked_by}{t.asked_on ? ` on ${t.asked_on}` : ""}</span>}
        {t.language && <span>in {languageName(t.language)}</span>}
      </p>

      {t.revised_on && (
        <details className="group" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, margin: "0 0 16px" }}>
          <summary className="miadi-press [&::-webkit-details-marker]:hidden" style={{ alignItems: "center", borderRadius: 10, color: PALETTE.textDim, cursor: "pointer", display: "flex", fontSize: 14, gap: 8, listStyle: "none", minHeight: 40, padding: "3px 10px" }}>
            <FileClock aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            <span style={{ color: PALETTE.text, flex: "1 1 auto" }}>Revised on {t.revised_on}</span>
            <span className="group-open:hidden" style={{ fontSize: 13 }}>show what caused it</span>
            <span className="hidden group-open:inline" style={{ fontSize: 13 }}>hide what caused it</span>
            <ChevronDown aria-hidden size={16} strokeWidth={1.9} style={ICON} className="motion-safe:transition-transform group-open:rotate-180" />
          </summary>
          <div style={{ display: "grid", gap: 6, padding: "2px 10px 10px" }}>
            {t.revised_for && <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5, margin: 0, overflowWrap: "anywhere" }}>{t.revised_for}</p>}
            {t.revised_from && (
              <p className="miadi-facts" style={{ ...facts, margin: 0 }}>
                <span>earlier text</span>
                <span title={`${t.revised_from} ${t.file}`}>chronicle commit {t.revised_from.slice(0, 8)}</span>
              </p>
            )}
          </div>
        </details>
      )}

      {translations.length > 0 && (
        <ul aria-label="This teaching in another language" style={{ display: "grid", gap: 8, listStyle: "none", margin: "0 0 16px", padding: 0 }}>
          {translations.map(({ teaching: other, behind }) => (
            <li key={other.file} style={{ display: "grid", gap: 4 }}>
              <Link href={teachingHref(other)} className="miadi-press miadi-row" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "flex", gap: 8, minHeight: 40, padding: "3px 3px 3px 10px", textDecoration: "none" }}>
                <Languages aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim }} />
                <span style={{ color: PALETTE.textDim, flex: "0 0 auto", fontSize: 13 }}>{other.language ? `in ${languageName(other.language)}` : "other version"}</span>
                <span lang={other.language} style={{ color: PALETTE.accent, flex: "1 1 auto", fontSize: 14, fontWeight: 650, overflowWrap: "anywhere" }}>{other.title}</span>
                <ArrowUpRight aria-hidden size={16} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.textDim, margin: "0 9px" }} />
              </Link>
              {behind === "this" && (
                <p style={{ alignItems: "flex-start", color: PALETTE.text, display: "flex", fontSize: 13, gap: 6, lineHeight: 1.5, margin: "0 0 0 2px" }}>
                  <RefreshCw aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, marginTop: 3 }} />
                  <span>This page is behind: that version was revised on {other.revised_on}, and this one has not received that revision yet.</span>
                </p>
              )}
              {behind === "other" && (
                <p style={{ alignItems: "flex-start", color: PALETTE.textDim, display: "flex", fontSize: 13, gap: 6, lineHeight: 1.5, margin: "0 0 0 2px" }}>
                  <CircleDashed aria-hidden size={14} strokeWidth={1.9} style={{ ...ICON, color: PALETTE.faint, marginTop: 3 }} />
                  <span>That version waits for this one&apos;s revision of {t.revised_on}.</span>
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {t.voice ? (
        <section aria-label="The teaching, spoken" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, display: "grid", gap: 8, margin: "0 0 18px", padding: "10px 12px" }}>
          <p style={{ alignItems: "center", color: PALETTE.textDim, display: "flex", fontSize: 14, gap: 6, margin: 0 }}>
            <AudioLines aria-hidden size={16} strokeWidth={1.9} style={ICON} />
            {t.teacher === "miette" ? "Miette speaks this teaching." : `${t.teacher} speaks this teaching.`}
          </p>
          <audio controls preload="none" src={`/api/voice/audio/${encodeURIComponent(`${t.voice}.mp3`)}`} style={{ display: "block", width: "100%" }}>
            This browser does not play audio.
          </audio>
        </section>
      ) : (
        <p className="miadi-facts" style={{ ...facts, margin: "0 0 18px" }}>
          <span style={{ alignItems: "center", display: "inline-flex", gap: 4 }}>
            <CircleDashed aria-hidden size={13} strokeWidth={1.9} style={ICON} />
            not spoken yet
          </span>
        </p>
      )}

      <p style={{ color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5, margin: "0 0 14px" }}>
        Under each paragraph, say whether it makes sense to you. If it does not, say what is not clear: Miette reads your note and revises the paragraph.
      </p>
      <article lang={t.language} style={{ color: PALETTE.text, fontSize: 17, lineHeight: 1.65 }}>
        {paragraphs.map((parts, i) => (
          <div key={i} id={`p${i + 1}`} style={{ scrollMarginTop: 80 }}>
          <p style={{ margin: "0 0 14px" }}>
            {parts.map((part, j) =>
              part.term ? (
                <Link
                  key={j}
                  href={termHref(part.term)}
                  title={`Where "${part.term}" is explained`}
                  style={{ borderBottom: `1px dotted ${PALETTE.faint}`, color: "inherit", textDecoration: "none" }}
                >
                  {part.text}
                </Link>
              ) : (
                <span key={j}>{part.text}</span>
              ),
            )}
          </p>
          <ParagraphAnswers episode={answerEpisode} slug={t.slug} tally={tallies[i]} />
          </div>
        ))}
      </article>

      {t.explains.length > 0 && (
        <section style={SECTION}>
          <SectionTitle icon={<Hash aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>What it explains</SectionTitle>
          <TermChips terms={t.explains} />
        </section>
      )}

      {related.length > 0 && (
        <section style={SECTION}>
          <SectionTitle icon={<BookOpen aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>Also</SectionTitle>
          <ul style={{ display: "grid", gap: 10, listStyle: "none", margin: 0, padding: 0 }}>
            {related.map((r) => (
              <li key={r.file}>
                <TeachingRow t={r} withEpisode={r.episode !== t.episode} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section style={SECTION}>
        <SectionTitle icon={<ScrollText aria-hidden size={14} strokeWidth={1.9} style={ICON} />}>From</SectionTitle>
        <Link href={episodeHref(t.episode)} className="miadi-press miadi-row" style={{ border: `1px solid ${PALETTE.border}`, borderRadius: 10, color: PALETTE.text, display: "block", padding: "10px 12px", textDecoration: "none" }}>
          <span style={{ color: PALETTE.accent, display: "block", fontSize: 15, fontWeight: 650, lineHeight: 1.35 }}>
            {t.episodeNumber !== undefined ? `Episode ${t.episodeNumber}` : t.episode}
            {hostTitle ? ` · ${hostTitle}` : ""}
          </span>
          <span style={{ color: PALETTE.textDim, display: "block", fontSize: 14, lineHeight: 1.5, marginTop: 4 }}>This episode produced the teaching. Its room keeps the work it came from.</span>
          <span className="miadi-facts" style={{ ...facts, marginTop: 8 }}>
            <span>{episodeAddress(t.episodeNumber, t.episode)}</span>
            <span>{t.file.split("/").slice(1).join("/")}</span>
            {t.skill && <span>for agents: skill {t.skill}</span>}
          </span>
        </Link>
      </section>

      <RequestBox about={t.episodeNumber !== undefined ? `miadi-chronicle://${t.episodeNumber}` : undefined} person={identity.person.name} teachings={[{ ref: teachingRef(t), title: t.title }]} />
    </TeachingsShell>
  )
}
