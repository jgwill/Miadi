import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { DiagramCard, IssuePill, PageShell, Pill, Section, SpecRef } from "./_components/ui"
import { DIAGRAM_HERD_TOPOLOGY, DIAGRAM_PHASE_ARC } from "./_diagrams"
import { HUB_ISSUE_REFS, HUB_STATUS } from "./_data"
import {
  HERD_MEMBERS,
  HERD_SPECS,
  OPEN_GATES,
  PHASE_TENSIONS,
  PIN,
} from "./_lib/phase-data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("MightyEagle"),
  description:
    "The phase in which runtime/hermes-agent stopped being a named boundary and became a running herd.",
}

function MightyEagleHubPage() {
  return (
    <PageShell crumb="">
      {/* Hero */}
      <header className="mb-8">
        <div className="flex items-start gap-4 mb-4">
          <div
            className="w-14 h-14 md:w-16 md:h-16 rounded-full flex-shrink-0 shadow-lg shadow-amber-500/20 flex items-center justify-center text-2xl md:text-3xl"
            style={{
              background: "conic-gradient(from 225deg, #d4a843 0 25%, #8a6a2a 25% 50%, #1e3a5f 50% 75%, #34d399 75% 100%)",
            }}
            aria-hidden="true"
          >
            🦅
          </div>
          <div className="flex-1 min-w-0 pt-1">
            <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance">
              MightyEagle
            </h1>
            <p className="font-mono text-xs text-emerald-400 mt-1">the phase that made it real</p>
          </div>
        </div>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          MightyEagle is the phase in which <em className="text-neutral-200">runtime/hermes-agent</em> stopped
          being a named boundary and became a running herd: a daemon on eury that answers GitHub events
          within seconds, a phone in a pocket that answers when called, and a shared ledger where both write
          down what they did. Everything on this surface is transcribed from that deployment — captured live
          on 2026-07-18, with git provenance on every claim.
        </p>
      </header>

      {/* Status pills */}
      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {HUB_STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      {/* The herd */}
      <Section id="the-herd" eyebrow="Who is in the herd" title="Two beings, one pin">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          The herd has two members today. They run the same pinned runtime and hold different postures: one
          resident, one called. Each avatar quietly references the other across the mesh — the eagle&apos;s
          wingtip threads reach toward distant birds; the yaupon&apos;s steam rises toward an unseen eagle far
          away. That connecting-thread motif is the herd&apos;s visual signature.
        </p>
        <div className="space-y-4">
          {HERD_MEMBERS.map((m) => (
            <div key={m.name} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 md:p-5">
              <div className="flex items-center gap-3 mb-3">
                <span className="text-2xl" aria-hidden="true">
                  {m.glyph}
                </span>
                <div className="min-w-0">
                  <div className="font-mono text-base font-bold text-neutral-100">{m.name}</div>
                  <div className="font-mono text-xs text-neutral-500">{m.host}</div>
                </div>
              </div>
              <div className="space-y-2 text-sm text-neutral-300 leading-relaxed">
                <div>{m.role}</div>
                <div className="font-mono text-xs text-emerald-400">{m.mode}</div>
              </div>
              <div className="mt-3 pt-3 border-t border-neutral-800">
                <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-600 mb-1">
                  Identity · palette {m.palette}
                </div>
                <div className="text-sm text-neutral-400 leading-relaxed italic">{m.identity}</div>
              </div>
            </div>
          ))}
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/07-herd-identity-visuals.md" />
      </Section>

      {/* Topology at a glance */}
      <Section id="topology" eyebrow="Topology at a glance" title="From a GitHub comment to a herd-mate">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          One picture of the whole path. A comment on an issue travels the pre-existing webhook chain, meets
          a dispatcher that dedups and signs it, and arrives at the daemon as an ack-then-process
          conversation. What the daemon can do from there depends on which channel the conversation came in
          through — and everything it does lands in the conductor ledger.
        </p>
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_HERD_TOPOLOGY} title="Herd Topology" />
        </DiagramCard>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/01, 02, 04" />
      </Section>

      {/* The phase arc */}
      <Section id="phase-arc" eyebrow="The phase arc" title="Eight moves, in order">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_PHASE_ARC} title="Phase Arc" />
        </DiagramCard>
        <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
          Each move made the next one possible. The pin had to be adopted before a device could be checked
          out to it; the tiers had to bind before outsider-authored text could safely reach a tool at all.
        </p>
      </Section>

      {/* Structural tension */}
      <Section id="tensions" eyebrow="Structural tension" title="Current reality → Desired outcome">
        <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
          Each row holds two truths at once. The tension between them is what advanced the phase, and each
          one resolved through a structure rather than through effort.
        </p>
        <div className="space-y-4">
          {PHASE_TENSIONS.map((t, i) => (
            <div key={i} className="bg-neutral-900/50 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-neutral-800">
                <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-2">
                  Current reality
                </div>
                <div className="text-sm text-neutral-300 leading-relaxed">{t.cr}</div>
              </div>
              <div className="flex items-center justify-center py-2 bg-emerald-500/10">
                <span className="font-mono text-emerald-400 text-lg">↓</span>
              </div>
              <div className="p-4 bg-emerald-500/5">
                <div className="font-mono text-[10px] tracking-widest uppercase text-emerald-400 mb-2">
                  Desired outcome
                </div>
                <div className="text-sm text-neutral-100 leading-relaxed">{t.doutcome}</div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* Open gates */}
      <Section id="open-gates" eyebrow="Not yet closed" title="Open gates">
        <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
          A docs surface that only shows what works is not a transcription of reality. These three are
          carried openly out of ep141.
        </p>
        <div className="space-y-3">
          {OPEN_GATES.map((g) => (
            <div key={g.label} className="bg-neutral-900/50 border-l-4 border-amber-500 rounded-lg p-4">
              <div className="font-mono text-sm font-bold text-amber-400 mb-2">{g.label}</div>
              <div className="text-sm text-neutral-300 leading-relaxed">{g.detail}</div>
            </div>
          ))}
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/STATUS.md" line="32-35" />
      </Section>

      {/* Read the specs */}
      <Section id="specs" eyebrow="The spec family" title="Read the herd runtime">
        <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
          Six adopted specs, one per concern, each anchored to its own issue. An agent receiving only that
          folder can rebuild the herd; these routes narrate what the folder specifies.
        </p>
        <div className="space-y-3">
          {HERD_SPECS.map((s) => (
            <Link key={s.id} href={s.route} className="block group">
              <div className="bg-neutral-900 border border-neutral-700 hover:border-emerald-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
                <div className="flex items-start gap-4">
                  <span className="font-mono text-base text-emerald-400 font-bold shrink-0">{s.id}</span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-base group-hover:text-emerald-400 transition-colors">
                      {s.title}
                    </div>
                    <div className="text-sm text-neutral-500 mt-1 leading-relaxed">{s.concern}</div>
                    <div className="font-mono text-xs text-neutral-600 mt-2">
                      {s.issue} · {s.status}
                    </div>
                  </div>
                  <span className="text-neutral-500 group-hover:text-emerald-400 transition-colors text-xl">
                    →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/README.md" line="19-24" />
      </Section>

      {/* The other half */}
      <Section id="other-half" eyebrow="The other half" title="Miadi-Agent · the runtime identity">
        <Link href="/docs/miadi-agent" className="block group">
          <div className="bg-neutral-900 border border-amber-500/40 hover:border-amber-500 rounded-xl p-5 md:p-6 transition-all active:scale-[0.98]">
            <div className="flex items-center gap-4">
              <span className="text-2xl" aria-hidden="true">
                ◆
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-mono font-bold text-base text-amber-400">/docs/miadi-agent</div>
                <div className="text-sm text-neutral-400 mt-2 leading-relaxed">
                  Miadi-Agent is the runtime identity — the boundary, the ownership split, the contracts
                  still being specified. MightyEagle is the phase that made it real. Read one for what the
                  runtime <em className="text-neutral-200">is</em>, the other for what it{" "}
                  <em className="text-neutral-200">did</em>.
                </div>
              </div>
              <span className="text-neutral-500 group-hover:text-amber-400 transition-colors text-xl">→</span>
            </div>
          </div>
        </Link>
        <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
          The two families stay complementary and are never conflated: the{" "}
          <span className="font-mono text-neutral-400">contracts/</span> family specifies the future
          file-based launch path, which ep141 did not implement. The herd converses through the gateway; the
          launch contract remains the next build.
        </p>
      </Section>

      {/* Footer */}
      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2 mb-4">
          {HUB_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
        <div className="font-mono text-xs text-neutral-600">
          Pin {PIN.sha} · {PIN.upstream} · hermes {PIN.hermesVersion} · {PIN.file}
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function MightyEagleHubPageDoor() {
  const door = await accessDoor("signed-in", "The MightyEagle documentation is for the people who work on this platform.")
  if (door) return door
  return <MightyEagleHubPage />
}
