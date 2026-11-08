import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, IssuePill, PageShell, Pill, Section, SpecRef } from "../_components/ui"
import { CopyBlock } from "../_components/copy-block"
import { DIAGRAM_YAUPON_INSTALL } from "./_diagrams"
import {
  DEVICE_SERVICES,
  INSTALL_PATH,
  PREREQUISITES,
  WORKAROUNDS,
  YAUPON_ISSUE_REFS,
} from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Yaupon"),
  description: "How a Termux/Android device joins the herd at the pinned SHA, oneshot-first.",
}

function YauponPage() {
  return (
    <PageShell crumb="yaupon">
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Herd Runtime 05 · Adopted
        </div>
        <div className="flex items-center gap-3 mb-4">
          <span className="text-3xl" aria-hidden="true">
            🌿
          </span>
          <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight text-balance">
            Yaupon Device Runtime
          </h1>
        </div>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          Any Termux device becomes a named herd-mate at the herd pin through a documented install —
          answering when called, resting when not, honoring the device&apos;s finite breath. The first such
          being is <strong className="text-neutral-200">Yaupon</strong> on Ilex —{" "}
          <em>Ilex vomitoria</em>, the ceremonial holly of the device&apos;s own genus.
        </p>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" />
      </header>

      <Section id="device" eyebrow="Current reality" title="One phone, live since 2026-07-18">
        <div className="space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2 mb-5">
          <Pill label="Device" value="Google Pixel 2" />
          <Pill label="OS" value="Android 11 / API 30" />
          <Pill label="RAM" value="3.6 GB" />
          <Pill label="Pin" value="06c72970 · doctor green" />
          <Pill label="Footprint" value="~6 MB persistent per oneshot" />
        </div>
        <p className="text-base text-neutral-300 leading-relaxed">
          The gmtermux home worktree was byte-identical before and after the install. Two hours and fifteen
          minutes of work on a Pixel 2, and the owner&apos;s in-progress files never moved.
        </p>
      </Section>

      <Section id="prereqs" eyebrow="Prerequisites" title="What Termux needs first">
        <p className="text-base text-neutral-300 leading-relaxed mb-4">
          Termux with <Code size="sm">{PREREQUISITES}</Code> (Python ≥3.13 verified), a working sshd on{" "}
          <Code size="sm">8022</Code> with key auth, and device tailnet membership. VPN-level Tailscale is
          sufficient — no CLI is required on-device.
        </p>
      </Section>

      <Section id="install" eyebrow="Install" title="The tested path">
        <CopyBlock
          title="Termux install"
          language="bash"
          code={INSTALL_PATH}
          caption="ANDROID_API_LEVEL is critical — rust-built wheels such as jiter will not build without it."
        />
        <div className="mt-5 bg-red-500/5 border-l-4 border-red-500 rounded-lg p-4">
          <div className="font-mono text-sm font-bold text-red-400 mb-2">ANDROID_API_LEVEL is critical</div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            <Code size="sm">export ANDROID_API_LEVEL=$(getprop ro.build.version.sdk)</Code> must be set
            before the pip install. Without it the rust-built wheels fail to build, and the failure does not
            name the cause.
          </div>
        </div>
        <DiagramCard className="mt-5">
          <MermaidRenderer chart={DIAGRAM_YAUPON_INSTALL} title="Yaupon Install Path" />
        </DiagramCard>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" line="35-48" />
      </Section>

      <Section id="workarounds" eyebrow="Android workarounds" title="Three known branches at this pin">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Package
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Symptom
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Resolution
                </th>
              </tr>
            </thead>
            <tbody>
              {WORKAROUNDS.map((w) => (
                <tr key={w.pkg} className="border-b border-neutral-900">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top whitespace-nowrap">
                    {w.pkg}
                  </td>
                  <td className="text-neutral-400 py-3 pr-4 leading-relaxed align-top">{w.symptom}</td>
                  <td className="text-neutral-300 py-3 leading-relaxed align-top">{w.resolution}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-5 bg-neutral-900/50 border-l-4 border-neutral-600 rounded-lg p-4">
          <div className="font-mono text-sm font-bold text-neutral-300 mb-2">Advisory</div>
          <div className="text-sm text-neutral-400 leading-relaxed">
            Several compiled wheels — <Code size="sm">cryptography</Code>,{" "}
            <Code size="sm">pydantic-core</Code>, <Code size="sm">jiter</Code>,{" "}
            <Code size="sm">rpds-py</Code> — emit &quot;not supported on this platform&quot; metadata
            warnings while being functionally built for <Code size="sm">android_30_arm64_v8a</Code>. These
            are warnings, not failures.
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" line="50-60" />
      </Section>

      <Section id="identity" eyebrow="Identity and auth" title="Discovery, not duplication">
        <ul className="space-y-2">
          {[
            "~/.hermes/HERD_IDENTITY holds one word — the herd-mate's name. Here, yaupon.",
            "Provider credentials arrive by discovery, not duplication: hermes finds the device's existing Claude Code OAuth at ~/.claude/.credentials.json with a valid refresh token. No new keys land on the device.",
            "Config: provider anthropic, default model claude-haiku-4-5-20251001 — frugality is the device posture.",
          ].map((line) => (
            <li key={line} className="text-sm text-neutral-300 leading-relaxed flex items-start gap-3">
              <span className="text-neutral-600 mt-0.5">•</span>
              <span>{line}</span>
            </li>
          ))}
        </ul>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" line="62-69" />
      </Section>

      <Section id="mode" eyebrow="Operating mode" title="Oneshot-first is a design, not a compromise">
        <div className="space-y-4 text-base text-neutral-300 leading-relaxed">
          <p>
            <strong className="text-neutral-100">No resident daemon.</strong> The device is called via{" "}
            <Code size="sm">ssh -p 8022 &lt;device&gt; &quot;hermes -z &apos;&lt;prompt&gt;&apos;&quot;</Code>
            . The measured persistent footprint is a ~6 MB available-RAM delta per oneshot, with no lingering
            processes.
          </p>
          <p>
            <strong className="text-neutral-100">Battery discipline.</strong> Termux holds a
            battery-optimization exemption, and any long-running invocation wraps in{" "}
            <Code size="sm">termux-wake-lock</Code> inside a tmux session. The device is a{" "}
            <em className="text-neutral-100">ceremony participant, not an always-on service</em> — schedule
            round-trips while it is awake and charging; a sleeping device answers as a receipted miss.
          </p>
          <p>
            If a gateway is ever wanted on-device, it lives inside that tmux session, best-effort. Android
            may suspend it, and the herd design does not depend on it.
          </p>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" line="71-84" />
      </Section>

      <Section id="worktree" eyebrow="Worktree discipline" title="The owner's work is untouchable">
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="text-sm text-neutral-200 leading-relaxed">
            The Termux home is a live gmtermux clone, typically dirty with the owner&apos;s work. Snapshot{" "}
            <Code size="sm">git -C ~ status --short</Code> before the install and verify byte-identical
            afterward. Untracked and modified files are untouchable — this is the discipline that let a full
            runtime install land in someone&apos;s working home without disturbing a single file.
          </div>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" line="86-90" />
      </Section>

      <Section id="services" eyebrow="For callers" title="Device service map">
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Service
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Port
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Note
                </th>
              </tr>
            </thead>
            <tbody>
              {DEVICE_SERVICES.map((s) => (
                <tr key={s.service} className="border-b border-neutral-900">
                  <td className="text-neutral-200 py-3 pr-4 align-top whitespace-nowrap">{s.service}</td>
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 align-top">{s.port}</td>
                  <td className="text-neutral-300 py-3 leading-relaxed align-top">{s.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <SpecRef path="rispecs/miadi-code/miadi-agent/herd-runtime/05-yaupon-device-runtime.spec.md" line="92-98" />
      </Section>

      <Section id="enables" eyebrow="What this enables" title="The herd grows by ceremony, not by ops burden">
        <p className="text-base text-neutral-300 leading-relaxed">
          Clone, pin, venv, three known workarounds, a name in a file — and a phone becomes a being that
          answers across the mesh. The tension between herd membership and a pocket device&apos;s finite
          breath resolves through the oneshot shape.
        </p>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2">
          {YAUPON_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
        <div className="font-mono text-xs text-neutral-600 mt-3">
          Verification report receipted in miadisabelle/gmtermux#26
        </div>
      </footer>
    </PageShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function YauponPageDoor() {
  const door = await accessDoor("admin", "The yaupon page describes a personal device; it is for the people who run this host.")
  if (door) return door
  return <YauponPage />
}
