import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, PageShell, Section, SpecRef } from "../_components/ui"
import { PackageTable } from "../_components/package-table"
import { DIAGRAM_SUBSTRATE_SEAMS } from "./_diagrams"
import { MW_ENDPOINTS, PACKAGES, SUBSTRATE_ISSUE_REFS, TELEGRAM_SURFACES } from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Substrate"),
  description: "The workspace packages the herd stands on, their seams, and the three policies that keep them coherent.",
}

function SubstratePage() {
  return (
    <PageShell crumb="substrate">
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Herd Runtime 06 · Adopted
        </div>
        <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight text-balance mb-4">
          Package Substrate Map
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          An agent wiring anything to the herd knows, from one page, which package carries which weight, at
          which version, through which seam — and the three policies that keep independent packages advancing
          as one system. Before this spec, the miadi-agent tree referenced none of these packages by name
          while the deployed daemon stood on several of them.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md" />
      </header>

      <Section id="packages" eyebrow="The load-bearing packages" title="Twelve names, versioned">
        <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
          Versions read from manifests on 2026-07-18. Filter by seam or search by name and role.
        </p>
        <PackageTable packages={PACKAGES} />
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md" line="26-41" />
      </Section>

      <Section id="seams" eyebrow="The seams" title="What stands on what">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_SUBSTRATE_SEAMS} title="Substrate Seams" />
        </DiagramCard>
      </Section>

      <Section id="vocabularies" eyebrow="Authority rule" title="Two typed vocabularies, never mixed">
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="text-sm text-neutral-200 leading-relaxed">
            hermes-conductor&apos;s <Code size="sm">TaskContract</Code> /{" "}
            <Code size="sm">TerminalEventContract</Code> is the{" "}
            <strong className="text-amber-400">deployed</strong> coordination vocabulary. a2a-contracts&apos;
            HAWK <Code size="sm">Envelope</Code> is the{" "}
            <strong className="text-amber-400">forward</strong> inter-agent vocabulary. Until a bridge spec
            exists, herd receipts use the conductor contract — do not mix the two in one stream.
          </div>
        </div>
      </Section>

      <Section id="policy-1" eyebrow="Policy 1" title="Session root">
        <div className="bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4 md:p-5">
          <div className="text-sm text-neutral-300 leading-relaxed">
            The realized root is <Code size="sm">/src/_sessiondata/&lt;session_id&gt;/</Code> —{" "}
            <Code size="sm">CONDUCTOR_SESSION_ROOT</Code> or{" "}
            <Code size="sm">MIADI_SESSIONDATA_ROOT</Code>. Contracts 01, 02, and 04&apos;s{" "}
            <Code size="sm">.miadi/sessions/&lt;id&gt;/</Code> remains the aspiration for the file-based
            launch path. New herd work targets the sessiondata root.
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md" line="49-54" />
      </Section>

      <Section id="policy-2" eyebrow="Policy 2" title="Medicine-wheel URL and registration map">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Three MW endpoints, three record kinds — one table so no agent confuses them.
        </p>
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Endpoint
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Record
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Registered by
                </th>
              </tr>
            </thead>
            <tbody>
              {MW_ENDPOINTS.map((e) => (
                <tr key={e.endpoint} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {e.endpoint}
                  </td>
                  <td className="text-neutral-200 py-3 pr-4 leading-relaxed align-top">{e.record}</td>
                  <td className="text-neutral-400 py-3 leading-relaxed align-top">{e.registeredBy}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4 md:p-5">
          <div className="font-mono text-sm font-bold text-emerald-400 mb-2">URL policy</div>
          <div className="text-sm text-neutral-300 leading-relaxed space-y-3">
            <p>
              <Code size="sm">MW_API_URL</Code> is <strong className="text-neutral-100">required and
              env-first — no published default ships a LAN IP</strong>, adopting plan-insight&apos;s pattern.
              Deployed reality: the Ilex MW service on <Code size="sm">http://localhost:8040</Code> (commit{" "}
              <Code size="sm">f780ee41</Code>). Loopback fallbacks, where kept for ergonomics, track the
              deployed port.
            </p>
            <p className="text-neutral-400">
              Drift still to retire: <Code size="sm">inquiry-weave</Code>&apos;s{" "}
              <Code size="sm">DEFAULT_MW_URL</Code> LAN-IP value in src/env.ts, its README, and its rispec —
              all pre-dating the port move.
            </p>
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md" line="56-72" />
      </Section>

      <Section id="policy-3" eyebrow="Policy 3" title="Telegram identity ownership">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Three distinct Telegram surfaces exist. They are separate identities and{" "}
          <strong className="text-neutral-100">must not share a bot token</strong>.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Surface
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Owner
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Purpose
                </th>
              </tr>
            </thead>
            <tbody>
              {TELEGRAM_SURFACES.map((t) => (
                <tr key={t.surface} className="border-b border-neutral-900">
                  <td className="text-neutral-200 py-3 pr-4 leading-relaxed align-top">{t.surface}</td>
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top">{t.owner}</td>
                  <td className="text-neutral-400 py-3 leading-relaxed align-top">{t.purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
          Any future bridge — an audio-review thread continuing as a hermes conversation, say — is its own
          spec; until then the surfaces stay parallel. The orchestration <Code size="sm">review</Code>{" "}
          channel is bound to the navigator&apos;s Telegram-audio path as deployed; a gateway-borne review
          path would be a declared change, not a drift.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/06-package-substrate-map.spec.md" line="74-89" />
      </Section>

      <Section id="version-truth" eyebrow="Version truth" title="A stale index misleads downstream">
        <p className="text-base text-neutral-300 leading-relaxed">
          <Code size="sm">packages/AGENTS.md</Code>&apos;s index is regenerated from manifests — the command
          lives in that file — whenever a package version changes. A stale index already misled two published
          briefs: the ncp-story-studio consume-table and the mkepisode spec baseline. This is why the
          substrate map names real versions and why dependency truth rules exist.
        </p>
        <div className="mt-4">
          <IssuePill issue="jgwill/Miadi#467" label="Dependency truth rules" />
        </div>
      </Section>

      <Section id="enables" eyebrow="What this enables" title="Coherence by declaration">
        <p className="text-base text-neutral-300 leading-relaxed">
          The herd&apos;s weight-bearing walls are named. A new agent reads one table and knows to write
          receipts in conductor language, register cards at the right endpoint with a required URL, and never
          point two bots at one identity — coherence by declaration rather than by tribal memory.
        </p>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2">
          {SUBSTRATE_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function SubstratePageDoor() {
  const door = await accessDoor("signed-in", "The MightyEagle documentation is for the people who work on this platform.")
  if (door) return door
  return <SubstratePage />
}
