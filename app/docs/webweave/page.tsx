import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, Pill, Section, SpecRef } from "../mighty-eagle/_components/ui"
import { DIAGRAM_WEBWEAVE_PLACEMENT } from "./_diagrams"
import { EXPORTS, FAMILY, WEBWEAVE_ISSUE_REFS, WEBWEAVE_STATUS } from "./_data"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Webweave"),
  description:
    "@miadi/webweave: a TypeScript facade over Miadi Webweave that wraps one proven verb — session resolution — and says nothing about what does not work yet.",
}

/**
 * Local shell. The MightyEagle PageShell hardcodes a mighty-eagle crumb;
 * this route is a sibling of that tree, not a child of it, so the breadcrumb
 * tells the truth while the markup stays identical.
 */
function WebweaveShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">webweave</span>
        </nav>
        {children}
      </div>
    </main>
  )
}

export default function WebweavePage() {
  return (
    <WebweaveShell>
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Package · @miadi/webweave 0.1.0
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          Webweave
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          Miadi Webweave is the terminal↔Simplenote bridge. Simplenote publishes no API, so the Python
          package drives a real Chrome over CDP and treats a note as if there were one — an address that
          follows you to every device, the cheapest shared surface between a human at a terminal, a human on
          a phone, and an agent. <Code size="sm">@miadi/webweave</Code> is the typed boundary in front of it,
          and it wraps exactly one verb.
        </p>
        <SpecRef path="packages/webweave/README.md · packages/webweave/src/session.ts" />
      </header>

      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {WEBWEAVE_STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <Section id="where-it-lives" eyebrow="Before you look for it" title="It lives on a branch">
        <div className="bg-neutral-900/50 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="font-mono text-sm font-bold text-amber-400 mb-2">Not on the default branch yet</div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            <Code size="sm">packages/webweave</Code> lands in commit{" "}
            <Code size="sm">438531ba</Code> on{" "}
            <Code size="sm">feat/webweave-ts-facade-252</Code> — one commit ahead of{" "}
            <Code size="sm">origin/main</Code>, nothing behind it. Check that branch out before you expect the
            directory to exist on disk. The Python implementation carries no such caveat: it is published.
          </div>
        </div>
      </Section>

      <Section id="one-verb" eyebrow="What it wraps" title="One verb: resolving the session">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Webweave sessions are directory-based. The CLI finds the active one by looking for{" "}
          <Code size="sm">.miadi/webweave/session.json</Code> in the current directory, then walking up
          through the parents, then <Code size="sm">$HOME</Code>. Every surface needs that answer — is there a
          session here, and what is it? — before it can do anything else. This facade mirrors that rule in
          TypeScript, and defers to the CLI itself when asked for the verdict.
        </p>
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Export
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Purpose
                </th>
              </tr>
            </thead>
            <tbody>
              {EXPORTS.map((e) => (
                <tr key={e.name} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {e.name}
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed">{e.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-neutral-500 leading-relaxed">
          Eight unit tests prove it end to end with no browser: nearest-session wins over a parent&apos;s,
          a missing session returns <Code size="sm">null</Code> exactly where the CLI exits 1, unknown keys
          survive the round trip, and a malformed <Code size="sm">session.json</Code> throws rather than
          quietly reporting &ldquo;no session&rdquo;. Field names stay snake_case because they are read
          verbatim from a file the Python package owns.
        </p>
        <SpecRef path="packages/webweave/test/session.test.mjs" />
      </Section>

      <Section id="placement" eyebrow="Where it sits" title="The toolset, and its one dotted edge">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Solid emerald is proven today. Dotted amber is deliberate absence — drawn, because a docs surface
          that shows only what works is not a transcription of reality.
        </p>
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_WEBWEAVE_PLACEMENT} title="Webweave Placement" />
        </DiagramCard>
      </Section>

      <Section id="absent" eyebrow="Deliberate absence" title="No read, no write — and why">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Our records store a note address as a bare 32-hex id, or as{" "}
          <Code size="sm">simplenote://note/&lt;id&gt;</Code>. The Python side accepts neither: every call site
          either hardcodes <Code size="sm">https://app.simplenote.com/</Code> or expects the{" "}
          <Code size="sm">/p/&lt;token&gt;</Code> <em className="text-neutral-200">publish</em> form. A bare id
          reaches Chrome and fails with <Code size="sm">Cannot navigate to invalid URL</Code>; the obvious
          repair, <Code size="sm">https://app.simplenote.com/note/&lt;id&gt;</Code>, returns{" "}
          <strong className="text-neutral-100">404</strong> against the live authenticated browser. The
          identifier we store is not an identifier the tool consumes, and the translation between them is a
          lookup nobody has written.
        </p>
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="text-sm text-neutral-200 leading-relaxed">
            That resolution belongs in <Code size="sm">miadi_webweave</Code>, not here. The CLI and the 35 MCP
            tools consume the same lookup; repairing it inside a facade would fix one caller and leave every
            other one broken. A facade with one working verb is a package — a facade with five unproven ones
            is a promise.
          </div>
        </div>
        <div className="mt-4">
          <IssuePill issue="jgwill/Miadi#562" label="the note-id defect" />
        </div>
      </Section>

      <Section id="family" eyebrow="The family" title="Weave packages name what they will not do">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Webweave is not an island. Its neighbours share one habit: each declares a boundary as clearly as it
          declares a capability, so a caller knows where the package stops before it starts depending on it.
          Versions read from manifests on 2026-07-26.
        </p>
        <div className="space-y-3">
          {FAMILY.map((f) => (
            <div key={f.pkg} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 md:p-5">
              <div className="flex items-baseline gap-3 mb-2 flex-wrap">
                <span className="font-mono text-sm font-bold text-emerald-400">{f.pkg}</span>
                <span className="font-mono text-xs text-neutral-500">{f.version}</span>
              </div>
              <div className="text-sm text-neutral-300 leading-relaxed">{f.does}</div>
              <div className="mt-3 pt-3 border-t border-neutral-800">
                <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-600 mb-1">
                  The line it holds
                </div>
                <div className="text-sm text-neutral-400 leading-relaxed italic">{f.refuses}</div>
              </div>
            </div>
          ))}
        </div>
        <SpecRef path="packages/{webweave,inquiry-weave,composition}/package.json" />
      </Section>

      <Section id="next" eyebrow="Where to look next" title="Three doors">
        <div className="space-y-3">
          <Link href="/docs/mighty-eagle/substrate" className="block group">
            <div className="bg-neutral-900 border border-neutral-700 hover:border-emerald-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-emerald-400 transition-colors">
                    /docs/mighty-eagle/substrate
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    The package substrate map — which package carries which weight, through which seam, and
                    the policies that keep them advancing as one system.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-emerald-400 transition-colors text-xl">
                  →
                </span>
              </div>
            </div>
          </Link>
          <a
            href="https://pypi.org/project/miadi-webweave/"
            target="_blank"
            rel="noopener noreferrer"
            className="block group"
          >
            <div className="bg-neutral-900 border border-neutral-700 hover:border-emerald-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-emerald-400 transition-colors">
                    pypi.org/project/miadi-webweave
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    The implementation. <Code size="sm">pip install &quot;miadi-webweave&gt;=0.7.0&quot;</Code>{" "}
                    — needed only for <Code size="sm">sessionInfo()</Code>; the direct reads need no Python at
                    all.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-emerald-400 transition-colors text-xl">
                  →
                </span>
              </div>
            </div>
          </a>
          <div className="bg-neutral-900 border border-neutral-700 rounded-xl p-4 md:p-5">
            <div className="font-mono font-semibold text-base text-neutral-300">
              packages/webweave/README.md
            </div>
            <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
              The design notes in full — why <Code size="sm">session info</Code> stdout is returned unparsed
              rather than scraped, and why a missing binary throws instead of reporting no session.
            </div>
          </div>
        </div>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2 mb-4">
          {WEBWEAVE_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
        <div className="font-mono text-xs text-neutral-600">
          @miadi/webweave 0.1.0 · miadi-webweave 0.7.0 · miadi-webweave-mcp 0.3.0 · transcribed 2026-07-26
        </div>
      </footer>
    </WebweaveShell>
  )
}
