import type { Metadata } from "next"
import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, Pill, Section, SpecRef } from "../mighty-eagle/_components/ui"
import { DIAGRAM_MENTION_TRAVEL, DIAGRAM_ROUTES, DIAGRAM_TRIAGE_LIFECYCLE } from "./_diagrams"
import {
  ISSUE_REFS,
  OPEN_GATES,
  ROUTES,
  SESSION_HISTORY,
  STATUS,
  SURFACES,
  VERIFIED_ON,
} from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("STC Bot Docs"),
  description:
    "How a GitHub mention becomes keystrokes in a seat's pane, what the seat owes back, and which of those obligations are reachable today.",
}

function StcBotDocsPage() {
  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-5 py-12 md:py-16">
        <nav className="font-mono text-xs text-neutral-600 mb-8">
          <Link href="/docs" className="hover:text-neutral-400">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-400">stcbot</span>
        </nav>

        <header className="mb-12">
          <p className="font-mono text-xs uppercase tracking-[0.14em] text-emerald-400 mb-3">
            The machinery
          </p>
          <h1 className="text-3xl md:text-4xl font-semibold text-balance leading-tight mb-4">
            A mention arrives, and a seat is asked to think
          </h1>
          <p className="text-neutral-400 leading-relaxed max-w-2xl">
            The <Link href="/docs/mino-ritual" className="text-emerald-400 hover:underline">Mino Session Ritual</Link>{" "}
            describes how the morning opens. This page describes what happens after — the road a GitHub
            event travels to become keystrokes in a live pane, what the seat owes once it has read them,
            and which of those obligations can currently be seen.
          </p>
          <p className="font-mono text-xs text-neutral-600 mt-4">
            Every claim below was read from the tree or from live output on {VERIFIED_ON}. What could not
            be verified is named as an open gate rather than described as if it worked.
          </p>
        </header>

        <div className="flex flex-wrap gap-2 mb-12">
          {STATUS.map((s) => (
            <Pill key={s.label} label={s.label} value={s.value} />
          ))}
        </div>

        <Section id="travel" eyebrow="The road" title="From a GitHub event to a seat's keystrokes">
          <p className="text-neutral-400 leading-relaxed mb-4">
            Two independent paths reach the same seat. A mention of <Code size="sm">@stcissue</Code> in an
            issue title or body runs the hook named for the bot. Separately, an issue opened on any
            repository that has a workspace mapping runs the plain issues hook, which rewrites the event
            type and hands off to the shared handler — <strong className="text-neutral-200">a mapping alone
            is enough; no mention is required</strong>.
          </p>
          <DiagramCard>
            <MermaidRenderer chart={DIAGRAM_MENTION_TRAVEL} title="How a mention travels" />
          </DiagramCard>
          <p className="text-neutral-400 leading-relaxed mt-4">
            The final step is literal. The steering text is flattened to a single line, because the
            composer submits on Enter, then written with <Code size="sm">tmux send-keys -l</Code>,
            followed by a 400ms pause and Enter. The pane is resolved by asking tmux which pane is
            running <Code size="sm">claude</Code> — falling back to the session records a warning rather
            than guessing.
          </p>
          <SpecRef path=".github-hooks/stc · lib/stc/steering.ts · lib/stc-bot-detector.ts" />
        </Section>

        <Section id="routes" eyebrow="The surface" title="The verb, the noun, and the record">
          <p className="text-neutral-400 leading-relaxed mb-4">
            Two route names look like duplicates and are not.{" "}
            <Code size="sm">/api/stc/steer</Code> is the verb — it delivers.{" "}
            <Code size="sm">/api/stc/steering</Code> is the noun — it edits and rehearses the prompt set,
            and refuses to send, pointing the caller at the other one.
          </p>
          <DiagramCard>
            <MermaidRenderer chart={DIAGRAM_ROUTES} title="The nine live routes" />
          </DiagramCard>
          <div className="mt-6 overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-neutral-800">
                  <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                    Route
                  </th>
                  <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                    Does
                  </th>
                  <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                    Writes
                  </th>
                </tr>
              </thead>
              <tbody>
                {ROUTES.map((r) => (
                  <tr key={r.path} className="border-b border-neutral-900 align-top">
                    <td className="py-3 pr-4 font-mono text-xs text-emerald-400 whitespace-nowrap">
                      {r.path}
                      <div className="text-neutral-600 mt-1">{r.methods}</div>
                    </td>
                    <td className="py-3 pr-4 text-neutral-400 leading-relaxed">{r.does}</td>
                    <td className="py-3 font-mono text-xs text-neutral-500">{r.writes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="owes" eyebrow="The return" title="What a seat owes, and what can be seen">
          <p className="text-neutral-400 leading-relaxed mb-4">
            A triage is not finished when the seat has an opinion. It is finished when the verdict is
            written to a key, the draft text a human will send is on disk, and any work handed onward has
            a brief. The first of those three is readable over HTTP. The other two are not reachable from
            a browser at all.
          </p>
          <DiagramCard>
            <MermaidRenderer chart={DIAGRAM_TRIAGE_LIFECYCLE} title="What a seat owes" />
          </DiagramCard>
          <SpecRef path="scripts/stc-triage-key.sh · app/api/stc/triage/route.ts · .stc/README.md" />
        </Section>

        <Section id="surfaces" eyebrow="Where to look" title="Pages that exist today">
          <div className="flex flex-col gap-4">
            {SURFACES.map((s) => (
              <div key={s.path} className="border border-neutral-800 rounded-lg p-4 bg-neutral-900/40">
                <div className="font-mono text-xs text-emerald-400 mb-2">{s.path}</div>
                <p className="text-sm text-neutral-400 leading-relaxed">{s.shows}</p>
              </div>
            ))}
          </div>
        </Section>

        <Section id="gates" eyebrow="Named, not hidden" title="Open gates">
          <p className="text-neutral-400 leading-relaxed mb-5">
            Each of these was reproduced or read from the tree. They are listed because a documentation
            surface that shows only what works is a surface that has started lying.
          </p>
          <div className="flex flex-col gap-4">
            {OPEN_GATES.map((g) => (
              <div
                key={g.title}
                className="border-l-2 border-amber-500/60 bg-neutral-900/40 rounded-r-lg p-4"
              >
                <h3 className="text-neutral-100 font-medium mb-2">{g.title}</h3>
                <p className="text-sm text-neutral-400 leading-relaxed">{g.detail}</p>
                <div className="font-mono text-xs text-neutral-600 mt-3 break-all">{g.evidence}</div>
              </div>
            ))}
          </div>
        </Section>

        <Section id="refs" eyebrow="Lineage" title="Where this comes from">
          <div className="flex flex-wrap gap-2 mb-5">
            {ISSUE_REFS.map((r) => (
              <IssuePill key={r.issue} issue={r.issue} label={r.label} />
            ))}
          </div>
          <p className="font-mono text-xs text-neutral-600">
            Every reference carries its owner and repository, because a bare number resolves against
            whichever repository the reader is standing in.
          </p>
        </Section>

        <Section id="history" eyebrow="The trail" title="Sessions that changed this page">
          <p className="text-neutral-400 leading-relaxed mb-5">
            Each session that advanced this surface published a ledger of what it found. They are linked
            here so a reader can walk a claim back to the day it was established.
          </p>
          <div className="flex flex-col gap-4">
            {SESSION_HISTORY.map((s) => (
              <div key={s.date} className="border border-neutral-800 rounded-lg p-4 bg-neutral-900/40">
                <div className="font-mono text-xs text-emerald-400 mb-2">{s.date}</div>
                <p className="text-sm text-neutral-400 leading-relaxed mb-3">{s.what}</p>
                {s.artifact ? (
                  <a
                    href={s.artifact}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono text-xs text-neutral-500 hover:text-emerald-400 break-all"
                  >
                    {s.artifact}
                  </a>
                ) : null}
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function StcBotDocsPageDoor() {
  const door = await accessDoor("admin", "The STC bot page describes how text reaches a live agent; it is for the people who run this host.")
  if (door) return door
  return <StcBotDocsPage />
}
