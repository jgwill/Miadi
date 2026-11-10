import type { Metadata } from "next"
import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import type { Components } from "react-markdown"
import { ArrowUpRight, ChevronLeft, CircleCheck, FileText, TriangleAlert } from "lucide-react"
import { FONT_MONO, PALETTE, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { signInHref } from "@/lib/community/return-path"
import { pageTitle } from "@/lib/page-title"
import { explorationDir, intentFile, listFiles, partsOf, readAnswers, readListedFile, summaryOf } from "@/lib/staging-read.mjs"
import { atThePage } from "../lib/access"
import { stagingRoot } from "../lib/staging"
import { ExplorerShell, NotOpen } from "../shell"
import { AnswerBox, SayInTheCircle } from "./answer-box"
import { HearAnswer, ListenBar, ListenFromHere, ListenProvider, type ListenPart } from "./listen"

export const metadata: Metadata = { title: pageTitle("Exploration"), robots: { index: false, follow: false } }
export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

type Answer = { at: string; by?: { name?: string }; file: string; part: string; how?: string; text: string; circle?: { state?: string; reason?: string } }

/** A link in a file: another file of this exploration opens here, a web address opens elsewhere, anything else stays words. */
function linkOf(slug: string, known: Set<string>, from: string): Components["a"] {
  return function FileLink({ href, children }) {
    if (href && /^https?:\/\//i.test(href)) {
      return (
        <a href={href} target="_blank" rel="noreferrer">
          {children}
        </a>
      )
    }
    const relative = href && !href.includes(":") && !href.startsWith("/") ? new URL(href.split("#")[0], `file:///${from}`).pathname.slice(1) : null
    if (relative && known.has(relative)) return <Link href={`/explorer/${encodeURIComponent(slug)}?file=${encodeURIComponent(relative)}`}>{children}</Link>
    return <span>{children}</span>
  }
}

/** One exploration: its intent first, its other files a press away, and an answer under each part (`host.rispec.md`, scenarios 2 and 3). Ref: jgwill/Miadi#966. */
export default async function ExplorationReader({ params, searchParams }: PageProps) {
  const { slug } = await params
  const where = await atThePage()
  if (where === "not-here") notFound()
  const asked = (await searchParams).file
  if (where === "signed-out") redirect(signInHref(`/explorer/${encodeURIComponent(slug)}${typeof asked === "string" ? `?file=${encodeURIComponent(asked)}` : ""}`))
  if ("notOpen" in where) return <NotOpen name={where.notOpen} />

  const root = stagingRoot()
  const dir = explorationDir(root, slug)
  const summary = dir ? summaryOf(root, slug) : null
  if (!dir || !summary) notFound()
  const files = listFiles(dir)
  const current = typeof asked === "string" ? asked : intentFile(files)?.path
  const text = current ? readListedFile(dir, current) : null
  if (!current || text === null) notFound()

  const answers: Answer[] = readAnswers(dir)
  const known = new Set<string>(files.map((f: { path: string }) => f.path))
  const person = where.identity.person.id
  const parts: { id: string; title: string | null; text: string }[] = partsOf(text, current)
  const heading = /^#\s+(.+?)\s*$/m.exec(text)?.[1]
  const titleOf = (part: { title: string | null }) => part.title ?? heading ?? current
  const answerId = (a: Answer) => `heard-${answers.indexOf(a)}`
  // What a voice reads: each part in order, and each answer under its part, heard only when asked for.
  const listen: ListenPart[] = parts.flatMap((part) => [
    { id: part.id, title: titleOf(part), text: part.text },
    ...answers
      .filter((a) => a.file === current && a.part === part.id)
      .map((a) => ({ id: answerId(a), title: `${a.by?.name ?? "Someone"} on ${titleOf(part)}`, text: a.text, alone: true })),
  ])
  return (
    <ExplorerShell>
      <ListenProvider parts={listen}>
      <Link href="/explorer" className="miadi-press" style={{ alignItems: "center", color: PALETTE.textDim, display: "inline-flex", fontSize: 14, gap: 4, minHeight: 34, textDecoration: "none" }}>
        <ChevronLeft aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
        All explorations
      </Link>
      <div className="miadi-facts" style={{ alignItems: "center", color: "#959595", display: "flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, gap: 6, margin: "6px 0 12px" }}>
        <span style={{ overflowWrap: "anywhere" }}>{slug}</span>
        {summary.staged && <span>staged {summary.staged}</span>}
        {summary.issue && (
          <a href={`https://github.com/${summary.issue.replace("#", "/issues/")}`} target="_blank" rel="noreferrer" className="miadi-press" style={{ alignItems: "center", color: PALETTE.accent, display: "inline-flex", gap: 3, minHeight: 34 }}>
            {summary.issue}
            <ArrowUpRight aria-hidden size={13} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
          </a>
        )}
      </div>
      {files.length > 1 && (
        <nav aria-label="The files of this exploration" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
          {files.map((f: { path: string }) => {
            const held = answers.filter((a) => a.file === f.path).length
            return (
            <Link
              key={f.path}
              title={f.path}
              href={`/explorer/${encodeURIComponent(slug)}?file=${encodeURIComponent(f.path)}`}
              aria-current={f.path === current ? "page" : undefined}
              className="miadi-press"
              style={{ alignItems: "center", border: `1px solid ${f.path === current ? PALETTE.accent : PALETTE.border}`, borderRadius: 8, color: f.path === current ? PALETTE.text : PALETTE.textDim, display: "inline-flex", fontFamily: FONT_MONO, fontSize: 12, gap: 5, maxWidth: "100%", minHeight: 34, padding: "3px 9px", textDecoration: "none" }}
            >
              <FileText aria-hidden size={14} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
              <span style={{ direction: "rtl", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{`\u200e${f.path}`}</span>
              {held > 0 && <span aria-label={held === 1 ? "one answer" : `${held} answers`} style={{ color: PALETTE.accent, flex: "0 0 auto" }}>{held}</span>}
            </Link>
            )
          })}
        </nav>
      )}
      <ListenBar />
      {parts.map((part) => (
        <section key={part.id} id={part.id} style={{ borderBottom: `1px solid ${PALETTE.borderSubtle}`, marginBottom: 16, paddingBottom: 14 }}>
          {/\.md$/i.test(current) ? (
            <MarkdownDocument header={false} idPrefix={`${part.id}-`} style={PROSE_VARS} components={{ a: linkOf(slug, known, current) }}>
              {part.text}
            </MarkdownDocument>
          ) : (
            <pre style={{ color: PALETTE.textDim, fontFamily: FONT_MONO, fontSize: 13, overflowX: "auto", whiteSpace: "pre-wrap" }}>{part.text}</pre>
          )}
          {answers
            .filter((a) => a.file === current && a.part === part.id)
            .map((a) => (
              <figure key={a.at} id={answerId(a)} style={{ background: PALETTE.panel, border: `1px solid ${PALETTE.border}`, borderRadius: 10, margin: "10px 0 0", padding: "10px 12px" }}>
                <div style={{ alignItems: "flex-start", display: "flex", gap: 8 }}>
                  <blockquote style={{ flex: "1 1 auto", fontSize: 15, lineHeight: 1.6, margin: 0, minWidth: 0, overflowWrap: "anywhere", whiteSpace: "pre-wrap" }}>{a.text}</blockquote>
                  <HearAnswer id={answerId(a)} who={a.by?.name ?? "this person"} />
                </div>
                {a.circle?.state === "spoken" ? (
                  <figcaption style={{ alignItems: "flex-start", color: "#959595", display: "flex", fontSize: 13, gap: 6, marginTop: 6 }}>
                    <CircleCheck aria-hidden size={15} strokeWidth={1.9} style={{ color: PALETTE.textDim, flex: "0 0 auto", marginTop: 2 }} />
                    <span>{a.by?.name ?? "Someone"}, {a.at.slice(0, 16).replace("T", " ")} UTC, said in the circle</span>
                  </figcaption>
                ) : (
                  <figcaption style={{ color: PALETTE.text, display: "grid", fontSize: 14, gap: 8, marginTop: 8 }}>
                    <span style={{ alignItems: "flex-start", display: "flex", gap: 6 }}>
                      <TriangleAlert aria-hidden size={16} strokeWidth={1.9} style={{ color: "var(--mw-south-ink, #ff7b72)", flex: "0 0 auto", marginTop: 2 }} />
                      <span>The circle has not heard this. Your words are kept here, with your name and the time ({a.at.slice(0, 16).replace("T", " ")} UTC).</span>
                    </span>
                    <SayInTheCircle slug={slug} at={a.at} />
                  </figcaption>
                )}
              </figure>
            ))}
          <div style={{ alignItems: "flex-start", display: "flex", gap: 8, marginTop: 10 }}>
            <ListenFromHere id={part.id} title={titleOf(part)} />
            <div style={{ flex: "1 1 0", minWidth: 0 }}>
              <AnswerBox slug={slug} file={current} part={part.id} partTitle={part.title} person={person} />
            </div>
          </div>
        </section>
      ))}
      </ListenProvider>
    </ExplorerShell>
  )
}
