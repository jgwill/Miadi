import type React from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { MermaidRenderer } from "@/components/mermaid-renderer"
import { Code, DiagramCard, Pill, Section, SpecRef } from "../../mighty-eagle/_components/ui"
import { DIAGRAM_MINO_STEERING_DAY } from "./_diagrams"
import { ASTERION, MACHINE_ID, OPEN_GATES, STATES, VERIFIED_ON, WHEEL_STATUS } from "./_data"
import { accessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Steering Day"),
  description:
    "The MinoSteeringDay state machine: 14 states and 24 events pulled from the live definition — the seat's constitution rendered as something a browser can walk.",
}

/**
 * Local shell — a child of mino-ritual, so the breadcrumb tells the truth
 * while the markup stays identical to its siblings.
 */
function WheelShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <Link href="/docs/mino-ritual" className="hover:text-neutral-300 transition-colors">
            mino-ritual
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">wheel</span>
        </nav>
        {children}
      </div>
    </main>
  )
}

function MinoWheelPage() {
  return (
    <WheelShell>
      <header className="mb-8">
        <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">
          Measured · 🌿 Mino-Bimaadizi-Daa
        </div>
        <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight text-balance mb-4">
          The seat&apos;s constitution, as a machine a browser can walk
        </h1>
        <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
          <Link href="/docs/mino-ritual" className="text-emerald-400 hover:text-emerald-300">
            The Mino Session Ritual
          </Link>{" "}
          describes the practice in four movements. This page renders the same day at machine
          resolution: <Code size="sm">{MACHINE_ID}</Code>, pulled from the live stateloom definition
          on {VERIFIED_ON} — fourteen states, twenty-four events, each state citing the MINO.md
          section it renders.
        </p>
        <SpecRef path="stateloom · miadi.mino/MinoSteeringDay · MINO.md" />
      </header>

      <div className="mb-10 space-y-2 md:space-y-0 md:flex md:flex-wrap md:gap-2">
        {WHEEL_STATUS.map((s) => (
          <Pill key={s.label} label={s.label} value={s.value} />
        ))}
      </div>

      <Section id="diagram" eyebrow="The shape" title="One day, fourteen rooms">
        <DiagramCard>
          <MermaidRenderer chart={DIAGRAM_MINO_STEERING_DAY} title="MinoSteeringDay" />
        </DiagramCard>
        <p className="text-sm text-neutral-400 leading-relaxed mt-4">
          State and event names are exact. The bracketed guards are shortened from the export so
          the diagram stays readable — the full conditions live in the machine definition, and the
          table below cites where each one comes from.
        </p>
      </Section>

      <Section id="states" eyebrow="The rooms" title="Fourteen states, each citing its section">
        <div className="overflow-x-auto rounded-lg border border-neutral-800">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-800 bg-neutral-900">
                <th className="px-4 py-3 font-mono text-xs uppercase tracking-wider text-neutral-500">
                  state
                </th>
                <th className="px-4 py-3 font-mono text-xs uppercase tracking-wider text-neutral-500">
                  what happens here
                </th>
                <th className="px-4 py-3 font-mono text-xs uppercase tracking-wider text-neutral-500 whitespace-nowrap">
                  MINO §
                </th>
              </tr>
            </thead>
            <tbody>
              {STATES.map((s) => (
                <tr key={s.name} className="border-b border-neutral-800/60 last:border-b-0 align-top">
                  <td className="px-4 py-3 font-mono text-xs text-emerald-400 whitespace-nowrap">
                    {s.name}
                    {s.final && (
                      <span className="ml-2 font-mono text-[10px] uppercase tracking-widest text-neutral-500 border border-neutral-700 rounded-full px-1.5 py-0.5">
                        final
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-neutral-300 leading-relaxed min-w-[16rem]">
                    {s.description}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-neutral-500 whitespace-nowrap">
                    {s.minoRef}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section id="open-gates" eyebrow="Named, not hidden" title="Open gates">
        <div className="space-y-4">
          {OPEN_GATES.map((g) => (
            <div key={g.title} className="bg-neutral-900/50 border-l-4 border-amber-500 rounded-lg p-4 md:p-5">
              <div className="font-mono text-sm font-bold text-amber-400 mb-2">{g.title}</div>
              <p className="text-sm text-neutral-300 leading-relaxed mb-3">{g.detail}</p>
              <div className="font-mono text-xs text-neutral-500 border-t border-neutral-800 pt-2">
                <span className="text-neutral-400">evidence — </span>
                {g.evidence}
              </div>
            </div>
          ))}
        </div>
      </Section>

      <Section id="asterion" eyebrow="A door held open" title={ASTERION.label}>
        <div className="bg-neutral-900/50 border border-dashed border-neutral-700 rounded-lg p-4 md:p-5">
          <div className="flex flex-wrap items-baseline gap-3 mb-2">
            {ASTERION.href ? (
              <a
                href={ASTERION.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-mono text-sm font-bold text-emerald-400 hover:text-emerald-300"
              >
                {ASTERION.label}
              </a>
            ) : (
              <span className="font-mono text-sm font-bold text-neutral-300">{ASTERION.label}</span>
            )}
            <span className="font-mono text-[10px] uppercase tracking-widest text-amber-400/80 border border-amber-500/30 rounded-full px-2 py-0.5">
              {ASTERION.status}
            </span>
          </div>
          <p className="text-sm text-neutral-400 leading-relaxed">
            Held as a named door rather than described as if it worked. Its address lives in one
            const — while <Code size="sm">href</Code> is null, this panel and the docs landing card
            carry status only, and the link lands everywhere at once when a public URL exists.
            Publishing the repository itself remains a human act.
          </p>
        </div>
      </Section>
    </WheelShell>
  )
}

// Gated where it renders, not only in a layout: a server page renders even
// when its layout withholds it (jgwill/Miadi#712).
export default async function MinoWheelPageDoor() {
  const door = await accessDoor("signed-in", "The mino ritual is the steering seat's practice, written for the people who work on this platform.")
  if (door) return door
  return <MinoWheelPage />
}
