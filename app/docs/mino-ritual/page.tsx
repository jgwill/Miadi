import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, Pill, Section, SpecRef } from "../mighty-eagle/_components/ui"
import { DIAGRAM_RITUAL_CIRCLE } from "./_diagrams"
import { MOVEMENTS, RITUAL_ISSUE_REFS, RITUAL_STATUS, SEATS } from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Mino Ritual"),
  description:
    "How the STC steering seat opens, works, and closes a day: four movements walked sunwise, a primer that costs one paste, and the rebuild gate that keeps a finished-sounding report honest.",
}

/**
 * Local shell — sibling of the mighty-eagle tree rather than a child of it, so
 * the breadcrumb tells the truth while the markup stays identical.
 */
function RitualShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">mino-ritual</span>
        </nav>
        {children}
      </div>
    </main>
  )
}

function MinoRitualPage() {
  return (
    <RitualShell>
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Practice · 🌿 Mino-Bimaadizi-Daa
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          The Mino Session Ritual
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          <Link href="/docs/stcbot" className="text-emerald-400 hover:text-emerald-300">
            The steering spec
          </Link>{" "}
          describes the machinery: a mention becomes a rendered prompt and is typed into a live tmux
          pane. This describes the <em className="text-neutral-200">practice that operates it</em> — how
          a day opens, what gate each movement must pass, and why the seat verifies its claims against a
          running server rather than the source tree it just edited.
        </p>
        <SpecRef path="rispecs/mino-session-ritual/SPEC.md · scripts/mino-session-primer.md · scripts/start-mino-session.sh" />
      </header>

      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {RITUAL_STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <Section id="one-paste" eyebrow="Start here" title="A morning that costs one paste">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          The seat should be startable by someone holding a phone, on the land, with no wish to recall
          which branch yesterday used. Every name the ritual needs is resolved from the refs themselves,
          so a skipped day or a weekend never points the ceremony at a branch that was never cut.
        </p>
        <pre className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 overflow-x-auto font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">
{`scripts/start-mino-session.sh            # the primer, names already resolved
scripts/start-mino-session.sh --status   # is the seat reachable right now?
scripts/start-mino-session.sh --both     # state, then primer`}
        </pre>
        <p className="text-sm text-neutral-400 leading-relaxed mt-4">
          <Code size="sm">--status</Code> answers the question that matters before any work: is the{" "}
          <Code size="sm">stcbot</Code> session alive, which pane holds the agent, and does the portal
          agree. A steer sent at a session with no agent pane lands in whatever has focus.
        </p>
      </Section>

      <Section id="circle" eyebrow="The shape" title="Four movements, walked sunwise">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_RITUAL_CIRCLE} title="The Mino Session Ritual" />
        </DiagramCard>

        <div className="mt-6 space-y-4">
          {MOVEMENTS.map((m) => (
            <div
              key={m.direction}
              className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4 md:p-5"
              style={{ borderLeftWidth: "4px", borderLeftColor: m.color }}
            >
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 mb-2">
                <span className="font-mono text-sm font-bold" style={{ color: m.color }}>
                  {m.glyph} {m.direction}
                </span>
                <span className="text-sm font-semibold text-neutral-200">{m.title}</span>
              </div>
              <p className="text-sm text-neutral-400 leading-relaxed mb-3">{m.body}</p>
              <div className="font-mono text-xs text-neutral-500 border-t border-neutral-800 pt-2">
                <span className="text-neutral-400">gate — </span>
                {m.gate}
              </div>
            </div>
          ))}
        </div>

        <p className="text-sm text-neutral-400 leading-relaxed mt-5">
          The same day exists at machine resolution:{" "}
          <Link href="/docs/mino-ritual/wheel" className="text-emerald-400 hover:text-emerald-300">
            the steering day as a state machine
          </Link>{" "}
          — fourteen states and twenty-four events, pulled from the live definition rather than drawn.
        </p>
      </Section>

      <Section id="rebuild-gate" eyebrow="The step that was missing" title="The rebuild gate">
        <div className="bg-neutral-900/50 border-l-4 border-amber-500 rounded-lg p-4 md:p-5 mb-5">
          <div className="font-mono text-sm font-bold text-amber-400 mb-2">
            A config key you can see is not evidence the behaviour changed
          </div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            On day 03 this seat wrote a route and a config key, pushed both, and reported readiness —
            while the portal went on serving the previous night&apos;s build. The route 404&apos;d.{" "}
            <Code size="sm">config/stc-steering.json</Code> is re-read on every dispatch, so the new key
            appeared in <Code size="sm">GET /api/stc/steer</Code> immediately, while the code that
            consumes it did not exist in the running build. That is the most misleading failure
            available: the surface agreed with the claim.
          </div>
        </div>
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-4">
          So any change under <Code size="sm">app/</Code>, <Code size="sm">lib/</Code> or{" "}
          <Code size="sm">config/</Code> that a human will read through the portal is not done until the
          running server says so:
        </p>
        <pre className="bg-neutral-900 border border-neutral-800 rounded-lg p-4 overflow-x-auto font-mono text-xs md:text-sm text-neutral-300 leading-relaxed">
{`pnpm build && systemctl --user restart miadi-server
curl -s -o /dev/null -w '%{http_code}\\n' http://127.0.0.1:3335/<new-route>`}
        </pre>
        <p className="text-sm text-neutral-400 leading-relaxed mt-4">
          The evidence is an HTTP status code from a live process, not a green typecheck. The tension
          does not resolve by adding diligence — it resolves by moving the check somewhere it cannot be
          skipped without noticing.
        </p>
      </Section>

      <Section id="seats" eyebrow="Who receives" title="The five seats share one body">
        <p className="text-sm md:text-base text-neutral-300 leading-relaxed mb-5">
          Mino-Bimaadizi-Daa is not a sixth bot. The direction is not decoration — it selects which
          question gets asked of what arrived, and which file the answer is appended to.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {SEATS.map((s) => (
            <div
              key={s.handle}
              className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4"
              style={{ borderTopWidth: "3px", borderTopColor: s.color }}
            >
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="font-mono text-sm font-bold" style={{ color: s.color }}>
                  {s.handle}
                </span>
                <span className="font-mono text-[10px] tracking-widest text-neutral-600">
                  {s.direction}
                </span>
              </div>
              <div className="text-sm font-semibold text-neutral-200">{s.label}</div>
              <div className="font-mono text-xs text-neutral-600 mb-2">{s.vai}</div>
              <p className="text-sm text-neutral-400 leading-relaxed">{s.role}</p>
              <div className="font-mono text-[11px] text-neutral-600 border-t border-neutral-800 mt-3 pt-2">
                {s.file}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="refuses" eyebrow="Boundaries" title="What the ritual refuses">
        <ul className="space-y-3 text-sm md:text-base text-neutral-300 leading-relaxed">
          <li className="border-l-2 border-neutral-800 pl-4">
            <strong className="text-neutral-100">It does not answer questions addressed to the human.</strong>{" "}
            A pending approval, a staged command, an <Code size="sm">@stcissue</Code> draft — these are
            relayed, never self-approved. <Code size="sm">@stcissue</Code> drafts GitHub moves and a human
            sends them; that instruction and the 30-second guard under{" "}
            <Code size="sm">/tmp/mino-bimaadizi-guard/</Code> are what stand between this seat and a
            webhook loop.
          </li>
          <li className="border-l-2 border-neutral-800 pl-4">
            <strong className="text-neutral-100">It does not reconcile divergent history unilaterally.</strong>{" "}
            When two branches hold the same commit subjects under different hashes, which one survives is
            the human&apos;s call. Freeze, report, hold.
          </li>
          <li className="border-l-2 border-neutral-800 pl-4">
            <strong className="text-neutral-100">It does not claim readiness from the source tree.</strong>{" "}
            Committed is not served.
          </li>
        </ul>
      </Section>

      <Section id="refs" eyebrow="Lineage" title="Where this comes from">
        <div className="flex flex-wrap gap-2 mb-4">
          {RITUAL_ISSUE_REFS.map((r) => (
            <IssuePill key={r.issue} issue={r.issue} label={r.label} />
          ))}
        </div>
        <p className="text-sm text-neutral-400 leading-relaxed">
          Born from the Mikwendamaagewininiwi Protocol (Keeper of the Web), ceremony{" "}
          <Code size="sm">5c0bc8cb-008e-4b77-b194-a23f8869f247</Code>, chronicle Episode 297.{" "}
          <em className="text-neutral-300">mino-bimaadizi</em> — s/he lives well, leads a good life;{" "}
          <em className="text-neutral-300">daa</em> — s/he dwells. Living well where one dwells.
        </p>
        <SpecRef path="rispecs/mino-session-ritual/SPEC.md" />
      </Section>
    </RitualShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function MinoRitualPageDoor() {
  const door = await accessDoor("signed-in", "The mino ritual is the steering seat's practice, written for the people who work on this platform.")
  if (door) return door
  return <MinoRitualPage />
}
