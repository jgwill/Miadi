/**
 * The packet reader shared by /foundations/[slug] and /foundations/[slug]/[...file]:
 * markdown through the app's document renderer, references through the shared
 * reference layer, and links between packet files kept inside /foundations.
 * Ref: jgwill/Miadi#713.
 */

import Link from "next/link"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { prepareReferences } from "@/app/chronicle/lib/references"
import { canonicalFoundationRef } from "@/app/chronicle/lib/dsl"
import type { FoundationSummary } from "@/lib/foundations"

/**
 * Packets link their own files (`synthesis.md`, `./context-layer.md#x`) and
 * sibling packets (`../oral-tradition-storywork/`). Read from /foundations/<slug>
 * those would resolve one level too high, so each is rewritten to its page.
 */
export function packetUrl(packet: FoundationSummary, url: string): string | null {
  const own = /^(?:\.\/)?([A-Za-z0-9][A-Za-z0-9._-]*\.(?:md|yaml))(#.*)?$/.exec(url)
  if (own && packet.files.includes(own[1])) return `/foundations/${encodeURIComponent(packet.slug)}/${encodeURIComponent(own[1])}${own[2] ?? ""}`
  const sibling = /^\.\.\/([A-Za-z0-9][A-Za-z0-9._-]*)\/?(?:(README\.md)|([A-Za-z0-9][A-Za-z0-9._-]*\.(?:md|yaml)))?(#.*)?$/.exec(url)
  if (sibling && !sibling[1].includes("..")) {
    const file = sibling[3] ? `/${encodeURIComponent(sibling[3])}` : ""
    return `/foundations/${encodeURIComponent(sibling[1])}${file}${sibling[4] ?? ""}`
  }
  return null
}

export async function PacketDocument({ packet, text, file }: { packet: FoundationSummary; text: string; file: string }) {
  if (!file.endsWith(".md")) {
    return (
      <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-4 text-xs leading-relaxed">
        <code>{text}</code>
      </pre>
    )
  }
  const references = await prepareReferences([text], { externalLinksInNewTab: true })
  return (
    <MarkdownDocument
      pageTitle={file === "README.md" ? packet.title : undefined}
      className="max-w-none"
      urlTransform={(url) => packetUrl(packet, url) ?? references.urlTransform(url)}
      components={{ a: references.a }}
    >
      {references.transform(text)}
    </MarkdownDocument>
  )
}

export function PacketHeader({ packet, file }: { packet: FoundationSummary; file?: string }) {
  const address = canonicalFoundationRef(packet.slug, file && file !== "README.md" ? file : undefined)
  return (
    <header className="mb-6 border-l-4 border-violet-500 pl-5">
      <div className="mb-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <Link href="/foundations" className="hover:underline">
          ← Foundations
        </Link>
        {file && file !== "README.md" ? (
          <Link href={`/foundations/${encodeURIComponent(packet.slug)}`} className="hover:underline">
            {packet.title}
          </Link>
        ) : null}
      </div>
      <h1 className="text-3xl font-bold">{file && file !== "README.md" ? file : packet.title}</h1>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
        <code className="rounded bg-muted px-1.5 py-0.5 text-xs" title="Write this address in an article, an episode, a review or a terminal note">
          {address}
        </code>
        {packet.packageVersion ? <span>@miadi/foundations {packet.packageVersion}</span> : null}
        {packet.commit ? (
          <span title="The commit this packet's content was bundled from: what an episode holding it records">
            packet at {packet.commit}
            {packet.dirty ? " (uncommitted changes)" : ""}
          </span>
        ) : null}
        {packet.generated ? <span>researched {packet.generated}</span> : null}
      </div>
    </header>
  )
}

export function PacketFiles({ packet, current }: { packet: FoundationSummary; current: string }) {
  return (
    <nav aria-label="Files in this packet" className="mb-8 flex flex-wrap gap-2">
      {packet.files.map((f) => (
        <Link
          key={f}
          href={f === "README.md" ? `/foundations/${encodeURIComponent(packet.slug)}` : `/foundations/${encodeURIComponent(packet.slug)}/${encodeURIComponent(f)}`}
          aria-current={f === current ? "page" : undefined}
          className={`rounded-full border px-3 py-1 text-xs transition-colors ${f === current ? "border-violet-500 bg-violet-500/10 font-semibold" : "hover:bg-muted"}`}
        >
          {f}
        </Link>
      ))}
    </nav>
  )
}
