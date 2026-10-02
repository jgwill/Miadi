/**
 * Foundation packets as the web surface serves them: read from
 * `@miadi/foundations`, the distributed bundle, so the page a
 * `miadi-foundation:<slug>` reference opens shows the packets other hosts
 * install, under the version they install (jgwill/Miadi#713, SPEC §10).
 *
 * Server-only (fs). A host without the bundle (a fresh clone before
 * `node packages/foundations/scripts/bundle.mjs`) gets an empty shelf, never
 * an error page.
 */

import { readFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { MANIFEST_PATH, listFoundations, readFoundationFile, type FoundationEntry } from "@miadi/foundations"
import { readmeTitle } from "@miadi/inquiry-weave"
import type { FoundationInfo } from "@miadi/reference-ui"
import { foundationRoute, type ParsedFoundationUri } from "@/app/chronicle/lib/dsl"

export interface FoundationSummary extends FoundationEntry {
  title: string
  /** The `@miadi/foundations` version this host serves. */
  packageVersion?: string
  /**
   * What an episode records as the version it read: the commit the packet's
   * content was bundled from (`+dirty` when it held uncommitted changes), so
   * the record names the content itself. A bundle built from a working tree
   * keeps the last release's package number, which would name other content
   * (jgwill/Miadi#713 review, F2). Falls back to the package version for a
   * bundle made without git.
   */
  version?: string
}

/** The first `# ` heading of a markdown text: a line scan, linear on any input (#713 review, F6). */
export function headingOf(markdown: string): string | undefined {
  return readmeTitle(markdown)
}

export function foundationsVersion(): string | undefined {
  try {
    const pkg = JSON.parse(readFileSync(join(dirname(MANIFEST_PATH), "package.json"), "utf8")) as { version?: string }
    return pkg.version
  } catch {
    return undefined
  }
}

function summaryOf(entry: FoundationEntry, version: string | undefined): FoundationSummary {
  let title = entry.slug
  if (entry.files.includes("README.md")) {
    try {
      title = headingOf(readFoundationFile(entry.slug, "README.md")) ?? entry.slug
    } catch {
      // A manifest entry whose README is missing keeps its slug as title.
    }
  }
  const read = entry.commit ? `${entry.commit}${entry.dirty ? "+dirty" : ""}` : version
  return { ...entry, title, ...(version ? { packageVersion: version } : {}), ...(read ? { version: read } : {}) }
}

export function listFoundationSummaries(): FoundationSummary[] {
  let entries: FoundationEntry[]
  try {
    entries = listFoundations()
  } catch {
    return []
  }
  const version = foundationsVersion()
  return entries.map((entry) => summaryOf(entry, version)).sort((a, b) => a.title.localeCompare(b.title))
}

export function getFoundationSummary(slug: string): FoundationSummary | undefined {
  let entries: FoundationEntry[]
  try {
    entries = listFoundations()
  } catch {
    return undefined
  }
  const entry = entries.find((f) => f.slug === slug)
  return entry ? summaryOf(entry, foundationsVersion()) : undefined
}

/**
 * One file of a packet, or null. Only a name the manifest lists is read, so a
 * path segment from a URL can never reach the filesystem as written.
 */
export function readPacketFile(slug: string, file: string): string | null {
  const entry = getFoundationSummary(slug)
  if (!entry || !entry.files.includes(file)) return null
  try {
    return readFoundationFile(slug, file)
  } catch {
    return null
  }
}

/** What a reference to this packet shows, for `@miadi/reference-ui`. */
export function foundationInfoOf(parsed: Pick<ParsedFoundationUri, "slug" | "file" | "fragment">): FoundationInfo {
  const entry = getFoundationSummary(parsed.slug)
  if (!entry || (parsed.file && !entry.files.includes(parsed.file))) return { slug: parsed.slug, exists: false }
  return {
    slug: parsed.slug,
    exists: true,
    title: entry.title,
    ...(entry.version ? { version: entry.version } : {}),
    fields: entry.fields,
    route: foundationRoute(parsed),
  }
}
