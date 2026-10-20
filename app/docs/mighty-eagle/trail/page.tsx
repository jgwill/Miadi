import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, PageShell, Section, SpecRef } from "../_components/ui"
import { IssueTrail } from "../_components/issue-trail"
import { DIAGRAM_SHAPE_SHIFT } from "./_diagrams"
import { SHAPE_SHIFT, TRAIL_ENTRIES, TRAIL_ISSUE_REFS } from "./_data"
import { EP141_COMMITS, PIN } from "../_lib/phase-data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Issue Trail"),
  description: "The commits and issues of the MightyEagle phase, and the shape the platform now holds.",
}

function TrailPage() {
  return (
    <PageShell crumb="trail">
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          The phase trail
        </div>
        <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight text-balance mb-4">
          Commits, Issues, and What Shifted
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          Six commits on one day in July 2026 took <Code size="sm">runtime/hermes-agent</Code> from a named
          boundary to a running herd. This page is the trail: what landed, which issue carries it, and what
          shape the platform holds now that it has.
        </p>
      </header>

      <Section id="commits" eyebrow="ep141" title="Six commits, 2026-07-18">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  SHA
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  What landed
                </th>
              </tr>
            </thead>
            <tbody>
              {EP141_COMMITS.map((c) => (
                <tr key={c.sha} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {c.sha}
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed">{c.what}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 font-mono text-xs text-neutral-600">
          Runtime pin {PIN.fullSha} · {PIN.upstream} · hermes {PIN.hermesVersion} ({PIN.hermesBuild})
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/STATUS.md" line="26-31" />
      </Section>

      <Section id="issues" eyebrow="The trail" title="Thirteen issues, four tracks">
        <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
          Filter by track to see how the phase divides: the boundary that had to be settled, the herd that
          got built on it, the platform work around it, and the disciplines that made it safe to do in
          someone else&apos;s working directory.
        </p>
        <IssueTrail entries={TRAIL_ENTRIES} />
      </Section>

      <Section id="shift" eyebrow="What shifted" title="Prior shape → current shape">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_SHAPE_SHIFT} title="Shape Shift" />
        </DiagramCard>
        <div className="mt-5 space-y-3">
          {SHAPE_SHIFT.map((s, i) => (
            <div key={i} className="bg-neutral-900/50 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-neutral-800">
                <div className="font-mono text-[10px] tracking-widest uppercase text-neutral-500 mb-2">
                  Prior shape
                </div>
                <div className="text-sm text-neutral-400 leading-relaxed">{s.prior}</div>
              </div>
              <div className="p-4 bg-emerald-500/5">
                <div className="font-mono text-[10px] tracking-widest uppercase text-emerald-400 mb-2">
                  Current shape
                </div>
                <div className="text-sm text-neutral-100 leading-relaxed">{s.current}</div>
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="transcends" eyebrow="What transcends" title="From performance to structure">
        <div className="space-y-5 text-base text-neutral-300 leading-relaxed">
          <p>
            The platform used to be a deployment that one host performed and one operator remembered. It is
            now a herd of pinned runtimes whose members call each other and write receipts as they act.
          </p>
          <p>
            That is the advance worth naming. Not that something broken got fixed, but that a capability
            which previously depended on a person being present now rests in a structure: the pin makes every
            member the same runtime, the config makes the trust boundary real rather than hoped-for, and the
            ledger makes the herd&apos;s memory of itself a byproduct of acting rather than an act of
            discipline.
          </p>
          <p className="text-neutral-100">
            The tension between distributed action and shared truth resolves in the ledger, not in
            discipline.
          </p>
        </div>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Anchors</div>
        <div className="flex flex-wrap gap-2">
          {TRAIL_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function TrailPageDoor() {
  const door = await accessDoor("signed-in", "The MightyEagle documentation is for the people who work on this platform.")
  if (door) return door
  return <TrailPage />
}
