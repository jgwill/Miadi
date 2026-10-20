import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, PageShell, Section, SpecRef } from "../_components/ui"
import { CopyBlock } from "../_components/copy-block"
import { ArmSwitch, VerificationChecklist } from "../_components/verification-checklist"
import { DIAGRAM_HERMES_HOME, DIAGRAM_ROLLBACK_STATES } from "./_diagrams"
import {
  HERMES_HOME_LAYOUT,
  INSTALL_STEPS,
  PROVIDER_CONFIG,
  ROLLBACK_STEPS,
  SYSTEMD_UNIT,
  TOPOLOGY_ISSUE_REFS,
  VERIFICATION_ITEMS,
} from "./_data"
import { PIN } from "../_lib/phase-data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Topology"),
  description: "Installing, verifying, standing down, and re-arming a MightyEagle-class hermes-agent daemon.",
}

function TopologyPage() {
  return (
    <PageShell crumb="topology">
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Herd Runtime 01 · Adopted
        </div>
        <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight text-balance mb-4">
          Deployment Topology
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          An operator reading only this installs a hermes-agent daemon at the herd pin on any Linux host,
          verifies it end-to-end, and holds a one-command off-switch that preserves re-arm capacity. The
          daemon&apos;s shape travels as prose; no shell archaeology required.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md" />
      </header>

      <Section id="hermes-home" eyebrow="One root" title="The HERMES_HOME layout">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          <Code>HERMES_HOME=/home/&lt;user&gt;/.hermes</Code> holds state, config, and code in one root. The
          one arrow that leaves the tree is the plugin symlink: the deployed plugin is never a copy, so the
          repo stays the source of truth and a rollback is an unlink, not a delete.
        </p>
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Path
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Role
                </th>
              </tr>
            </thead>
            <tbody>
              {HERMES_HOME_LAYOUT.map((r) => (
                <tr key={r.path} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {r.path}
                  </td>
                  <td className="text-neutral-300 py-3 leading-relaxed">{r.role}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_HERMES_HOME} title="HERMES_HOME Layout" />
        </DiagramCard>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md" line="26-40" />
      </Section>

      <Section id="install" eyebrow="Install" title="Five steps to a pinned daemon">
        <div className="space-y-4">
          <CopyBlock
            title="install path"
            language="bash"
            code={INSTALL_STEPS}
            caption="The landed SHA must match the herd pin, or become the new pin through the fork-policy pin-bump checklist."
          />
          <CopyBlock
            title="~/.hermes/config.yaml · model"
            language="yaml"
            code={PROVIDER_CONFIG}
            caption="Step 4 — ep141 landed openai-codex via device login. Verbatim from the deployment."
          />
        </div>
        <div className="mt-5 bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4">
          <div className="font-mono text-sm font-bold text-emerald-400 mb-2">Blank Slate is the stance</div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            The setup wizard offers everything-off. Choosing it means each capability afterwards is a
            deliberate opt-in — the herd&apos;s posture, not a shortcut taken to save time. Decline any
            OpenClaw import.
          </div>
        </div>
        <div className="mt-4 bg-neutral-900/50 border-l-4 border-amber-500 rounded-lg p-4">
          <div className="font-mono text-sm font-bold text-amber-400 mb-2">Pin</div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            The herd pin is <Code size="sm">{PIN.fullSha}</Code> — hermes {PIN.hermesVersion} (
            {PIN.hermesBuild}), upstream {PIN.upstream}, recorded parent-side at{" "}
            <Code size="sm">{PIN.file}</Code>. The same pin runs the daemon on eury and the oneshot runtime
            on Ilex.
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md" line="42-62" />
      </Section>

      <Section id="service" eyebrow="Service" title="A systemd user unit that self-heals">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          <Code>hermes gateway install</Code> writes{" "}
          <Code size="sm">~/.config/systemd/user/hermes-gateway.service</Code> and enables linger. Verbatim
          from eury:
        </p>
        <CopyBlock
          title="~/.config/systemd/user/hermes-gateway.service"
          language="ini"
          code={SYSTEMD_UNIT}
          caption="The live unit also carries a host-specific Environment=&quot;PATH=…&quot; line — reproduce it from the installing host's PATH; do not copy eury's."
        />
        <ul className="mt-5 space-y-2">
          {[
            "Restart=always with RestartSec=5: the daemon self-heals (ep141 amendment A6).",
            "loginctl enable-linger <user>: the daemon survives logout and reboot.",
            "Two daemons coexist on one host, isolated by HERMES_HOME and distinct bot tokens and ports — eury runs gmusic's gateway alongside MightyEagle's.",
          ].map((line) => (
            <li key={line} className="text-sm text-neutral-300 leading-relaxed flex items-start gap-3">
              <span className="text-neutral-600 mt-0.5">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md" line="65-104" />
      </Section>

      <Section id="rollback" eyebrow="Off-switch" title="The rollback contract">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          One command stands the daemon down while preserving everything needed to return. Flip the switch
          to see both states — each one is a legitimate place for the deployment to rest.
        </p>
        <ArmSwitch steps={ROLLBACK_STEPS} />
        <DiagramCard className="mt-5">
          <MermaidRenderer chart={DIAGRAM_ROLLBACK_STATES} title="Rollback States" />
        </DiagramCard>
        <SpecRef path="scripts/mightyeagle_rollback.sh · herd-runtime/01-deployment-topology.spec.md" line="106-117" />
      </Section>

      <Section id="verify" eyebrow="Verify" title="Six checks before you call it live">
        <VerificationChecklist items={VERIFICATION_ITEMS} />
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/01-deployment-topology.spec.md" line="119-128" />
      </Section>

      <Section id="enables" eyebrow="What this enables" title="A herd host is a recipe, not a snowflake">
        <p className="text-base text-neutral-300 leading-relaxed">
          Install → pin-verify → doctor → unit → verify → and, if ever needed, stand down and re-arm. The
          tension between a daemon that lives in one operator&apos;s memory and a daemon any operator can
          raise resolves through this transcription.
        </p>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2">
          {TOPOLOGY_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function TopologyPageDoor() {
  const door = await accessDoor("admin", "The MightyEagle topology is a runbook for the people who run this host.")
  if (door) return door
  return <TopologyPage />
}
