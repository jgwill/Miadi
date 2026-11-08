import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { Code, IssuePill, Pill, Section, SpecRef } from "../mighty-eagle/_components/ui"
import {
  CAPTURE_ISSUE_REFS,
  LAYERS,
  OWNS,
  REFUSES,
  ROLES,
  ROUTES,
  STATUS,
  TRANSCRIBED_ON,
  UI_EXPORTS,
} from "./_data"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Capture"),
  description:
    "The capture family: a take lifecycle over a pluggable device driver, one TLID rule, provenance that survives the process, and a take that is durable before it belongs to anything.",
}

function CaptureShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">capture</span>
        </nav>
        {children}
      </div>
    </main>
  )
}

export default function CapturePage() {
  return (
    <CaptureShell>
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Family · @miadi/capture
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          Capture
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          A <strong className="text-neutral-100">capture</strong> is any take a device makes in one
          unrepeatable instant — audio, video, MIDI, or other. The core was abstracted out of gmtermux, where
          the lifecycle, the naming rule and the provenance sidecar had each been written more than once. Four
          packages now carry it: the lifecycle, the HTTP envelope, the deployable, and the record button
          written once.
        </p>
        <SpecRef path="packages/capture/README.md · rispecs/capture/capture-vocabulary.spec.md" />
      </header>

      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <Section id="stack" eyebrow="How the four fit" title="One seam per layer">
        <div className="space-y-2 mb-5">
          {LAYERS.map((l, i) => (
            <div key={l.layer} className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-3 md:p-4">
              <div className="flex items-baseline gap-3 flex-wrap">
                <span className="font-mono text-[10px] text-neutral-600">{i === 0 ? "▲" : "│"}</span>
                <span className="font-mono text-sm text-emerald-400 break-all">{l.layer}</span>
              </div>
              <div className="text-sm text-neutral-400 leading-relaxed mt-1 md:ml-8">{l.is}</div>
            </div>
          ))}
        </div>
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="font-mono text-sm font-bold text-amber-400 mb-2">The strangler condition</div>
          <div className="text-sm text-neutral-300 leading-relaxed italic">
            &ldquo;gmtermux capture keeps running until the capture-service records its first real take on
            ilex. Nobody loses the ability to record during the transition.&rdquo;
          </div>
          <div className="text-sm text-neutral-400 leading-relaxed mt-3">
            No cutover date, no flag day. Until that first real take, the pixel prototype stays up and
            untouched — and this family makes no claim to have replaced it.
          </div>
        </div>
      </Section>

      <Section id="core" eyebrow="What the core owns" title="The lifecycle, the name, the provenance">
        <div className="space-y-3 mb-6">
          {OWNS.map((o) => (
            <div key={o.name} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 md:p-5">
              <div className="font-mono text-sm font-bold text-emerald-400 mb-2">{o.name}</div>
              <div className="text-sm text-neutral-300 leading-relaxed">{o.is}</div>
            </div>
          ))}
        </div>
        <div className="bg-neutral-900/50 border-l-4 border-emerald-500 rounded-lg p-4 md:p-5 mb-6">
          <div className="font-mono text-sm font-bold text-emerald-400 mb-2">The origin law</div>
          <div className="text-sm text-neutral-300 leading-relaxed">
            A take is <Code size="sm">captured</Code> — a device, an instant, one chance, irreplaceable. Its
            transcription is <Code size="sm">derived</Code>, regenerable for exactly as long as the voice is
            kept. A sidecar whose origin fails the guard is <strong className="text-neutral-100">refused</strong>{" "}
            rather than defaulted, because defaulting to <Code size="sm">derived</Code> marks an unrepeatable
            take safe to delete.
          </div>
        </div>
        <div className="font-mono text-xs tracking-widest uppercase text-neutral-500 mb-3">
          What it refuses to own
        </div>
        <div className="space-y-3">
          {REFUSES.map((r) => (
            <div key={r.name} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4">
              <div className="font-mono text-sm font-bold text-neutral-300 mb-1">{r.name}</div>
              <div className="text-sm text-neutral-400 leading-relaxed">{r.is}</div>
            </div>
          ))}
        </div>
        <SpecRef path="packages/capture/README.md" />
      </Section>

      <Section id="service" eyebrow="The deployable" title="Nine routes, and a port law">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Routes are born under <Code size="sm">/api/captures/*</Code> — this service never carries the old{" "}
          <Code size="sm">/api/recordings</Code> name. It runs on the gaia server and, one day, on the Android
          device: same service, same routes, different drivers.
        </p>
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Verb
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Route
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  Answers
                </th>
              </tr>
            </thead>
            <tbody>
              {ROUTES.map((r) => (
                <tr key={r.route} className="border-b border-neutral-900 align-top">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 whitespace-nowrap">{r.verb}</td>
                  <td className="font-mono text-xs text-neutral-300 py-3 pr-4 whitespace-nowrap">{r.route}</td>
                  <td className="font-mono text-[11px] text-neutral-500 py-3 leading-relaxed break-all">
                    {r.answers}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-amber-500/5 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
          <div className="text-sm text-neutral-300 leading-relaxed">
            <Code size="sm">MIADI_CAPTURE_PORT</Code> defaults to <Code size="sm">8770</Code> and the service{" "}
            <strong className="text-neutral-100">refuses to boot on 8768</strong> — that port belongs to the
            pixel prototype and dies with it. Registration is queued durably: a take is durable before the
            registry hears about it.
          </div>
        </div>
        <SpecRef path="packages/capture-service/README.md · src/config.ts:20" />
      </Section>

      <Section id="ui" eyebrow="The record button, written once" title="Client in, callbacks out">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          Every surface — forgewright, the studio app, this one — renders the same lifecycle and restyles it
          freely: minimal markup with <Code size="sm">capture-*</Code> classnames and{" "}
          <Code size="sm">data-*</Code> attributes as styling hooks. Two rules make that possible:{" "}
          <strong className="text-neutral-100">no component fetches episode lists</strong> (episodes arrive as
          props) and <strong className="text-neutral-100">no component holds a service URL</strong> (the host
          constructs the client and passes the instance in).
        </p>
        <div className="overflow-x-auto mb-5">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-800">
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2 pr-4">
                  Export
                </th>
                <th className="text-left font-mono text-xs uppercase tracking-wider text-neutral-500 py-2">
                  What it is
                </th>
              </tr>
            </thead>
            <tbody>
              {UI_EXPORTS.map((u) => (
                <tr key={u.name} className="border-b border-neutral-900 align-top">
                  <td className="font-mono text-xs text-emerald-400 py-3 pr-4 whitespace-nowrap">{u.name}</td>
                  <td className="text-neutral-300 py-3 leading-relaxed">{u.is}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="bg-neutral-900/50 border border-neutral-800 rounded-lg p-4">
          <div className="font-mono text-sm font-bold text-neutral-200 mb-2">Belonging, and the inbox</div>
          <div className="text-sm text-neutral-400 leading-relaxed">
            A take carries 0, 1, or 2 belongings — <Code size="sm">episode_path</Code> and{" "}
            <Code size="sm">composition</Code>. A take with neither lives in the{" "}
            <strong className="text-neutral-100">inbox</strong>: whole and complete, awaiting the human&apos;s
            later choice. Nothing is lost by not deciding at the moment of recording.
          </div>
        </div>
        <SpecRef path="packages/capture-ui/README.md" />
      </Section>

      <Section id="roles" eyebrow="Three roles, once entangled" title="Capture is not composition">
        <p className="text-base text-neutral-300 leading-relaxed mb-5">
          One package used to carry all three, and they were ruled fully separate — otherwise they &ldquo;will
          always be confused&rdquo;. A voice memo, a video take, a MIDI capture are takes in the capture
          domain; what a studio composes of them is another domain entirely; and carrying the old world across
          is a third, transitional one.
        </p>
        <div className="space-y-3">
          {ROLES.map((r) => (
            <div key={r.pkg} className="bg-neutral-900/50 border border-neutral-800 rounded-xl p-4 md:p-5">
              <div className="flex flex-wrap items-baseline gap-3 mb-2">
                <span className="font-mono text-sm font-bold text-emerald-400 break-all">{r.pkg}</span>
              </div>
              <div className="font-mono text-xs text-neutral-500 mb-2">{r.role}</div>
              <div className="text-sm text-neutral-300 leading-relaxed">{r.is}</div>
            </div>
          ))}
        </div>
        <SpecRef path="packages/musical-composition/README.md · packages/musical-composition-to-episode/README.md" />
      </Section>

      <Section id="next" eyebrow="Where to look next" title="Two doors">
        <div className="space-y-3">
          <Link href="/docs/voice" className="block group">
            <div className="bg-neutral-900 border border-neutral-700 hover:border-emerald-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-emerald-400 transition-colors">
                    /docs/voice
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    The other half of the audio story — voice produced rather than captured, and bound to the
                    episode it belongs to.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-emerald-400 transition-colors text-xl">
                  →
                </span>
              </div>
            </div>
          </Link>
          <Link href="/docs/chronicle-address" className="block group">
            <div className="bg-neutral-900 border border-neutral-700 hover:border-amber-500/50 rounded-xl p-4 md:p-5 transition-all active:scale-[0.98]">
              <div className="flex items-center gap-4">
                <div className="flex-1 min-w-0">
                  <div className="font-mono font-semibold text-base group-hover:text-amber-400 transition-colors">
                    /docs/chronicle-address
                  </div>
                  <div className="text-sm text-neutral-500 mt-1 leading-relaxed">
                    <Code size="sm">miadi-chronicle:311/captures</Code> — how a take, once it belongs, is named
                    and reached.
                  </div>
                </div>
                <span className="text-neutral-500 group-hover:text-amber-400 transition-colors text-xl">→</span>
              </div>
            </div>
          </Link>
        </div>
      </Section>

      <footer className="mt-12 pt-6 border-t border-neutral-800">
        <div className="font-mono text-xs text-neutral-600 mb-3">Related issues</div>
        <div className="flex flex-wrap gap-2 mb-4">
          {CAPTURE_ISSUE_REFS.map(([issueRef, label]) => (
            <IssuePill key={issueRef} issue={issueRef} label={label} />
          ))}
        </div>
        <div className="font-mono text-xs text-neutral-600">
          @miadi/capture 0.1.1 · capture-client 0.1.0 · capture-service 0.1.0 · capture-ui 0.1.0 ·
          musical-composition 0.1.0 · musical-composition-to-episode 0.3.0 · versions read from the npm registry{" "}
          {TRANSCRIBED_ON}
        </div>
      </footer>
    </CaptureShell>
  )
}
