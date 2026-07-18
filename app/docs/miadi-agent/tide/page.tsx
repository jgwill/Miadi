import Link from "next/link"

export const metadata = {
  title: "Tide Cockpit — Miadi-Agent",
  description: "Operator cockpit for the Tide runtime surface",
}

const ISSUE_REFS = [
  ["Epic", "jgwill/Miadi#377"],
  ["Contract", "jgwill/Miadi#378"],
  ["Cockpit", "jgwill/Miadi#381"],
  ["Detect", "jgwill/Miadi#382"],
  ["Surface", "jgwill/Miadi#384"],
]

export default function TideDocsPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="mx-auto max-w-3xl px-4 py-8 md:px-6 md:py-12">
        <nav className="mb-6 font-mono text-xs text-neutral-500">
          <Link href="/docs/miadi-agent" className="hover:text-neutral-300 transition-colors">
            miadi-agent
          </Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">tide</span>
        </nav>

        <header className="mb-8">
          <p className="mb-3 font-mono text-xs uppercase tracking-[0.18em] text-amber-400">
            The Fifteen-Window Cockpit
          </p>
          <h1 className="text-3xl font-semibold tracking-tight text-white md:text-4xl">
            Tide Cockpit
          </h1>
          <p className="mt-4 text-sm leading-6 text-neutral-300">
            The Tide Cockpit is the operator room for the IronSilk/Miadi runtime boundary:
            transport health, live context, pane inspection, read-only terminal inventory,
            and reviewed steering surfaces.
          </p>
        </header>

        <div className="mb-8 flex flex-wrap gap-3">
          <Link
            href="/tide"
            className="rounded-md bg-amber-400 px-4 py-2 font-mono text-sm font-semibold text-neutral-950 transition-colors hover:bg-amber-300"
          >
            Open cockpit
          </Link>
          <Link
            href="/docs/miadi-agent"
            className="rounded-md border border-neutral-700 px-4 py-2 font-mono text-sm text-neutral-300 transition-colors hover:border-neutral-500 hover:text-white"
          >
            Back to Miadi-Agent
          </Link>
        </div>

        <section className="space-y-4 border-t border-neutral-800 pt-6">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Current surface
          </h2>
          <ul className="space-y-3 text-sm leading-6 text-neutral-300">
            <li>Live context: <code className="text-amber-300">/api/tide/context</code></li>
            <li>Transport health: <code className="text-amber-300">/api/tide/health</code></li>
            <li>Pane peek and direct send-keys steer (optional Enter): <code className="text-amber-300">/api/tide/peek</code>, <code className="text-amber-300">/api/tide/steer</code></li>
            <li>Read-only terminal inventory: <code className="text-amber-300">/api/tide/terminals</code></li>
            <li>Read-only domain detection: <code className="text-amber-300">/api/tide/detect</code></li>
            <li>herdr reachability: inventory via <code className="text-amber-300">/api/tide/herdr</code>; <code className="text-amber-300">multiplexer=herdr</code> + <code className="text-amber-300">paneLabel</code> params on peek/steer</li>
          </ul>
        </section>

        <section className="mt-8 space-y-4 border-t border-neutral-800 pt-6">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-[0.14em] text-neutral-400">
            Issue map
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            {ISSUE_REFS.map(([label, ref]) => (
              <div key={ref} className="rounded-md border border-neutral-800 bg-neutral-900/60 px-3 py-2">
                <div className="font-mono text-xs text-neutral-500">{label}</div>
                <div className="font-mono text-sm text-neutral-200">{ref}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  )
}
