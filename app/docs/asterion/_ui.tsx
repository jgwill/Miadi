import type React from "react"
import Link from "next/link"
import { IssuePill } from "../mighty-eagle/_components/ui"
import { OPEN_ISSUES, PROPOSED_ISSUES, type GuidePage } from "./_issues"

/**
 * Diagram primitives for the Asterion guide. Boxes and arrows in plain HTML,
 * so a diagram reads the same on a phone and in both themes. No "use client":
 * every page here renders on the server.
 */

export type Tone = "thread" | "tension" | "beat" | "consent" | "source" | "muted"

/** Literal class lookup — never interpolated. */
export const TONE: Record<Tone, { box: string; title: string; dot: string }> = {
  thread: { box: "border-emerald-500/60 bg-emerald-500/10", title: "text-emerald-300", dot: "bg-emerald-400" },
  tension: { box: "border-amber-500/60 bg-amber-500/10", title: "text-amber-300", dot: "bg-amber-400" },
  beat: { box: "border-sky-500/60 bg-sky-500/10", title: "text-sky-300", dot: "bg-sky-400" },
  consent: { box: "border-violet-500/60 bg-violet-500/10", title: "text-violet-300", dot: "bg-violet-400" },
  source: { box: "border-neutral-600 bg-neutral-900", title: "text-neutral-100", dot: "bg-neutral-300" },
  muted: { box: "border-dashed border-neutral-700 bg-neutral-950", title: "text-neutral-300", dot: "bg-neutral-500" },
}

export function GuideShell({ trail, children }: { trail: { href?: string; label: string }[]; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-400 mb-4 flex flex-wrap gap-x-2">
          <Link href="/docs" className="hover:text-neutral-200 transition-colors">
            docs
          </Link>
          {trail.map((t) => (
            <span key={t.label} className="flex gap-x-2">
              <span aria-hidden="true">/</span>
              {t.href ? (
                <Link href={t.href} className="hover:text-neutral-200 transition-colors">
                  {t.label}
                </Link>
              ) : (
                <span className="text-neutral-200">{t.label}</span>
              )}
            </span>
          ))}
        </nav>
        {children}
      </div>
    </main>
  )
}

export function Box({
  tone,
  title,
  children,
  className = "",
}: {
  tone: Tone
  title: React.ReactNode
  children?: React.ReactNode
  className?: string
}) {
  const t = TONE[tone]
  return (
    <div className={`rounded-xl border-2 px-4 py-3 ${t.box} ${className}`}>
      <div className={`font-mono text-sm font-bold ${t.title}`}>{title}</div>
      {children && <div className="text-sm text-neutral-300 leading-relaxed mt-1">{children}</div>}
    </div>
  )
}

/** Points down on a phone and right on a wide screen, with a short label. */
export function Arrow({ label }: { label?: string }) {
  return (
    <div className="flex md:flex-col items-center justify-center gap-2 md:gap-0 py-1 md:px-1 shrink-0">
      <span aria-hidden="true" className="text-xl text-neutral-400 md:hidden">
        ↓
      </span>
      <span aria-hidden="true" className="text-xl text-neutral-400 hidden md:inline">
        →
      </span>
      {label && <span className="font-mono text-[11px] text-neutral-400 md:text-center">{label}</span>}
    </div>
  )
}

/** A row of boxes and arrows: a column on a phone, a line on a wide screen. */
export function Flow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col md:flex-row md:items-stretch gap-1 md:gap-2">{children}</div>
}

export function Figure({ caption, children }: { caption: string; children: React.ReactNode }) {
  return (
    <figure className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-4 md:p-5 mb-6">
      {children}
      <figcaption className="text-xs text-neutral-400 mt-4 leading-relaxed">{caption}</figcaption>
    </figure>
  )
}

export function Dots({ tone, n }: { tone: Tone; n: number }) {
  return (
    <span className="inline-flex gap-1 align-middle" aria-label={`${n} beats`}>
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className={`inline-block h-2.5 w-2.5 rounded-full ${TONE[tone].dot}`} />
      ))}
    </span>
  )
}

/**
 * The issues a page stands on, then the issues it proposes. A proposed issue
 * carries a Proposed label and no number, because it has not been filed.
 */
export function GuideIssues({ page }: { page: GuidePage }) {
  const open = OPEN_ISSUES.filter((i) => i.pages.includes(page))
  const proposed = PROPOSED_ISSUES.filter((i) => i.pages.includes(page))
  return (
    <section aria-labelledby={`issues-${page}`} className="mb-12 scroll-mt-16">
      <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">Issues</div>
      <h2 id={`issues-${page}`} className="font-mono text-xl md:text-2xl font-bold mb-5 text-balance">
        Where this is discussed
      </h2>

      {open.length > 0 && (
        <ul className="space-y-2 mb-8">
          {open.map((i) => (
            <li key={i.ref} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
              <span className="shrink-0">
                <IssuePill issue={i.ref} />
              </span>
              <span className="text-sm text-neutral-300 leading-relaxed">{i.says}</span>
            </li>
          ))}
        </ul>
      )}

      {proposed.length > 0 && (
        <>
          <p className="text-sm text-neutral-400 leading-relaxed mb-3">
            The issues below are <strong className="text-amber-300">proposed</strong>. None of them exists yet. Each one
            is a discussion this guide needs, written so it can be filed as it stands.
          </p>
          <div className="space-y-3">
            {proposed.map((p) => (
              <div key={p.code} className="rounded-xl border-2 border-dashed border-amber-500/50 bg-amber-500/5 p-4">
                <div className="flex flex-wrap items-baseline gap-2 mb-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-neutral-950 bg-amber-300 rounded px-1.5 py-0.5">
                    Proposed
                  </span>
                  <span className="font-mono text-xs font-bold text-amber-300">{p.code}</span>
                  <span className="font-mono text-xs text-neutral-400">in {p.repo}</span>
                </div>
                <div className="font-mono text-sm font-semibold text-neutral-100 mb-1">{p.title}</div>
                <p className="text-sm text-neutral-300 leading-relaxed">{p.why}</p>
                <div className="flex flex-wrap gap-2 mt-3">
                  {p.relates.map((r) => (
                    <IssuePill key={r} issue={r} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
