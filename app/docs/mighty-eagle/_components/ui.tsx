import type React from "react"
import Link from "next/link"

/**
 * Presentational primitives shared by every MightyEagle route.
 *
 * No "use client" here on purpose: server pages and client islands both
 * import from this file. Section / DiagramCard / Code are ported verbatim
 * from app/docs/miadi-agent/page.tsx so the two surfaces read as one product.
 */

export function Section({
  id,
  eyebrow,
  title,
  children,
}: {
  id?: string
  eyebrow: string
  title: string
  children: React.ReactNode
}) {
  return (
    <section id={id} className="mb-12 scroll-mt-16">
      <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">{eyebrow}</div>
      <h2 className="font-mono text-xl md:text-2xl font-bold mb-5 text-balance">{title}</h2>
      {children}
    </section>
  )
}

export function DiagramCard({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div className={`bg-white rounded-xl overflow-hidden ${className}`}>
      <div className="overflow-x-auto p-3 md:p-4">
        <div className="min-w-[320px]">{children}</div>
      </div>
    </div>
  )
}

export function Code({
  children,
  size = "base",
}: {
  children: React.ReactNode
  size?: "sm" | "base"
}) {
  const sizeClasses = size === "sm" ? "text-xs px-1.5 py-0.5" : "text-sm px-2 py-1"
  return (
    <code className={`${sizeClasses} bg-neutral-800 rounded font-mono text-amber-300`}>{children}</code>
  )
}

export function Pill({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start md:items-center gap-2 py-2 px-3 bg-neutral-900 border border-neutral-800 rounded-lg md:rounded-full md:py-1.5">
      <span className="font-mono text-xs font-semibold text-emerald-400 shrink-0">{label}</span>
      <span className="text-sm md:text-xs text-neutral-400">{value}</span>
    </div>
  )
}

/**
 * Renders a full jgwill/Miadi#NNN reference as a link to the issue.
 * A bare #NNN is never rendered — the owner/repo prefix is the whole point.
 */
export function IssuePill({ issue: issueRef, label }: { issue: string; label?: string }) {
  const number = issueRef.split("#")[1] ?? ""
  const href = `https://github.com/jgwill/Miadi/issues/${number}`
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 rounded-full border border-neutral-700 px-2.5 py-1 font-mono text-xs text-neutral-300 hover:border-emerald-500/60 hover:text-emerald-400 transition-colors"
    >
      <span>{issueRef}</span>
      {label && <span className="text-neutral-500">{label}</span>}
    </a>
  )
}

/** The drift-detection affordance: every transcribed block names its source. */
export function SpecRef({ path, line }: { path: string; line?: string }) {
  return (
    <div className="font-mono text-xs text-neutral-600 break-all mt-3">
      {path}
      {line ? `:${line}` : ""}
    </div>
  )
}

export function PageShell({ crumb, children }: { crumb: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">
            docs
          </Link>
          <span className="mx-2">/</span>
          <Link href="/docs/mighty-eagle" className="hover:text-neutral-300 transition-colors">
            mighty-eagle
          </Link>
          {crumb && (
            <>
              <span className="mx-2">/</span>
              <span className="text-neutral-200">{crumb}</span>
            </>
          )}
        </nav>
        {children}
      </div>
    </main>
  )
}
