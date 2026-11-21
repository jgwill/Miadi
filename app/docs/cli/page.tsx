import type { Metadata } from "next"
import Link from "next/link"
import { ArrowUpRight, Terminal } from "lucide-react"
import { pageTitle } from "@/lib/page-title"
import { CLIS, SINCE, STAMPED_ON } from "./_data"
import { liveVersion } from "./_version"

export const metadata: Metadata = {
  title: pageTitle("CLI"),
  description: "The terminal commands exposed by recently published Miadi packages.",
}

export default function CliIndexPage() {
  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">docs</Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">cli</span>
        </nav>
        <header className="mb-8">
          <div className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-2">Terminal</div>
          <h1 className="font-mono text-2xl md:text-3xl lg:text-4xl font-bold tracking-tight mb-4">Command lines</h1>
          <p className="text-base md:text-lg text-neutral-400 leading-relaxed">
            What the factory&apos;s maintained packages put on a terminal. Only packages published since {SINCE} are
            listed; the publish date comes from the npm registry, because this checkout&apos;s git history is a single
            squashed commit and cannot say what changed lately. Usage transcribed {STAMPED_ON} from each package&apos;s
            own help text.
          </p>
        </header>
        <ul className="grid gap-3">
          {CLIS.map((cli) => {
            const { version } = liveVersion(cli)
            return (
              <li key={cli.bin}>
                <Link
                  href={`/docs/cli/${cli.bin}`}
                  className="miadi-row flex items-start gap-3 rounded-[10px] border border-neutral-800 bg-neutral-900 p-4 hover:border-amber-500/50"
                >
                  <Terminal size={17} strokeWidth={1.9} aria-hidden className="mt-1 text-neutral-500" style={{ flex: "0 0 auto" }} />
                  <div className="min-w-0 flex-1">
                    <div className="font-mono text-base text-neutral-100 break-words">
                      {cli.bin}
                      {cli.aliases?.map((alias) => (
                        <span key={alias} className="text-neutral-400"> · {alias}</span>
                      ))}
                    </div>
                    <div className="miadi-facts font-mono text-xs text-neutral-400 mt-1">
                      <span>{cli.pkg}</span>
                      <span>v{version}</span>
                      <span>published {cli.published}</span>
                      <span>{cli.commands.length} commands</span>
                    </div>
                    <p className="text-sm text-neutral-300 mt-2 leading-relaxed">{cli.summary}</p>
                  </div>
                  <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden className="mt-1 text-amber-400" style={{ flex: "0 0 auto" }} />
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </main>
  )
}
