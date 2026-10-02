import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getFoundationSummary, readPacketFile } from "@/lib/foundations"
import { PacketDocument, PacketFiles, PacketHeader } from "../lib"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const packet = getFoundationSummary(decodeURIComponent((await params).slug))
  return packet ? { title: `${packet.title} — Foundations` } : {}
}

/** One packet: its README, its files, its address. Ref: jgwill/Miadi#713. */
export default async function FoundationPage({ params }: Params) {
  const slug = decodeURIComponent((await params).slug)
  const packet = getFoundationSummary(slug)
  if (!packet) notFound()
  const readme = readPacketFile(slug, "README.md")
  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <PacketHeader packet={packet} />
      {packet.fields.length > 0 ? (
        <ul className="mb-6 flex flex-wrap gap-2" aria-label="Fields this packet grounds">
          {packet.fields.map((f) => (
            <li key={f} className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground">
              {f}
            </li>
          ))}
        </ul>
      ) : null}
      <PacketFiles packet={packet} current="README.md" />
      {readme ? <PacketDocument packet={packet} text={readme} file="README.md" /> : <p className="text-muted-foreground">This packet ships no README.</p>}
    </div>
  )
}
