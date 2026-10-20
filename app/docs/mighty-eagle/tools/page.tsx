import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, PageShell, Section, SpecRef } from "../_components/ui"
import { CopyBlock } from "../_components/copy-block"
import { TierExplorer } from "../_components/tier-explorer"
import { DIAGRAM_TIER_BINDING } from "./_diagrams"
import {
  CHANNELS,
  DEGRADATION_SHAPE,
  ENV_SURFACE,
  KIND_UNIONS,
  TIER_CONFIG,
  TOOLS,
  TOOLS_ISSUE_REFS,
} from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Tool Surface"),
  description: "The hermes plugin that gives the daemon its Miadi hands — eight tools across two capability tiers.",
}

function ToolsPage() {
  return (
    <PageShell crumb="tools">
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Herd Runtime 03 · Adopted
        </div>
        <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight text-balance mb-4">
          Plugin Tool Surface &amp; Capability Tiering
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          The daemon converses on any channel with exactly the capability that channel deserves:
          authenticated humans hold the full eight tools; webhook-borne conversations carrying
          outsider-authored text hold three read-only ones. The limit lives in config, not in prompt hopes.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md" />
      </header>

      <Section id="package" eyebrow="The plugin" title="Package contract at the pin">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          <Code size="sm">runtime/hermes-plugins/miadi/</Code> — plugin.yaml, <Code size="sm">__init__.py</Code>
          , <Code size="sm">miadi_client.py</Code>, README. Stdlib-only Python, symlink-deployed to{" "}
          <Code size="sm">~/.hermes/plugins/miadi</Code> and enabled via{" "}
          <Code size="sm">plugins.enabled: [miadi]</Code>.
        </p>
        <ul className="space-y-2">
          {[
            "plugin.yaml declares name, version, description, and the provides_tools list.",
            "__init__.py exposes register(ctx); the loader imports the directory as a package, so relative imports work and __file__ resolves through the deploy symlink — use os.path.realpath for repo-relative paths.",
            'ctx.register_tool(name, toolset, schema, handler, check_fn=None, emoji="") — the handler signature is handler(args: dict, **kw) -> str and always returns a JSON string. Errors are returned as {"error": ...}, never raised.',
            'ctx.register_command("miadi-status", handler, description) gives the /miadi-status slash command: platform, conductor, and medicine-wheel reachability at a glance.',
            "A tool name belongs to exactly one toolset. Tiering is therefore two toolsets composed per channel, not per-tool flags.",
          ].map((line) => (
            <li key={line} className="text-sm text-neutral-300 leading-relaxed flex items-start gap-3">
              <span className="text-neutral-600 mt-0.5">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md" line="28-42" />
      </Section>

      <Section id="binding" eyebrow="The binding" title="Three channels, two toolsets, eight tools">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_TIER_BINDING} title="Tier Binding" />
        </DiagramCard>
      </Section>

      <Section id="explorer" eyebrow="Explore the tier" title="What each channel can actually reach">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Pick a channel of origin and watch the surface change. The webhook column is the one that matters:
          verified live, a webhook-channel conversation reports exactly{" "}
          <Code size="sm">miadi_api_read</Code>, <Code size="sm">miadi_board_status</Code>, and{" "}
          <Code size="sm">miadi_events_tail</Code> — and cannot see{" "}
          <Code size="sm">miadi_herdr_route</Code>.
        </p>
        <TierExplorer channels={CHANNELS} tools={TOOLS} />
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md" line="44-84" />
      </Section>

      <Section id="config" eyebrow="Config" title="The two keys that hold the boundary">
        <CopyBlock
          title="~/.hermes/config.yaml · tiering"
          language="yaml"
          code={TIER_CONFIG}
          caption="Both keys are required. platform_toolsets alone does not restrict a plugin toolset the platform has never seen — known_plugin_toolsets is what flips absence to disabled."
        />
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Env
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Fallback
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Meaning
                </th>
              </tr>
            </thead>
            <tbody>
              {ENV_SURFACE.map((e) => (
                <tr key={e.env} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {e.env}
                  </td>
                  <td className="font-mono text-xs text-neutral-500 py-3 pr-4 align-top break-all">
                    {e.fallback}
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed align-top">{e.meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md" line="61-93" />
      </Section>

      <Section id="interop" eyebrow="Conductor interop" title="Writing in the substrate's own language">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          The plugin reads and writes <Code size="sm">@miadi/hermes-conductor</Code>&apos;s on-disk contract
          directly — zero package changes were needed. Layout is{" "}
          <Code size="sm">&lt;root&gt;/&lt;session_id&gt;/_conductor_snapshot.json</Code> plus{" "}
          <Code size="sm">_conductor_&lt;channel&gt;.jsonl</Code>, and every appended line mirrors the
          package&apos;s hooksSink shape:{" "}
          <Code size="sm">
            {"{...event, captured_at: <timestamp>, captured_by: \"mightyeagle_hermes\"}"}
          </Code>
          .
        </p>
        <p className="text-sm text-neutral-400 leading-relaxed mb-5">
          Required TerminalEventContract fields: <Code size="sm">eventId</Code>,{" "}
          <Code size="sm">channel</Code>, <Code size="sm">kind</Code>, <Code size="sm">timestamp</Code>,{" "}
          <Code size="sm">message</Code>, <Code size="sm">traceId</Code>, <Code size="sm">runId</Code>,{" "}
          <Code size="sm">correlationId</Code>. When omitted: <Code size="sm">eventId</Code> is a uuid4 hex,{" "}
          <Code size="sm">timestamp</Code> a local ISO string, <Code size="sm">runId</Code> is{" "}
          <Code size="sm">mightyeagle-&lt;session_id&gt;</Code>, <Code size="sm">correlationId</Code>{" "}
          defaults to <Code size="sm">runId</Code>, and <Code size="sm">traceId</Code> is a uuid4 hex.
        </p>
        <div className="space-y-3">
          {KIND_UNIONS.map((u) => (
            <div key={u.channel} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
              <div className="font-mono text-xs uppercase tracking-widest text-emerald-400 mb-3">
                {u.channel} channel — closed union
              </div>
              <div className="flex flex-wrap gap-2">
                {u.kinds.map((k) => (
                  <span
                    key={k}
                    className="font-mono text-xs rounded-full border border-neutral-700 px-2 py-0.5 text-neutral-300"
                  >
                    {k}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
        <p className="text-sm text-neutral-500 mt-4 leading-relaxed">
          The channel derives from the kind — which is why the unions are closed and an invalid kind is
          rejected with the allowed list rather than written anyway.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md" line="95-117" />
      </Section>

      <Section id="degradation" eyebrow="Degradation" title="An unreachable service never crashes a conversation">
        <CopyBlock title="graceful degradation shape" language="json" code={DEGRADATION_SHAPE} />
        <p className="text-sm text-neutral-400 mt-4 leading-relaxed">
          Verified live against the Miadi app being down through all of ep141 — which is how a contract
          written on paper became a contract observed in practice.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/03-plugin-tool-surface.spec.md" line="119-124" />
      </Section>

      <Section id="enables" eyebrow="What this enables" title="Each hand extended exactly as far as earned">
        <p className="text-base text-neutral-300 leading-relaxed">
          The daemon reads the herd&apos;s board, writes contract-valid receipts, reaches the platform API,
          registers episode cards, delegates to devices, and routes work into the multiplexer — each hand
          extended exactly as far as the channel of origin has earned. The tension between one daemon and
          many trust levels resolves structurally, in config.
        </p>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2">
          {TOOLS_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function ToolsPageDoor() {
  const door = await accessDoor("signed-in", "The MightyEagle documentation is for the people who work on this platform.")
  if (door) return door
  return <ToolsPage />
}
