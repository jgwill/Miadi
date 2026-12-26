/**
 * /terms: the draft of the terms of use, shown to the person its record names
 * (jgwill/Miadi#1026).
 *
 * The draft is docs/terms/terms.json. Each clause there is Guillaume's words, with the excerpt
 * of a recorded passage, or marked "proposed, not Guillaume's words". This page renders it
 * on the server, in English or French (`?lang=fr`), under the mark "Draft, not in force".
 *
 * Who opens it: the people `shown_to` names in that file, and nobody else (lib/access.ts).
 * A visitor is sent to sign in and comes back here. A signed-in person the record does not
 * name gets the site's not-found page, and no part of the draft reaches their browser. No
 * menu links here.
 *
 * Creative work in a ceremony follows another text, which its people accept there. The page shows it whole and says so
 * before the first clause (jgwill/Miadi#1440).
 *
 * Its controls: the language, a row under each excerpt that goes to the whole passage at the
 * end of the page (the browser's back returns to the clause), and the rows that open an
 * issue on GitHub. The page writes nothing.
 */

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowDownToLine, ArrowUpRight, CircleCheck, CircleDashed, CircleHelp, Github, Handshake, Info, Languages, PencilLine, Quote } from "lucide-react"
import source from "@/docs/terms/terms.json"
import { FONT_MONO, FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"
import { signInHref } from "@/lib/community/return-path"
import { currentIdentity } from "@/lib/session"
import { AGREEMENT_TEXT } from "@/lib/shared-creation"
import { seesTerms } from "./lib/access"
import {
  clausesOn,
  countSentence,
  excerptsByPassage,
  languageOf,
  otherLanguage,
  sourceKind,
  sourceLabel,
  termsHref,
  withAddresses,
  type Clause,
  type Lang,
  type Passage,
  type Terms,
} from "./lib/terms"

export const dynamic = "force-dynamic"

const terms = source as unknown as Terms

const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const

const CSS = `
.terms { min-height: 100dvh; background: ${PALETTE.bg}; color: ${PALETTE.text}; font-family: ${FONT_SANS}; padding: 20px 16px 56px; }
.terms__column { max-width: 720px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
.terms__head { display: flex; align-items: center; gap: 10px; min-height: 40px; }
.terms__title { flex: 1 1 auto; min-width: 0; margin: 0; font-size: 20px; font-weight: 700; line-height: 1.25; color: ${PALETTE.text}; }
.terms__lang { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 7px; height: 36px; padding: 0 12px; border: 1px solid ${PALETTE.accent}; border-radius: 9px; color: ${PALETTE.accent}; font-size: 13px; font-weight: 700; text-decoration: none; }
.terms__card { background: ${PALETTE.card}; border: 1px solid ${PALETTE.border}; border-radius: 10px; padding: 16px; display: flex; flex-direction: column; gap: 12px; }
.terms__mark { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 16px; font-weight: 800; color: ${PALETTE.text}; }
.terms__mark > svg { color: ${PALETTE.faint}; }
.terms__facts { margin: 0; font-family: ${FONT_MONO}; font-size: 11.5px; line-height: 1.5; color: ${PALETTE.faint}; overflow-wrap: anywhere; }
/* A fact stays whole: a line breaks between facts, never inside one. */
.terms__facts > span { display: inline-block; }
.terms__prose { margin: 0; font-size: 14.5px; line-height: 1.6; color: ${PALETTE.textDim}; }
.terms__count { margin: 0; font-size: 14.5px; line-height: 1.6; font-weight: 700; color: ${PALETTE.text}; }
.terms__section { display: flex; align-items: baseline; gap: 9px; margin: 0; font-size: 16.5px; font-weight: 700; line-height: 1.3; color: ${PALETTE.text}; }
.terms__num { flex: 0 0 auto; font-family: ${FONT_MONO}; font-size: 12px; font-weight: 400; color: ${PALETTE.faint}; }
.terms__clause { display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px solid ${PALETTE.borderSubtle}; scroll-margin-top: 72px; }
.terms__basis { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 0; font-size: 12.5px; font-weight: 700; line-height: 1.4; }
.terms__basis[data-basis="his_words"] { color: ${PALETTE.textDim}; }
.terms__basis[data-basis="proposed"] { color: ${PALETTE.faint}; }
.terms__text { margin: 0; font-size: 15.5px; line-height: 1.6; color: ${PALETTE.text}; }
.terms__quote { margin: 0; padding: 8px 12px; border-left: 2px solid ${PALETTE.border}; background: ${PALETTE.cardAlt}; border-radius: 0 8px 8px 0; font-size: 14px; line-height: 1.55; font-style: italic; color: ${PALETTE.textDim}; overflow-wrap: anywhere; }
.terms__excerpts { display: flex; flex-direction: column; gap: 6px; }
.terms__note { display: grid; grid-template-columns: 18px minmax(0, 1fr); column-gap: 8px; align-items: start; margin: 0; font-size: 13px; line-height: 1.5; color: ${PALETTE.textDim}; overflow-wrap: anywhere; }
.terms__note > svg { margin-top: 2px; color: ${PALETTE.faint}; }
/* Built is settled, so its glyph is dim. Not built and not decided stay faint. */
.terms__note[data-state="built"] > svg { color: ${PALETTE.textDim}; }
.terms__note b { font-weight: 800; color: ${PALETTE.text}; }
/* An address or an id named in a sentence, in the type of addresses. It opens nothing, so it is not gold. */
.terms__address { font-family: ${FONT_MONO}; font-size: 0.92em; }
/* Another text inside this one: its title is under the card's, and a line sets it apart. */
.terms__agreement { display: flex; flex-direction: column; gap: 4px; padding-top: 12px; border-top: 1px solid ${PALETTE.borderSubtle}; }
.terms__agreement-title { display: flex; align-items: center; gap: 8px; margin: 0; font-size: 14.5px; font-weight: 700; line-height: 1.35; color: ${PALETTE.text}; }
.terms__agreement-title > svg { color: ${PALETTE.faint}; }
.terms__points { display: flex; flex-direction: column; gap: 9px; margin: 0; padding-left: 1.5em; list-style: decimal; font-size: 14.5px; line-height: 1.6; color: ${PALETTE.text}; }
.terms__points > li::marker { color: ${PALETTE.faint}; }
.terms__list { display: flex; flex-direction: column; gap: 9px; margin: 0; padding: 0; list-style: none; }
.terms__passage { display: flex; flex-direction: column; gap: 8px; padding-top: 12px; border-top: 1px solid ${PALETTE.borderSubtle}; scroll-margin-top: 72px; }
.terms__passage-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 9px; margin: 0; font-family: ${FONT_MONO}; font-size: 13px; font-weight: 700; color: ${PALETTE.text}; }
.terms__passage-date { font-size: 11.5px; font-weight: 400; color: ${PALETTE.faint}; }
.terms__where { margin: 0; font-size: 13px; line-height: 1.5; color: ${PALETTE.textDim}; overflow-wrap: anywhere; }
/* The one row shape. Its colour is gold, so the keyboard's outline is gold like the language control's. */
.terms__row { display: flex; align-items: center; gap: 8px; width: 100%; min-width: 0; min-height: 40px; box-sizing: border-box; padding: 3px 3px 3px 10px; border: 1px solid ${PALETTE.borderMid}; border-radius: 10px; color: ${PALETTE.accent}; text-decoration: none; }
.terms__kind { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 6px; font-family: ${FONT_MONO}; font-size: 11.5px; color: ${PALETTE.faint}; }
.terms__gold { flex: 0 1 auto; min-width: 0; font-family: ${FONT_MONO}; font-size: 13px; color: ${PALETTE.accent}; overflow-wrap: anywhere; }
.terms__when { flex: 1 1 auto; min-width: 0; font-family: ${FONT_MONO}; font-size: 11.5px; color: ${PALETTE.faint}; }
.terms__go { display: inline-flex; flex: 0 0 auto; align-items: center; justify-content: center; width: 34px; height: 34px; margin-left: auto; color: ${PALETTE.accent}; }
`

/** A sentence, with each address or id it names drawn in the type of addresses. */
function Prose({ text }: { text: string }) {
  return (
    <>
      {withAddresses(text).map((part, index) =>
        part.address ? (
          <span key={index} className="terms__address">
            {part.text}
          </span>
        ) : (
          part.text
        ),
      )}
    </>
  )
}

/** A row that opens an issue or a comment on GitHub. */
function OutboundRow({ href, hint, lang }: { href: string; hint: string; lang: Lang }) {
  const label = sourceLabel(href)
  const kind = terms.labels[`kind_${sourceKind(href)}`][lang]
  const name = `${hint}: ${kind} ${label}`
  return (
    <a className="terms__row miadi-row miadi-press" href={href} target="_blank" rel="noreferrer" title={name} aria-label={name}>
      <span className="terms__kind">
        <Github {...ICON} />
        <span>{kind}</span>
      </span>
      <span className="terms__gold">{label}</span>
      <span className="terms__go">
        <ArrowUpRight {...ICON} />
      </span>
    </a>
  )
}

function Basis({ clause, lang }: { clause: Clause; lang: Lang }) {
  const his = clause.basis === "his_words"
  const BasisIcon = his ? Quote : PencilLine
  return (
    <p className="terms__basis" data-basis={clause.basis}>
      <span className="terms__num">{clause.id}</span>
      <BasisIcon {...ICON} />
      <span>{terms.labels[his ? "his_words" : "proposed"][lang]}</span>
    </p>
  )
}

function ClauseBlock({ clause, lang, passages }: { clause: Clause; lang: Lang; passages: ReadonlyMap<string, Passage> }) {
  return (
    <article className="terms__clause" id={`clause-${clause.id}`} data-basis={clause.basis}>
      <Basis clause={clause} lang={lang} />
      <p className="terms__text">{clause.text[lang]}</p>
      {excerptsByPassage(clause).map((group) => {
        const passage = passages.get(group.passage)
        const name = terms.labels.to_passage[lang].replace("{id}", group.passage)
        return (
          <div key={group.passage} className="terms__excerpts">
            {group.excerpts.map((excerpt) => (
              // His words stay in the language he said them in.
              <blockquote key={excerpt} className="terms__quote" lang="en">
                {excerpt}
              </blockquote>
            ))}
            {/* One row per passage: it goes to the whole passage, and the browser's back returns here. */}
            <a className="terms__row miadi-row miadi-press" href={`#passage-${group.passage}`} title={name} aria-label={name}>
              <span className="terms__kind">
                <Quote {...ICON} />
                <span>{terms.labels.passage[lang]}</span>
              </span>
              <span className="terms__gold">{group.passage}</span>
              {passage ? <span className="terms__when">{passage.date}</span> : null}
              <span className="terms__go">
                <ArrowDownToLine {...ICON} />
              </span>
            </a>
          </div>
        )
      })}
      {clause.today ? (
        <p className="terms__note" data-state={clause.today.state}>
          {/* The state set: completed is CircleCheck, not there yet is CircleDashed. */}
          {clause.today.state === "built" ? <CircleCheck {...ICON} /> : <CircleDashed {...ICON} />}
          <span>
            <b>
              {terms.labels.today[lang]}, {terms.labels[clause.today.state][lang]}
            </b>{" "}
            <Prose text={clause.today[lang]} />
          </span>
        </p>
      ) : null}
      {clause.open ? (
        <p className="terms__note">
          <CircleHelp {...ICON} />
          <span>
            <b>{terms.labels.open[lang]}</b> <Prose text={clause.open[lang]} />
          </span>
        </p>
      ) : null}
    </article>
  )
}

function PassageBlock({ passage, lang }: { passage: Passage; lang: Lang }) {
  const clauses = clausesOn(terms, passage.id)
  return (
    <article className="terms__passage" id={`passage-${passage.id}`}>
      <h3 className="terms__passage-head">
        <span>{passage.id}</span>
        <span className="terms__passage-date">{passage.date}</span>
      </h3>
      {/* One fact to a line, so no line begins with a separator. */}
      <p className="terms__facts">{passage.how[lang]}</p>
      <blockquote className="terms__quote" lang="en">
        {passage.quote}
      </blockquote>
      <p className="terms__where">
        <Prose text={passage.where[lang]} />
      </p>
      {clauses.length ? (
        <p className="terms__facts miadi-facts">
          <span>{terms.labels.clauses_on[lang]}</span>
          {clauses.map((id) => (
            <span key={id}>{id}</span>
          ))}
        </p>
      ) : null}
      {passage.note ? (
        <p className="terms__note">
          <Info {...ICON} />
          <span>
            <Prose text={passage.note[lang]} />
          </span>
        </p>
      ) : null}
      {passage.href ? <OutboundRow href={passage.href} hint={terms.labels.source[lang]} lang={lang} /> : null}
    </article>
  )
}

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  const lang = languageOf((await searchParams).lang)
  const identity = await currentIdentity()
  if (!identity) redirect(signInHref(termsHref(lang)))
  if (!seesTerms(terms.shown_to, identity)) notFound()

  const other = otherLanguage(lang)
  const passages = new Map(terms.passages.map((passage) => [passage.id, passage]))
  const L = terms.labels

  return (
    <div className="terms" lang={lang}>
      <style>{CSS}</style>
      <div className="terms__column">
        <div className="terms__head">
          <h1 className="terms__title">{terms.title[lang]}</h1>
          <Link className="terms__lang miadi-press" href={termsHref(other)} hrefLang={other} lang={other} title={L.other_language_hint[lang]} aria-label={L.other_language_hint[lang]}>
            <Languages {...ICON} />
            <span>{L.other_language[lang]}</span>
          </Link>
        </div>

        <section className="terms__card" aria-label={terms.mark[lang]}>
          <p className="terms__mark">
            <CircleDashed {...ICON} size={17} />
            <span>{terms.mark[lang]}</span>
          </p>
          {/* Two short lines: at 360 px one line of three facts wraps and begins with its separator. */}
          <div>
            <p className="terms__facts miadi-facts">
              <span>
                {L.version[lang]} {terms.version}
              </span>
              <span>{terms.date}</span>
            </p>
            <p className="terms__facts">{L.shown[lang]}</p>
          </div>
          {terms.preamble[lang].map((paragraph) => (
            <p key={paragraph} className="terms__prose">
              {paragraph}
            </p>
          ))}
          <p className="terms__count">{countSentence(terms, lang)}</p>
          {/* Where the draft is discussed, and where a correction to it goes. */}
          {terms.issue_href ? <OutboundRow href={terms.issue_href} hint={L.issue_row[lang]} lang={lang} /> : null}
        </section>

        <section className="terms__card" aria-labelledby="section-creative-work">
          <h2 className="terms__section" id="section-creative-work">
            {terms.creative_work.title[lang]}
          </h2>
          <p className="terms__prose">{terms.creative_work.text[lang]}</p>
          <div className="terms__agreement">
            <h3 className="terms__agreement-title">
              <Handshake {...ICON} />
              <span>{AGREEMENT_TEXT.title[lang]}</span>
            </h3>
            <p className="terms__facts miadi-facts">
              <span>
                {L.version[lang]} {AGREEMENT_TEXT.version}
              </span>
              <span>{AGREEMENT_TEXT.date}</span>
            </p>
          </div>
          <ol className="terms__points">
            {AGREEMENT_TEXT.points[lang].map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ol>
          <p className="terms__prose">{terms.creative_work.lawyer[lang]}</p>
        </section>

        {terms.sections.map((section) => (
          <section key={section.id} className="terms__card" aria-labelledby={`section-${section.id}`}>
            <h2 className="terms__section" id={`section-${section.id}`}>
              <span className="terms__num">{section.id}</span>
              <span>{section.title[lang]}</span>
            </h2>
            {section.clauses.map((clause) => (
              <ClauseBlock key={clause.id} clause={clause} lang={lang} passages={passages} />
            ))}
          </section>
        ))}

        <section className="terms__card" aria-labelledby="section-left-out">
          <h2 className="terms__section" id="section-left-out">
            {terms.left_out.title[lang]}
          </h2>
          <ul className="terms__list">
            {terms.left_out.items.map((item) => (
              <li key={item.en} className="terms__note">
                <CircleHelp {...ICON} />
                <span>{item[lang]}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="terms__card" aria-labelledby="section-passages">
          <h2 className="terms__section" id="section-passages">
            {L.passages[lang]}
          </h2>
          <p className="terms__prose">{L.passages_note[lang]}</p>
          {terms.passages.map((passage) => (
            <PassageBlock key={passage.id} passage={passage} lang={lang} />
          ))}
        </section>
      </div>
    </div>
  )
}
