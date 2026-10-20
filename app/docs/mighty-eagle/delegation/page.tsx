import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, PageShell, Section, SpecRef } from "../_components/ui"
import { CopyBlock } from "../_components/copy-block"
import { DIAGRAM_DELEGATION_SEQUENCE, DIAGRAM_HERDR_ROUTE } from "./_diagrams"
import {
  DELEGATION_ISSUE_REFS,
  HERDR_STEPS,
  ILEX_ENV,
  ILEX_TRANSPORT,
  ILEX_USAGE,
  RECEIPTS,
} from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Delegation"),
  description: "How herd-mates call each other and route work — receipts, retry, correlation, herdr landing strips.",
}

function DelegationPage() {
  return (
    <PageShell crumb="delegation">
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Herd Runtime 04 · Adopted
        </div>
        <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight text-balance mb-4">
          Receipted Delegation &amp; Routing
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          Every cross-device delegation lands as correlated receipts in the herd&apos;s shared ledger:
          request, result, or miss — one <Code size="sm">correlationId</Code> binding the pair. A sleeping
          phone is a receipt, never a silence.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/04-receipted-delegation.spec.md" />
      </header>

      {/* The most confusable fact in the family — state it plainly, first. */}
      <Section id="session-root" eyebrow="Say this plainly" title="Where the ledger actually lives">
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="text-sm text-neutral-200 leading-relaxed space-y-3">
            <p>
              The herd&apos;s shared ledger root is{" "}
              <Code size="sm">/src/_sessiondata/&lt;session_id&gt;/</Code> —{" "}
              <Code size="sm">CONDUCTOR_SESSION_ROOT</Code>. This is where{" "}
              <Code size="sm">@miadi/hooks-core</Code>&apos;s <Code size="sm">ensureSessionDirs</Code>,{" "}
              <Code size="sm">@miadi/hermes-conductor</Code>&apos;s hooksSink, and the deployed plugin all
              write.
            </p>
            <p className="text-neutral-300">
              The <Code size="sm">.miadi/sessions/&lt;id&gt;/</Code> root asserted by contracts 01, 02, and
              04 remains an <em>aspiration</em> for the file-based launch path. Specs that mean the deployed
              herd say the sessiondata root. These are two different things and this is the most confusable
              fact in the family.
            </p>
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/04-receipted-delegation.spec.md" line="29-37" />
      </Section>

      <Section id="ilex-oneshot" eyebrow="The caller" title="scripts/ilex_oneshot.sh">
        <CopyBlock title="usage" language="bash" code={ILEX_USAGE} />
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Env
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Default
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Meaning
                </th>
              </tr>
            </thead>
            <tbody>
              {ILEX_ENV.map((e) => (
                <tr key={e.env} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {e.env}
                  </td>
                  <td className="font-mono text-xs text-neutral-500 py-3 pr-4 align-top">{e.fallback}</td>
                  <td className="text-neutral-300 py-3 leading-relaxed align-top">{e.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-5">
          <CopyBlock
            title="transport"
            language="bash"
            code={ILEX_TRANSPORT}
            caption="Key auth only, no TTY. The tailnet address is a variable, not a published default — override per tailnet."
          />
        </div>
        <div className="mt-5 space-y-3">
          {RECEIPTS.map((r) => (
            <div key={r.kind} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
              <div className="flex flex-wrap items-baseline gap-2 mb-2">
                <span className="font-mono text-sm font-semibold text-emerald-400">{r.kind}</span>
                <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-600">
                  {r.when}
                </span>
              </div>
              <div className="text-sm text-neutral-300 leading-relaxed">{r.detail}</div>
            </div>
          ))}
        </div>
        <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
          All three receipt kinds are contract-valid TerminalEventContract lines, written with{" "}
          <Code size="sm">captured_by: mightyeagle_hermes</Code>.
        </p>
        <SpecRef path="scripts/ilex_oneshot.sh · herd-runtime/04-receipted-delegation.spec.md" line="39-64" />
      </Section>

      <Section id="sequence" eyebrow="The round trip" title="One delegation, three appends, one correlationId">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_DELEGATION_SEQUENCE} title="Delegation Sequence" />
        </DiagramCard>
        <div className="mt-5 bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4 md:p-5">
          <div className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-2">
            The live record
          </div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            Correlation pair <Code size="sm">ilex-1784374576-511113</Code> in{" "}
            <Code size="sm">/src/_sessiondata/ep141/_conductor_agent.jsonl</Code> — succeeded on attempt 2 of
            3 after one SSH exit 255 was absorbed by the backoff. The full chain ran Telegram-tier →{" "}
            <Code size="sm">miadi_ilex_task</Code> → ssh → Yaupon → provider → receipted answer, verified
            2026-07-18.
          </div>
        </div>
      </Section>

      <Section id="ilex-task" eyebrow="The daemon's own hand" title="miadi_ilex_task — full tier only">
        <p className="text-base text-neutral-300 leading-relaxed">
          The tool wraps the script so MightyEagle delegates from any authenticated conversation. It resolves
          the script through <Code size="sm">os.path.realpath(__file__)</Code>, which survives the{" "}
          <Code size="sm">~/.hermes/plugins</Code> deploy symlink, holds a 300 s timeout — and a timeout is
          itself receipted — and returns{" "}
          <Code size="sm">{"{exit_code, answer (tail 1500), session_id}"}</Code>, with{" "}
          <Code size="sm">error</Code> on non-zero. It is never exposed to the webhook tier: delegation is a
          trust-gated act.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/04-receipted-delegation.spec.md" line="66-74" />
      </Section>

      <Section id="herdr" eyebrow="The landing strip" title="miadi_herdr_route">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Routing work into the running herdr instance is the destination half of the relational-routing
          weave: recordings → routing skill → herd → a live session another agent or human can watch.
        </p>
        <ol className="space-y-3 mb-5">
          {HERDR_STEPS.map((s, i) => (
            <li key={i} className="flex items-start gap-3">
              <span className="font-mono text-xs text-emerald-400 shrink-0 mt-1">{i + 1}</span>
              <span className="text-sm text-neutral-300 leading-relaxed">{s}</span>
            </li>
          ))}
        </ol>
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_HERDR_ROUTE} title="Herdr Route" />
        </DiagramCard>
        <div className="mt-5 bg-neutral-900/50 border-l-4 border-neutral-600 rounded-lg p-4">
          <div className="font-mono text-sm font-bold text-neutral-300 mb-2">Evolution note</div>
          <div className="text-sm text-neutral-400 leading-relaxed">
            <Code size="sm">@miadi/tide</Code> ships a typed herdr client (
            <Code size="sm">packages/tide/src/herdr.ts</Code> — label-to-id resolution, loud{" "}
            <Code size="sm">pane_not_found</Code>, agent-status waits, live-verified against herdr 0.7.4).
            The plugin&apos;s raw subprocess calls are the v1; routing should converge on the typed client so
            pane-id resets fail loud. That seam is recorded in the substrate map.
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/04-receipted-delegation.spec.md" line="76-96" />
      </Section>

      <Section id="correlation" eyebrow="Correlation discipline" title="One delegation, one identity">
        <ul className="space-y-2">
          {[
            "One delegation is one correlationId, shared by its request and its terminal receipt — result or miss.",
            "runId defaults to mightyeagle-<session_id>: a session's delegations share a run identity. traceId stays per-event unless the caller threads one through.",
            "Readers: miadi_events_tail on the read-only tier, hermes-conductor events on the CLI, or any hooks-core consumer.",
          ].map((line) => (
            <li key={line} className="text-sm text-neutral-300 leading-relaxed flex items-start gap-3">
              <span className="text-neutral-600 mt-0.5">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/04-receipted-delegation.spec.md" line="98-106" />
      </Section>

      <Section id="enables" eyebrow="What this enables" title="The herd's memory of itself">
        <p className="text-base text-neutral-300 leading-relaxed">
          The herd&apos;s memory of itself is written as it acts: who asked, who answered, who slept — all
          queryable by any member on the read-only tier. Delegation and routing become verbs the daemon owns,
          receipted by structure rather than by discipline. The tension between distributed action and shared
          truth resolves in the ledger.
        </p>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2">
          {DELEGATION_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function DelegationPageDoor() {
  const door = await accessDoor("admin", "The MightyEagle delegation page is a runbook for the people who run this host.")
  if (door) return door
  return <DelegationPage />
}
