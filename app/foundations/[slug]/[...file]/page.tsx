import { notFound } from "next/navigation"
import type { Metadata } from "next"
import { getFoundationSummary, readPacketFile } from "@/lib/foundations"
import { PacketDocument, PacketFiles, PacketHeader } from "../../lib"

export const dynamic = "force-dynamic"

type Params = { params: Promise<{ slug: string; file: string[] }> }

const fileOf = (parts: string[]) => parts.map((p) => decodeURIComponent(p)).join("/")

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, file } = await params
  const packet = getFoundationSummary(decodeURIComponent(slug))
  return packet ? { title: `${fileOf(file)} — ${packet.title}` } : {}
}

/**
 * One file of a packet, `miadi-foundation:<slug>/<file>`. Only a file the
 * bundle manifest lists is read. Ref: jgwill/Miadi#713.
 */
export default async function FoundationFilePage({ params }: Params) {
  const { slug: rawSlug, file: parts } = await params
  const slug = decodeURIComponent(rawSlug)
  const file = fileOf(parts)
  const packet = getFoundationSummary(slug)
  if (!packet) notFound()
  const text = readPacketFile(slug, file)
  if (text === null) notFound()
  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <PacketHeader packet={packet} file={file} />
      <PacketFiles packet={packet} current={file} />
      <PacketDocument packet={packet} text={text} file={file} />
    </div>
  )
}
