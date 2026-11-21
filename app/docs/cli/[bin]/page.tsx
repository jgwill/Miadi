import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { pageTitle } from "@/lib/page-title"
import { CLIS, STAMPED_ON, cliByBin, type CliCommand } from "../_data"
import { CopyButton } from "../_copy"
import { liveVersion } from "../_version"

type Params = { bin: string }

export function generateStaticParams(): Params[] {
  return CLIS.flatMap((cli) => [cli.bin, ...(cli.aliases ?? [])].map((bin) => ({ bin })))
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const cli = cliByBin((await params).bin)
  if (!cli) return { title: pageTitle("CLI") }
  return { title: pageTitle(cli.bin.slice(0, 12)), description: cli.summary }
}

function Rows({ title, rows, copy }: { title: string; rows: CliCommand[]; copy?: boolean }) {
  return (
    <section className="mb-10">
      <h2 className="font-mono text-xs tracking-widest uppercase text-emerald-500 mb-3">{title}</h2>
      <ul className="grid gap-2">
        {rows.map((row) => (
          <li key={row.usage} className="rounded-[10px] border border-neutral-800 bg-neutral-900 p-3 pl-4">
            <div className="flex items-start gap-1">
              <code className="min-w-0 flex-1 font-mono text-sm text-neutral-100 break-words whitespace-pre-wrap">{row.usage}</code>
              {copy ? <CopyButton text={row.usage} label={`Copy ${row.usage.split(" ").slice(0, 2).join(" ")}`} /> : null}
            </div>
            <p className="text-sm text-neutral-400 mt-1 leading-relaxed">{row.what}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default async function CliPage({ params }: { params: Promise<Params> }) {
  const cli = cliByBin((await params).bin)
  if (!cli) notFound()
  const { version, live } = liveVersion(cli)

  return (
    <main className="min-h-screen bg-neutral-950 text-neutral-100">
      <div className="max-w-4xl mx-auto px-4 py-6 md:px-6 md:py-12 lg:px-8">
        <nav className="font-mono text-xs text-neutral-500 mb-4">
          <Link href="/docs" className="hover:text-neutral-300 transition-colors">docs</Link>
          <span className="mx-2">/</span>
          <Link href="/docs/cli" className="hover:text-neutral-300 transition-colors">cli</Link>
          <span className="mx-2">/</span>
          <span className="text-neutral-200">{cli.bin}</span>
        </nav>
        <header className="mb-8">
          <h1 className="font-mono text-2xl md:text-3xl font-bold tracking-tight mb-2 break-words">{cli.bin}</h1>
          <div className="miadi-facts font-mono text-xs text-neutral-400 mb-4">
            <span>{cli.pkg}</span>
            <span>v{version}{live ? "" : ` (stamped ${STAMPED_ON})`}</span>
            <span>published {cli.published}</span>
            {cli.aliases?.length ? <span>also: {cli.aliases.join(", ")}</span> : null}
          </div>
          <p className="text-base text-neutral-300 leading-relaxed">{cli.summary}</p>
          <div className="mt-4 flex items-center gap-1 rounded-[10px] border border-neutral-800 bg-neutral-900 pl-4">
            <code className="min-w-0 flex-1 font-mono text-sm text-neutral-100 break-all">npm i -g {cli.pkg}</code>
            <CopyButton text={`npm i -g ${cli.pkg}`} label="Copy the install command" />
          </div>
        </header>
        <Rows title="Commands" rows={cli.commands} copy />
        {cli.options ? <Rows title="Options" rows={cli.options} /> : null}
        {cli.env ? <Rows title="Environment" rows={cli.env} /> : null}
        {cli.exit ? (
          <p className="font-mono text-xs text-neutral-400 mb-8">exit codes: {cli.exit}</p>
        ) : null}
        <p className="font-mono text-xs text-neutral-500">source: {cli.source}</p>
      </div>
    </main>
  )
}
